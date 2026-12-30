/** 后台字典类数据（学校/分类/套餐/账号）的唯一增删改查注册表 */
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import type { Permission } from './auth'
import { prisma } from './db'
import { ApiError } from './errors'

interface Dict {
  permission: Permission
  list: () => Promise<unknown>
  create: (body: unknown) => Promise<unknown>
  update: (id: string, body: unknown, adminId: string) => Promise<unknown>
  remove: (id: string, adminId: string) => Promise<unknown>
}

const name = z.string().trim().min(1).max(50)
const sort = z.number().int().min(0).default(0)
const enabled = z.boolean().default(true)

const school = z.object({ name, enabled })
const category = z
  .object({
    kind: z.enum(['LEVEL', 'SEMESTER', 'EXAM_TYPE', 'KNOWLEDGE_POINT']),
    name,
    subject: z.string().max(20).nullish().transform((v) => v ?? ''),
    sort,
    enabled,
  })
  .refine((c) => c.kind !== 'KNOWLEDGE_POINT' || c.subject, { message: '知识点必须选择科目' })
const pack = z.object({
  name,
  priceFen: z.number().int().min(1),
  diamonds: z.number().int().min(1),
  productId: z.string().trim().min(1).max(64),
  enabled,
  sort,
})
const account = z.object({
  username: z.string().trim().min(3).max(30),
  password: z.string().min(10, '密码至少 10 位').max(72).optional().or(z.literal('')),
  role: z.enum(['SUPER', 'OPERATOR']),
  enabled,
})

const accountFields = { id: true, username: true, role: true, enabled: true, createdAt: true }

export const DICTS: Record<string, Dict> = {
  schools: {
    permission: 'content',
    list: async () => {
      const rows = await prisma.school.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { materials: true, users: true } } },
      })
      return rows.map(({ _count, ...s }) => ({ ...s, materialCount: _count.materials, userCount: _count.users }))
    },
    create: (body) => prisma.school.create({ data: school.parse(body) }),
    update: (id, body) => prisma.school.update({ where: { id }, data: school.parse(body) }),
    remove: (id) => prisma.school.delete({ where: { id } }),
  },
  categories: {
    permission: 'content',
    list: () => prisma.category.findMany({ orderBy: [{ kind: 'asc' }, { sort: 'asc' }, { name: 'asc' }] }),
    create: (body) => prisma.category.create({ data: category.parse(body) }),
    update: (id, body) => prisma.category.update({ where: { id }, data: category.parse(body) }),
    remove: (id) => prisma.category.delete({ where: { id } }),
  },
  packages: {
    permission: 'finance',
    list: () => prisma.package.findMany({ orderBy: [{ sort: 'asc' }, { priceFen: 'asc' }] }),
    create: (body) => prisma.package.create({ data: pack.parse(body) }),
    update: (id, body) => prisma.package.update({ where: { id }, data: pack.parse(body) }),
    remove: (id) => prisma.package.delete({ where: { id } }),
  },
  admins: {
    permission: 'system',
    list: () => prisma.adminUser.findMany({ select: accountFields, orderBy: { createdAt: 'asc' } }),
    create: async (body) => {
      const { password, ...data } = account.parse(body)
      if (!password) throw new ApiError('请设置密码（至少 10 位）')
      return prisma.adminUser.create({
        data: { ...data, passwordHash: await bcrypt.hash(password, 12) },
        select: accountFields,
      })
    },
    update: async (id, body, adminId) => {
      const { password, ...data } = account.parse(body)
      if (id === adminId && (!data.enabled || data.role !== 'SUPER')) {
        throw new ApiError('不能停用或降级自己的账号')
      }
      return prisma.adminUser.update({
        where: { id },
        data: { ...data, ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) },
        select: accountFields,
      })
    },
    remove: async (id, adminId) => {
      if (id === adminId) throw new ApiError('不能删除自己的账号')
      return prisma.adminUser.delete({ where: { id }, select: accountFields })
    },
  },
}

export function getDict(entity: string): Dict {
  const dict = Object.hasOwn(DICTS, entity) ? DICTS[entity] : undefined
  if (!dict) throw new ApiError('接口不存在', 404)
  return dict
}
