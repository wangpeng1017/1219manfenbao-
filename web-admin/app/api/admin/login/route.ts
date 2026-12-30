import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { ROLE_PERMISSIONS } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { handle, readJson } from '@/lib/http'
import { signToken } from '@/lib/token'

const body = z.object({ username: z.string().min(1).max(30), password: z.string().min(1).max(72) })

const MAX_FAILS = 5
const LOCK_MS = 15 * 60_000
// 单进程部署够用；多实例时需换共享存储
const fails = new Map<string, { count: number; until: number }>()

export const POST = handle(async (req) => {
  const { username, password } = body.parse(await readJson(req))
  const record = fails.get(username)
  const locked = record && record.count >= MAX_FAILS && record.until > Date.now()
  if (locked) throw new ApiError('密码错误次数过多，请 15 分钟后再试', 429)

  const admin = await prisma.adminUser.findUnique({ where: { username } })
  if (!admin?.enabled || !(await bcrypt.compare(password, admin.passwordHash))) {
    const count = record && record.until > Date.now() ? record.count + 1 : 1
    fails.set(username, { count, until: Date.now() + LOCK_MS })
    throw new ApiError('账号或密码错误', 401)
  }
  fails.delete(username)
  return {
    token: signToken('admin', { aid: admin.id }, 12 * 3600),
    username: admin.username,
    permissions: ROLE_PERMISSIONS[admin.role],
  }
})
