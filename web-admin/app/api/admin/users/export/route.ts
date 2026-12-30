import { formatTime } from '@/lib/admin-records'
import { requireAdmin } from '@/lib/auth'
import { gradeLabel } from '@/lib/catalog'
import { toCsv } from '@/lib/csv'
import { prisma } from '@/lib/db'
import { handle } from '@/lib/http'

/** 导出注册用户（含未成年人相关信息，仅超级管理员） */
export const GET = handle(async (req) => {
  const admin = await requireAdmin(req, 'export')
  const users = await prisma.user.findMany({ include: { school: true }, orderBy: { createdAt: 'asc' } })
  console.info(`[导出用户] 管理员=${admin.username} 条数=${users.length}`)
  const csv = toCsv(
    ['手机号', '学校', '年级', '注册时间'],
    users.map((u) => [u.phone, u.school.name, gradeLabel(u.grade), formatTime(u.createdAt)]),
  )
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8' } })
})
