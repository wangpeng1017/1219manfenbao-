import { prisma } from './db'
import { getBalance, lockUser, spend } from './diamond'
import { ApiError } from './errors'
import { rewardInviter } from './invite'
import { visibleMaterialWhere } from './materials'

/** 打开已兑换资料（下载 / 在线练习）共用的归属校验，并记一次下载量 */
export async function openRedeemed(userId: string, materialId: string) {
  const redemption = await prisma.redemption.findUnique({
    where: { userId_materialId: { userId, materialId } },
    include: { material: true },
  })
  if (!redemption) throw new ApiError('请先兑换该资料', 403)
  await prisma.downloadLog.create({ data: { userId, materialId } })
  return redemption.material
}

/** 单份下载与购物车结算共用的兑换入口；已兑换过的不重复扣钻 */
export async function redeem(userId: string, materialIds: string[], now = new Date()) {
  const ids = [...new Set(materialIds)]
  return prisma.$transaction(
    async (tx) => {
      await lockUser(tx, userId)
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } })
      const owned = await tx.redemption.findMany({
        where: { userId, materialId: { in: ids } },
        select: { materialId: true },
      })
      const ownedIds = new Set(owned.map((o) => o.materialId))
      const wanted = ids.filter((id) => !ownedIds.has(id))
      const materials = await tx.material.findMany({
        where: { id: { in: wanted }, ...visibleMaterialWhere(user.schoolId) },
      })
      if (materials.length !== wanted.length) {
        throw new ApiError('部分资料已下架或不属于当前学校，请刷新后重试', 409)
      }

      const charged = materials.reduce((sum, m) => sum + m.price, 0)
      if (charged > 0) {
        const note = materials.length === 1 ? materials[0].title : `批量兑换 ${materials.length} 份资料`
        await spend(tx, userId, charged, note, now)
      }
      if (materials.length > 0) {
        await tx.redemption.createMany({
          data: materials.map((m) => ({ userId, materialId: m.id, price: m.price, createdAt: now })),
        })
        await rewardInviter(tx, userId, now)
      }
      await tx.cartItem.deleteMany({ where: { userId, materialId: { in: ids } } })

      return { charged, count: materials.length, balance: await getBalance(tx, userId, now) }
    },
    { timeout: 20_000, maxWait: 10_000 },
  )
}
