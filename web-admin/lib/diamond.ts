/**
 * 钻石账户唯一入口：任何余额变动都只能走本文件（tests/guards.test.ts 守卫）。
 * 调用写操作前，调用方须在事务内先 lockUser，保证同一账户串行。
 */
import type { DiamondSource, TxnType } from '@prisma/client'
import type { Tx } from './db'
import { ApiError } from './errors'

export const GIFT_DAYS = 30
export const REGISTER_GIFT = 20
export const INVITE_GIFT = 20
export const EXPIRING_WINDOW_DAYS = 7

const DAY_MS = 86_400_000

export const giftExpiry = (now: Date) => new Date(now.getTime() + GIFT_DAYS * DAY_MS)

const liveWhere = (userId: string, now: Date) => ({
  userId,
  remaining: { gt: 0 },
  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
})

export async function lockUser(tx: Tx, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`
}

export async function getBalance(db: Tx, userId: string, now = new Date()): Promise<number> {
  const result = await db.diamondBatch.aggregate({
    where: liveWhere(userId, now),
    _sum: { remaining: true },
  })
  return result._sum.remaining ?? 0
}

async function record(tx: Tx, userId: string, type: TxnType, delta: number, note: string, now: Date) {
  const balanceAfter = await getBalance(tx, userId, now)
  await tx.diamondTxn.create({
    data: { userId, type, delta, balanceAfter, note, createdAt: now },
  })
}

/** 把已过期的赠送钻清零并记流水（读写账户时惰性结算） */
export async function settleExpired(tx: Tx, userId: string, now: Date): Promise<void> {
  const expired = await tx.diamondBatch.findMany({
    where: { userId, remaining: { gt: 0 }, expiresAt: { lte: now } },
  })
  if (expired.length === 0) return
  await tx.diamondBatch.updateMany({
    where: { id: { in: expired.map((b) => b.id) } },
    data: { remaining: 0 },
  })
  const lost = expired.reduce((sum, b) => sum + b.remaining, 0)
  await record(tx, userId, 'EXPIRE', -lost, '赠送钻石过期', now)
}

interface GrantInput {
  userId: string
  source: DiamondSource
  amount: number
  note: string
  now: Date
  orderId?: string
}

/** 赠送钻 30 天有效，购买钻永久有效 */
export async function grant(tx: Tx, input: GrantInput): Promise<void> {
  const { userId, source, amount, note, now, orderId } = input
  await settleExpired(tx, userId, now)
  await tx.diamondBatch.create({
    data: {
      userId,
      source,
      amount,
      remaining: amount,
      orderId,
      expiresAt: source === 'PURCHASE' ? null : giftExpiry(now),
      createdAt: now,
    },
  })
  await record(tx, userId, source, amount, note, now)
}

/** 扣钻：先扣最快过期的赠送钻，最后扣永久的购买钻 */
export async function spend(tx: Tx, userId: string, amount: number, note: string, now: Date) {
  await settleExpired(tx, userId, now)
  const batches = await tx.diamondBatch.findMany({
    where: liveWhere(userId, now),
    orderBy: [{ expiresAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
  })
  const balance = batches.reduce((sum, b) => sum + b.remaining, 0)
  if (balance < amount) {
    throw new ApiError('钻石不足，请先购买', 402, { balance, shortfall: amount - balance })
  }
  let left = amount
  for (const batch of batches) {
    if (left === 0) break
    const used = Math.min(batch.remaining, left)
    await tx.diamondBatch.update({
      where: { id: batch.id },
      data: { remaining: batch.remaining - used },
    })
    left -= used
  }
  await record(tx, userId, 'REDEEM', -amount, note, now)
}

/** 订单退款：扣回该订单尚未用掉的钻 */
export async function revokePurchase(tx: Tx, userId: string, orderId: string, now: Date) {
  const batch = await tx.diamondBatch.findUnique({ where: { orderId } })
  if (!batch || batch.remaining === 0) return
  await tx.diamondBatch.update({ where: { id: batch.id }, data: { remaining: 0 } })
  await record(tx, userId, 'REFUND', -batch.remaining, '订单退款', now)
}

export async function getExpiringSoon(db: Tx, userId: string, now = new Date()) {
  const until = new Date(now.getTime() + EXPIRING_WINDOW_DAYS * DAY_MS)
  const batches = await db.diamondBatch.findMany({
    where: { userId, remaining: { gt: 0 }, expiresAt: { gt: now, lte: until } },
    orderBy: { expiresAt: 'asc' },
  })
  if (batches.length === 0) return null
  return {
    amount: batches.reduce((sum, b) => sum + b.remaining, 0),
    earliest: batches[0].expiresAt,
  }
}
