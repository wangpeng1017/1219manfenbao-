import { requireUser } from '@/lib/auth'
import { TXN_LABELS } from '@/lib/catalog'
import { prisma } from '@/lib/db'
import { handle } from '@/lib/http'
import { listPackages, reconcilePending } from '@/lib/orders'
import { toProfile } from '@/lib/profile'

/** 余额、即将过期提醒、流水、可购套餐 */
export const GET = handle(async (req) => {
  const user = await requireUser(req)
  await reconcilePending(user)
  const { balance, expiring } = await toProfile(user)
  const [txns, packages] = await Promise.all([
    prisma.diamondTxn.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 100 }),
    listPackages(),
  ])
  return {
    balance,
    expiring,
    packages,
    txns: txns.map((t) => ({
      id: t.id,
      label: TXN_LABELS[t.type],
      note: t.note,
      delta: t.delta,
      createdAt: t.createdAt,
    })),
  }
})
