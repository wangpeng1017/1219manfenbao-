import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { handle, readJson } from '@/lib/http'
import { materialInclude, toMaterialView, visibleMaterialWhere } from '@/lib/materials'

const body = z.object({ id: z.string().min(1) })

export const GET = handle(async (req) => {
  const user = await requireUser(req)
  const items = await prisma.cartItem.findMany({
    where: { userId: user.id, material: visibleMaterialWhere(user.schoolId) },
    include: { material: { include: materialInclude } },
    orderBy: { createdAt: 'desc' },
  })
  const cartIds = new Set(items.map((i) => i.materialId))
  return items.map((i) => toMaterialView(i.material, new Set(), cartIds))
})

export const POST = handle(async (req) => {
  const user = await requireUser(req)
  const { id } = body.parse(await readJson(req))
  const material = await prisma.material.findFirst({
    where: { id, ...visibleMaterialWhere(user.schoolId) },
  })
  if (!material) throw new ApiError('该资料已下架', 409)
  const key = { userId_materialId: { userId: user.id, materialId: id } }
  if (await prisma.redemption.findUnique({ where: key })) throw new ApiError('已兑换过，可直接下载')
  await prisma.cartItem.upsert({ where: key, create: { userId: user.id, materialId: id }, update: {} })
  return null
})

export const DELETE = handle(async (req) => {
  const user = await requireUser(req)
  const materialId = new URL(req.url).searchParams.get('id') ?? ''
  await prisma.cartItem.deleteMany({ where: { userId: user.id, materialId } })
  return null
})
