import { getDict } from '@/lib/admin-dict'
import { requireAdmin } from '@/lib/auth'
import { handle, readJson } from '@/lib/http'

export const GET = handle(async (req, { entity }) => {
  const dict = getDict(entity)
  await requireAdmin(req, dict.permission)
  return dict.list()
})

export const POST = handle(async (req, { entity }) => {
  const dict = getDict(entity)
  await requireAdmin(req, dict.permission)
  return dict.create(await readJson(req))
})
