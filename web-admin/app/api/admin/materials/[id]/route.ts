import { z } from 'zod'
import { deleteMaterial, materialMeta } from '@/lib/admin-materials'
import { requireAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { handle, readJson } from '@/lib/http'

const body = materialMeta.extend({ title: z.string().trim().min(1).max(100) })

export const PUT = handle(async (req, { id }) => {
  await requireAdmin(req, 'content')
  return prisma.material.update({ where: { id }, data: body.parse(await readJson(req)) })
})

export const DELETE = handle(async (req, { id }) => {
  await requireAdmin(req, 'content')
  await deleteMaterial(id)
})
