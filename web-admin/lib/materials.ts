/** 资料的可见性与展示结构唯一入口 */
import type { Prisma } from '@prisma/client'
import { PRACTICE_EXT, formatLabel, gradeLabel, subjectLabel } from './catalog'
import { isPracticeEnabled } from './env'

/** 用户仅可见本校已上架资料；免费版关闭在线练习时隐藏练习类型资料 */
export const visibleMaterialWhere = (schoolId: string): Prisma.MaterialWhereInput => ({
  schoolId,
  onShelf: true,
  ...(isPracticeEnabled() ? {} : { fileExt: { not: PRACTICE_EXT } }),
})

export const materialInclude = {
  level: true,
  semester: true,
  examType: true,
  knowledgePoint: true,
} satisfies Prisma.MaterialInclude

export type MaterialRow = Prisma.MaterialGetPayload<{ include: typeof materialInclude }>

/** 返回给小程序的字段，不含 fileKey */
export function toMaterialView(
  m: MaterialRow,
  owned: ReadonlySet<string> = new Set(),
  inCart: ReadonlySet<string> = new Set(),
) {
  return {
    id: m.id,
    title: m.title,
    grade: m.grade,
    gradeLabel: gradeLabel(m.grade),
    subject: m.subject,
    subjectLabel: subjectLabel(m.subject),
    levelId: m.levelId,
    levelName: m.level.name,
    semesterName: m.semester?.name ?? '',
    examTypeName: m.examType?.name ?? '',
    knowledgePointName: m.knowledgePoint?.name ?? '',
    fileExt: m.fileExt,
    formatLabel: formatLabel(m.fileExt),
    isPractice: m.fileExt === PRACTICE_EXT,
    fileSize: m.fileSize,
    price: m.price,
    owned: owned.has(m.id),
    inCart: inCart.has(m.id),
  }
}
