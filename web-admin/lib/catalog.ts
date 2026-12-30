/** 学段、年级、科目的唯一定义；小程序通过 /api/mp/meta 读取，不另写一份 */
export const SUBJECTS = [
  { value: 'CHINESE', label: '语文' },
  { value: 'MATH', label: '数学' },
  { value: 'ENGLISH', label: '英语' },
  { value: 'PHYSICS', label: '物理' },
  { value: 'CHEMISTRY', label: '化学' },
] as const

export type SubjectValue = (typeof SUBJECTS)[number]['value']
export const SUBJECT_VALUES = SUBJECTS.map((s) => s.value) as [SubjectValue, ...SubjectValue[]]

export const STAGES = [
  { value: 'PRIMARY', label: '小学', grades: [1, 2, 3, 4, 5, 6] },
  { value: 'JUNIOR', label: '初中', grades: [7, 8, 9] },
  { value: 'SENIOR', label: '高中', grades: [10, 11, 12] },
] as const

const GRADE_LABELS = [
  '一年级', '二年级', '三年级', '四年级', '五年级', '六年级',
  '初一', '初二', '初三', '高一', '高二', '高三',
]

export const GRADES = GRADE_LABELS.map((label, i) => ({ value: i + 1, label }))

export const subjectLabel = (value: string) =>
  SUBJECTS.find((s) => s.value === value)?.label ?? '其他'

export const gradeLabel = (grade: number) => GRADE_LABELS[grade - 1] ?? '未知年级'

export const gradesOfStage = (stage: string): number[] => [
  ...(STAGES.find((s) => s.value === stage)?.grades ?? []),
]

export const CATEGORY_KINDS = [
  { value: 'LEVEL', label: '级别' },
  { value: 'SEMESTER', label: '学期' },
  { value: 'EXAM_TYPE', label: '考试类型' },
  { value: 'KNOWLEDGE_POINT', label: '知识点' },
] as const

/** 章节练习在资料表里的格式标记 */
export const PRACTICE_EXT = 'practice'

export const formatLabel = (ext: string) => (ext === PRACTICE_EXT ? '在线练习' : ext)

export const TXN_LABELS: Record<string, string> = {
  REGISTER_GIFT: '注册赠送',
  INVITE_GIFT: '邀请奖励',
  PURCHASE: '购买钻石',
  REDEEM: '兑换资料',
  EXPIRE: '过期扣除',
  REFUND: '退款扣回',
}

export const ORDER_LABELS: Record<string, string> = {
  PENDING: '待支付',
  PAID: '已支付',
  REFUNDED: '已退款',
}
