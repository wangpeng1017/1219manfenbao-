import { z } from 'zod'
import { prisma } from '@/lib/db'
import { handle, readJson } from '@/lib/http'
import { toSession } from '@/lib/profile'
import { signToken } from '@/lib/token'
import { code2session } from '@/lib/wechat'

const body = z.object({ code: z.string().min(1).max(128) })

export const POST = handle(async (req) => {
  const { code } = body.parse(await readJson(req))
  const { openid } = await code2session(code)
  const user = await prisma.user.findUnique({ where: { openid } })
  if (user) return toSession(user)
  return { registered: false, regToken: signToken('register', { openid }, 600) }
})
