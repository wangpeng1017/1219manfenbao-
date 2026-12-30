/** 章节练习：内容结构、Excel 模版生成与解析的唯一入口。列定义只写一份，模版和解析不会对不上 */
import ExcelJS from 'exceljs'
import { ApiError } from './errors'

export interface Question {
  no: string
  type: string
  stars: number
  stem: string
  options: string[]
  answer: number
  source: string
  score: number
}

export interface Section {
  no: string
  title: string
  tag: string
  goal: string
  passRate: number
  basis: string
  mix: string
  /** 为空表示该小节待补充 */
  questions: Question[]
}

export interface PracticeContent {
  title: string
  goal: string
  passRate: number
  abilityCount: number
  framework: { branch: string; nodes: { name: string; note: string; sectionNo: string }[] }[]
  sections: Section[]
}

export const LETTERS = ['A', 'B', 'C', 'D']
const OPTION_COLUMNS = LETTERS.map((l) => `选项${l}`)

const CHAPTER = { name: '章', columns: ['项目', '内容'] }
const FRAMEWORK = { name: '知识框架', columns: ['分支', '知识点', '说明', '小节号'] }
const SECTION = { name: '小节', columns: ['小节号', '标题', '能力标签', '本节目标', '达标线', '选题依据', '题型配比'] }
const QUESTION = {
  name: '题目',
  columns: ['小节号', '题号', '题型', '难度', '题干', ...OPTION_COLUMNS, '正确答案', '题源', '分值'],
}
const WIDE = ['内容', '本节目标', '选题依据', '题型配比', '题干', '说明']

export async function buildWorkbook(content: PracticeContent): Promise<Buffer> {
  const book = new ExcelJS.Workbook()
  const add = (sheet: typeof CHAPTER, rows: (string | number)[][]) => {
    const ws = book.addWorksheet(sheet.name)
    // 整列设为文本，避免 Excel 把 1.10、1/2、+3 改成数字、日期或公式
    ws.columns = sheet.columns.map((header) => ({ header, width: WIDE.includes(header) ? 40 : 14, style: { numFmt: '@' } }))
    rows.forEach((row) => ws.addRow(row.map(String)))
    ws.getRow(1).font = { bold: true }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }
  add(CHAPTER, [
    ['章标题', content.title],
    ['总目标', content.goal],
    ['综合达标线', content.passRate],
    ['能力维度数', content.abilityCount],
  ])
  add(FRAMEWORK, content.framework.flatMap((f) => f.nodes.map((n) => [f.branch, n.name, n.note, n.sectionNo])))
  add(SECTION, content.sections.map((s) => [s.no, s.title, s.tag, s.goal, s.passRate || '', s.basis, s.mix]))
  add(
    QUESTION,
    content.sections.flatMap((s) =>
      s.questions.map((q) => [
        s.no, q.no, q.type, q.stars, q.stem,
        ...LETTERS.map((_, i) => q.options[i] ?? ''),
        LETTERS[q.answer], q.source, q.score,
      ]),
    ),
  )
  return Buffer.from(await book.xlsx.writeBuffer())
}

interface Row {
  line: number
  get: (column: string) => string
}

const cellText = (cell: ExcelJS.Cell): string => {
  if (cell.value === null || cell.value === undefined) return ''
  try {
    return String(cell.text).trim()
  } catch {
    return '' // 公式没有计算结果时 exceljs 读取会抛错，按空格处理
  }
}

function readRows(book: ExcelJS.Workbook, sheet: typeof CHAPTER): Row[] {
  const ws = book.getWorksheet(sheet.name)
  if (!ws) throw new ApiError(`缺少工作表“${sheet.name}”，请使用下载的模版`)
  const headers = new Map<string, number>()
  ws.getRow(1).eachCell((cell, col) => headers.set(cellText(cell), col))
  const missing = sheet.columns.filter((c) => !headers.has(c))
  if (missing.length) throw new ApiError(`工作表“${sheet.name}”缺少列：${missing.join('、')}`)

  const rows: Row[] = []
  ws.eachRow((row, line) => {
    if (line === 1) return
    const values = new Map(sheet.columns.map((c) => [c, cellText(row.getCell(headers.get(c)!))]))
    if ([...values.values()].some(Boolean)) rows.push({ line, get: (c) => values.get(c) ?? '' })
  })
  return rows
}

/** 85、85%、0.85 都按 85 处理；不合法返回 0 */
const toRate = (raw: string): number => {
  const n = Number(raw.replace('%', ''))
  const rate = Math.round(n > 0 && n <= 1 ? n * 100 : n)
  return raw && rate > 0 && rate <= 100 ? rate : 0
}

const toInt = (raw: string, fallback: number): number => {
  if (!raw) return fallback
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 ? n : -1
}

type Report = (sheet: typeof CHAPTER, line: number, message: string) => void

function readSections(book: ExcelJS.Workbook, report: Report): Section[] {
  const sections: Section[] = []
  for (const row of readRows(book, SECTION)) {
    const no = row.get('小节号')
    if (!no || !row.get('标题')) report(SECTION, row.line, '小节号和标题不能为空')
    else if (sections.some((s) => s.no === no)) report(SECTION, row.line, `小节号 ${no} 重复`)
    else {
      sections.push({
        no,
        title: row.get('标题'),
        tag: row.get('能力标签'),
        goal: row.get('本节目标'),
        passRate: toRate(row.get('达标线')),
        basis: row.get('选题依据'),
        mix: row.get('题型配比'),
        questions: [],
      })
    }
  }
  return sections
}

function readQuestions(book: ExcelJS.Workbook, sections: Section[], report: Report): void {
  const used = new Set<string>()
  for (const row of readRows(book, QUESTION)) {
    const fail = (message: string) => report(QUESTION, row.line, message)
    const section = sections.find((s) => s.no === row.get('小节号'))
    const options = OPTION_COLUMNS.map((c) => row.get(c))
    const filled = options.filter(Boolean)
    const answer = LETTERS.indexOf(row.get('正确答案').toUpperCase())
    const stars = toInt(row.get('难度'), 1)
    const score = toInt(row.get('分值'), 0)
    const no = row.get('题号') || `${row.get('小节号')}-${String((section?.questions.length ?? 0) + 1).padStart(2, '0')}`

    if (!section) fail(`小节号“${row.get('小节号')}”在“小节”表里不存在`)
    else if (!row.get('题干')) fail('题干不能为空')
    else if (filled.length < 2 || options.slice(0, filled.length).some((o) => !o)) fail('选项要从 A 开始连续填写，至少两个')
    else if (answer < 0 || answer >= filled.length) fail('正确答案要填已有选项的字母')
    else if (stars < 1 || stars > 3) fail('难度填 1、2 或 3')
    else if (score < 0) fail('分值要填整数')
    else if (used.has(no)) fail(`题号 ${no} 重复`)
    else {
      used.add(no)
      section.questions.push({
        no, stars, score, answer,
        type: row.get('题型'),
        stem: row.get('题干'),
        options: filled,
        source: row.get('题源'),
      })
    }
  }
}

function readFramework(book: ExcelJS.Workbook, sections: Section[], report: Report): PracticeContent['framework'] {
  const framework: PracticeContent['framework'] = []
  for (const row of readRows(book, FRAMEWORK)) {
    const branch = row.get('分支')
    const sectionNo = row.get('小节号')
    if (!branch || !row.get('知识点')) report(FRAMEWORK, row.line, '分支和知识点不能为空')
    else if (sectionNo && !sections.some((s) => s.no === sectionNo)) {
      report(FRAMEWORK, row.line, `小节号“${sectionNo}”在“小节”表里不存在`)
    } else {
      const node = { name: row.get('知识点'), note: row.get('说明'), sectionNo }
      const found = framework.find((f) => f.branch === branch)
      if (found) found.nodes.push(node)
      else framework.push({ branch, nodes: [node] })
    }
  }
  return framework
}

/** 解析老师提交的模版；所有问题一次性报出来 */
export async function parseWorkbook(data: ArrayBuffer): Promise<PracticeContent> {
  const book = new ExcelJS.Workbook()
  try {
    await book.xlsx.load(data)
  } catch (error) {
    console.error('读取 Excel 失败', error)
    throw new ApiError('不是有效的 Excel（.xlsx）文件')
  }

  const errors: string[] = []
  const report: Report = (sheet, line, message) => errors.push(`${sheet.name}表第${line}行：${message}`)

  const chapter = new Map(readRows(book, CHAPTER).map((r) => [r.get('项目'), r.get('内容')]))
  const title = chapter.get('章标题') ?? ''
  const goal = chapter.get('总目标') ?? ''
  const passRate = toRate(chapter.get('综合达标线') ?? '')
  const abilityCount = toInt(chapter.get('能力维度数') ?? '', 0)
  if (!title || !goal) errors.push('章表：章标题和总目标不能为空')
  if (!passRate) errors.push('章表：综合达标线要填 1～100')
  if (abilityCount < 0) errors.push('章表：能力维度数要填整数')

  const sections = readSections(book, report)
  readQuestions(book, sections, report)
  const framework = readFramework(book, sections, report)

  for (const s of sections) {
    if (s.questions.length && (!s.goal || !s.passRate)) {
      errors.push(`小节表：${s.no} 已有题目，需填本节目标和达标线`)
    }
  }
  if (!errors.length && !sections.some((s) => s.questions.length)) errors.push('题目表：至少要有一道题')
  if (errors.length) {
    const more = errors.length > 8 ? `……共 ${errors.length} 处问题` : ''
    throw new ApiError(errors.slice(0, 8).join('；') + more)
  }
  return { title, goal, passRate, abilityCount, framework, sections }
}
