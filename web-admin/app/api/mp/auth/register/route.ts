import { z } from 'zod'
import { ApiError } from '@/lib/errors'
import { handle, readJson } from '@/lib/http'
import { toSession } from '@/lib/profile'
import { registerUser } from '@/lib/register'
import { verifyToken } from '@/lib/token'
import { getPhoneNumber } from '@/lib/wechat'

const body = z.object({
  regToken: z.string().min(1),
  phoneCode: z.string().min(1).max(128),
  schoolId: z.string().min(1),
  grade: z.number().int().min(1).max(12),
  agreed: z.literal(true),
  inviterId: z.string().max(64).optional(),
})

export const POST = handle(async (req) => {
  const input = body.parse(await readJson(req))
  const { openid } = verifyToken('register', input.regToken)
  const phone = await getPhoneNumber(input.phoneCode)
  if (!/^1\d{10}$/.test(phone)) throw new ApiError('手机号格式不正确')
  return toSession(await registerUser({ ...input, openid, phone }))
})
