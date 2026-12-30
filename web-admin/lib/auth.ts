/** 鉴权唯一入口：小程序用户与后台管理员 */
import type { AdminRole } from '@prisma/client'
import { prisma } from './db'
import { ApiError } from './errors'
import { verifyToken } from './token'

export type Permission = 'content' | 'finance' | 'export' | 'system'

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  SUPER: ['content', 'finance', 'export', 'system'],
  OPERATOR: ['content'],
}

const bearer = (req: Request) => req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''

export async function optionalUser(req: Request) {
  const token = bearer(req)
  if (!token) return null
  const { uid } = verifyToken('user', token)
  const user = await prisma.user.findUnique({ where: { id: uid } })
  if (!user) throw new ApiError('登录已失效，请重新进入', 401)
  return user
}

export async function requireUser(req: Request) {
  const user = await optionalUser(req)
  if (!user) throw new ApiError('请先登录', 401)
  return user
}

export async function requireAdmin(req: Request, permission: Permission) {
  const { aid } = verifyToken('admin', bearer(req))
  const admin = await prisma.adminUser.findUnique({ where: { id: aid } })
  if (!admin?.enabled) throw new ApiError('账号已停用', 401)
  if (!ROLE_PERMISSIONS[admin.role].includes(permission)) {
    throw new ApiError('当前账号没有此操作权限', 403)
  }
  return admin
}
