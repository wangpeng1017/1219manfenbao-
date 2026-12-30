import { requireAdmin } from '@/lib/auth'
import { gradeLabel, subjectLabel } from '@/lib/catalog'
import { prisma } from '@/lib/db'
import { handle } from '@/lib/http'

/** 按年级 × 科目的下载量与兑换量 */
export const GET = handle(async (req) => {
  await requireAdmin(req, 'content')
  const rows = await prisma.$queryRaw<{ grade: number; subject: string; downloads: number; redemptions: number }[]>`
    SELECT m.grade, m.subject::text AS subject,
      COALESCE(SUM((SELECT COUNT(*) FROM download_logs d WHERE d."materialId" = m.id)), 0)::int AS downloads,
      COALESCE(SUM((SELECT COUNT(*) FROM redemptions r WHERE r."materialId" = m.id)), 0)::int AS redemptions
    FROM materials m
    GROUP BY m.grade, m.subject
    ORDER BY downloads DESC, m.grade`
  return rows.map((r) => ({
    ...r,
    key: `${r.grade}-${r.subject}`,
    gradeLabel: gradeLabel(r.grade),
    subjectLabel: subjectLabel(r.subject),
  }))
})
