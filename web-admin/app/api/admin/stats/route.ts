import { requireAdmin } from '@/lib/auth'
import { PRACTICE_EXT, gradeLabel, subjectLabel } from '@/lib/catalog'
import { prisma } from '@/lib/db'
import { handle } from '@/lib/http'

/** 按年级 × 科目的下载量与兑换量；带 ?summary=1 时同时返回首页 KPI 概览 */
export const GET = handle(async (req) => {
  await requireAdmin(req, 'content')
  const rows = await prisma.$queryRaw<{ grade: number; subject: string; downloads: number; redemptions: number }[]>`
    SELECT m.grade, m.subject::text AS subject,
      COALESCE(SUM((SELECT COUNT(*) FROM download_logs d WHERE d."materialId" = m.id)), 0)::int AS downloads,
      COALESCE(SUM((SELECT COUNT(*) FROM redemptions r WHERE r."materialId" = m.id)), 0)::int AS redemptions
    FROM materials m
    GROUP BY m.grade, m.subject
    ORDER BY downloads DESC, m.grade`
  const list = rows.map((r) => ({
    ...r,
    key: `${r.grade}-${r.subject}`,
    gradeLabel: gradeLabel(r.grade),
    subjectLabel: subjectLabel(r.subject),
  }))

  const url = new URL(req.url)
  if (url.searchParams.get('summary') !== '1') return list

  const [users, schools, onShelfMaterials, practiceMaterials, redemptions, downloads, leads] = await Promise.all([
    prisma.user.count(),
    prisma.school.count({ where: { enabled: true } }),
    prisma.material.count({ where: { onShelf: true } }),
    prisma.material.count({ where: { onShelf: true, fileExt: PRACTICE_EXT } }),
    prisma.redemption.count(),
    prisma.downloadLog.count(),
    prisma.lead.count(),
  ])
  return {
    summary: { users, schools, onShelfMaterials, practiceMaterials, redemptions, downloads, leads },
    rows: list,
  }
})
