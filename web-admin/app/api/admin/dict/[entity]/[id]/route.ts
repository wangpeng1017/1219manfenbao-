import { getDict } from '@/lib/admin-dict'
import { requireAdmin } from '@/lib/auth'
import { handle, readJson } from '@/lib/http'

export const PUT = handle(async (req, { entity, id }) => {
  const dict = getDict(entity)
  const admin = await requireAdmin(req, dict.permission)
  return dict.update(id, await readJson(req), admin.id)
})

export const DELETE = handle(async (req, { entity, id }) => {
  const dict = getDict(entity)
  const admin = await requireAdmin(req, dict.permission)
  return dict.remove(id, admin.id)
})
