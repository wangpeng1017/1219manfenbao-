import { GRADES, STAGES, SUBJECTS } from '@/lib/catalog'
import { prisma } from '@/lib/db'
import { handle } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** 公开字典：学校（可搜索）、学段、年级、科目、分类 */
export const GET = handle(async (req) => {
  const q = new URL(req.url).searchParams.get('q')?.trim() ?? ''
  const [schools, categories] = await Promise.all([
    prisma.school.findMany({
      where: { enabled: true, name: { contains: q } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
      take: 100,
    }),
    prisma.category.findMany({
      where: { enabled: true },
      orderBy: [{ sort: 'asc' }, { name: 'asc' }],
      select: { id: true, kind: true, name: true, subject: true },
    }),
  ])
  const ofKind = (kind: string) => categories.filter((c) => c.kind === kind)
  return {
    schools,
    grades: GRADES,
    stages: STAGES,
    subjects: SUBJECTS,
    levels: ofKind('LEVEL'),
    semesters: ofKind('SEMESTER'),
    examTypes: ofKind('EXAM_TYPE'),
    knowledgePoints: ofKind('KNOWLEDGE_POINT'),
  }
})
