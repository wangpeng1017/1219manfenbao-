import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { handle, readJson } from '@/lib/http'
import { toProfile } from '@/lib/profile'

const body = z.object({ schoolId: z.string().min(1), grade: z.number().int().min(1).max(12) })

export const GET = handle(async (req) => toProfile(await requireUser(req)))

export const PUT = handle(async (req) => {
  const user = await requireUser(req)
  const data = body.parse(await readJson(req))
  const school = await prisma.school.findFirst({ where: { id: data.schoolId, enabled: true } })
  if (!school) throw new ApiError('所选学校不存在，请重新选择')
  // 换学校后购物车里的资料不再可见，一并清空
  if (school.id !== user.schoolId) await prisma.cartItem.deleteMany({ where: { userId: user.id } })
  return toProfile(await prisma.user.update({ where: { id: user.id }, data }))
})
