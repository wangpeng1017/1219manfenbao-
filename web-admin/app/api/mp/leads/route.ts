import { z } from 'zod'
import { prisma } from '@/lib/db'
import { handle, readJson } from '@/lib/http'

const body = z.object({
  schoolName: z.string().trim().min(2).max(50),
  phone: z.string().regex(/^1\d{10}$/),
})

/** 所选学校暂无资料时留资（游客可提交；同一手机号同一学校只留一条） */
export const POST = handle(async (req) => {
  const data = body.parse(await readJson(req))
  if (!(await prisma.lead.findFirst({ where: data }))) await prisma.lead.create({ data })
  return null
})
