/** 买钻订单唯一入口 */
import type { OrderStatus } from '@prisma/client'
import { randomBytes } from 'node:crypto'
import { prisma } from './db'
import { grant, lockUser, revokePurchase } from './diamond'
import { isPurchaseEnabled } from './env'
import { ApiError } from './errors'
import { notifyProvideGoods, queryPayState } from './wechat'

const RECONCILE_WINDOW_MS = 24 * 3600_000

/** 向微信查单并到账，返回是否已支付 */
export async function confirmOrder(openid: string, order: { outTradeNo: string; status: OrderStatus }) {
  if (order.status !== 'PENDING') return order.status === 'PAID'
  if ((await queryPayState(openid, order.outTradeNo)) !== 'paid') return false
  await settlePaidOrder(order.outTradeNo)
  try {
    await notifyProvideGoods(order.outTradeNo)
  } catch (error) {
    console.error('发货确认失败（钻石已到账）', order.outTradeNo, error)
  }
  return true
}

/** 补单：推送丢失且支付当场没查到时，用户下次打开钻石页再查一遍 */
export async function reconcilePending(user: { id: string; openid: string }, now = new Date()) {
  const pending = await prisma.order.findMany({
    where: {
      userId: user.id,
      status: 'PENDING',
      createdAt: { gte: new Date(now.getTime() - RECONCILE_WINDOW_MS) },
    },
    orderBy: { createdAt: 'desc' },
    take: 5,
  })
  for (const order of pending) {
    try {
      await confirmOrder(user.openid, order)
    } catch (error) {
      console.error('补单查询失败', order.outTradeNo, error)
    }
  }
}

/** 用户可购套餐；买钻未开放时为空 */
export async function listPackages() {
  if (!isPurchaseEnabled()) return []
  return prisma.package.findMany({
    where: { enabled: true },
    orderBy: [{ sort: 'asc' }, { priceFen: 'asc' }],
    select: { id: true, name: true, priceFen: true, diamonds: true },
  })
}

export async function createOrder(userId: string, packageId: string) {
  if (!isPurchaseEnabled()) throw new ApiError('暂未开放购买', 403)
  const pack = await prisma.package.findFirst({ where: { id: packageId, enabled: true } })
  if (!pack) throw new ApiError('该套餐已下架，请刷新后重试', 409)
  return prisma.order.create({
    data: {
      outTradeNo: `MF${Date.now()}${randomBytes(6).toString('hex')}`,
      userId,
      productId: pack.productId,
      priceFen: pack.priceFen,
      diamonds: pack.diamonds,
    },
  })
}

/** 支付成功到账；推送与轮询都走这里，重复调用只到账一次 */
export async function settlePaidOrder(outTradeNo: string, now = new Date()): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { outTradeNo } })
    if (!order) throw new ApiError('订单不存在', 404)
    await lockUser(tx, order.userId)
    const claimed = await tx.order.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: { status: 'PAID', paidAt: now },
    })
    if (claimed.count === 0) return
    await grant(tx, {
      userId: order.userId,
      source: 'PURCHASE',
      amount: order.diamonds,
      note: `购买 ${order.diamonds} 钻`,
      orderId: order.id,
      now,
    })
  })
}

export async function refundOrder(outTradeNo: string, now = new Date()): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { outTradeNo } })
    if (!order) throw new ApiError('订单不存在', 404)
    await lockUser(tx, order.userId)
    const claimed = await tx.order.updateMany({
      where: { id: order.id, status: 'PAID' },
      data: { status: 'REFUNDED' },
    })
    if (claimed.count > 0) await revokePurchase(tx, order.userId, order.id, now)
  })
}
