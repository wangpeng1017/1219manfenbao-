import { getRecordType } from '@/lib/admin-records'
import { requireAdmin } from '@/lib/auth'
import { handle } from '@/lib/http'

const PAGE_SIZE = 50

export const GET = handle(async (req, { type }) => {
  const record = getRecordType(type)
  await requireAdmin(req, record.permission)
  const page = Math.max(1, Number(new URL(req.url).searchParams.get('page')) || 1)
  const [rows, total] = await record.fetch((page - 1) * PAGE_SIZE, PAGE_SIZE)
  return { rows, total, pageSize: PAGE_SIZE }
})
