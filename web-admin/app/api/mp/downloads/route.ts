import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { handle } from '@/lib/http'
import { materialInclude, toMaterialView } from '@/lib/materials'

/** 我兑换过的资料 */
export const GET = handle(async (req) => {
  const user = await requireUser(req)
  const rows = await prisma.redemption.findMany({
    where: { userId: user.id },
    include: { material: { include: materialInclude } },
    orderBy: { createdAt: 'desc' },
  })
  const owned = new Set(rows.map((r) => r.materialId))
  return rows.map((r) => toMaterialView(r.material, owned))
})
