import { z } from 'zod'
import { optionalUser } from '@/lib/auth'
import { SUBJECT_VALUES, gradesOfStage } from '@/lib/catalog'
import { prisma } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { handle } from '@/lib/http'
import { materialInclude, toMaterialView, visibleMaterialWhere } from '@/lib/materials'

const query = z.object({
  schoolId: z.string().optional(),
  knowledgePointId: z.string().optional(),
  stage: z.enum(['PRIMARY', 'JUNIOR', 'SENIOR']).optional(),
  subject: z.enum(SUBJECT_VALUES).optional(),
  semesterId: z.string().optional(),
  examTypeId: z.string().optional(),
  levelId: z.string().optional(),
})

/** 游客可按所选学校浏览；登录用户固定为本校 */
export const GET = handle(async (req) => {
  const user = await optionalUser(req)
  const input = query.parse(Object.fromEntries(new URL(req.url).searchParams))
  const schoolId = user?.schoolId ?? input.schoolId
  if (!schoolId) throw new ApiError('请先选择学校')

  const materials = await prisma.material.findMany({
    where: {
      ...visibleMaterialWhere(schoolId),
      knowledgePointId: input.knowledgePointId,
      grade: input.stage ? { in: gradesOfStage(input.stage) } : undefined,
      subject: input.subject,
      semesterId: input.semesterId,
      examTypeId: input.examTypeId,
      levelId: input.levelId,
    },
    include: materialInclude,
    orderBy: [{ grade: 'asc' }, { subject: 'asc' }, { title: 'asc' }],
    take: 300,
  })

  if (!user) return materials.map((m) => toMaterialView(m))
  const scope = { userId: user.id, materialId: { in: materials.map((m) => m.id) } }
  const [owned, cart] = await Promise.all([
    prisma.redemption.findMany({ where: scope, select: { materialId: true } }),
    prisma.cartItem.findMany({ where: scope, select: { materialId: true } }),
  ])
  const ownedIds = new Set(owned.map((r) => r.materialId))
  const cartIds = new Set(cart.map((c) => c.materialId))
  return materials.map((m) => toMaterialView(m, ownedIds, cartIds))
})
