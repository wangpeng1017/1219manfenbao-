import ExcelJS from 'exceljs'
import { beforeAll, describe, expect, it } from 'vitest'
import { uploadMaterials } from '@/lib/admin-materials'
import { prisma } from '@/lib/db'
import { toMaterialView, materialInclude } from '@/lib/materials'
import { buildWorkbook, parseWorkbook, type PracticeContent } from '@/lib/practice'
import { SAMPLE_PRACTICE } from '@/lib/practice-sample'
import { loadFile } from '@/lib/storage'

const toArrayBuffer = (bytes: Buffer): ArrayBuffer => new Uint8Array(bytes).buffer

/** 在示例模版上改几格，得到“老师填错了”的文件 */
async function edited(change: (book: ExcelJS.Workbook) => void) {
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(toArrayBuffer(await buildWorkbook(SAMPLE_PRACTICE)))
  change(book)
  return toArrayBuffer(Buffer.from(await book.xlsx.writeBuffer()))
}

describe('章节练习模版', () => {
  it('下载的模版原样导回，内容一致', async () => {
    const parsed = await parseWorkbook(toArrayBuffer(await buildWorkbook(SAMPLE_PRACTICE)))
    expect(parsed).toEqual(SAMPLE_PRACTICE)
  })

  it('百分号和小数写法的达标线都认', async () => {
    const data = await edited((book) => {
      book.getWorksheet('章')!.getCell('B4').value = 0.75
      book.getWorksheet('小节')!.getCell('E2').value = '90%'
    })
    const parsed = await parseWorkbook(data)
    expect(parsed.passRate).toBe(75)
    expect(parsed.sections[0].passRate).toBe(90)
  })

  it('填错时指出哪张表哪一行，并一次报全', async () => {
    const data = await edited((book) => {
      const questions = book.getWorksheet('题目')!
      questions.getCell('J2').value = 'E'
      questions.getCell('A3').value = '9.9'
    })
    await expect(parseWorkbook(data)).rejects.toThrow(/题目表第2行：正确答案.*题目表第3行：小节号“9.9”/)
  })

  it('不是 Excel 的文件给出明确提示', async () => {
    await expect(parseWorkbook(toArrayBuffer(Buffer.from('hello')))).rejects.toThrow('不是有效的 Excel')
  })
})

describe('上传章节练习', () => {
  let meta: Parameters<typeof uploadMaterials>[0]

  beforeAll(async () => {
    const school = await prisma.school.create({ data: { name: `练习中学${Date.now()}` } })
    const level = await prisma.category.create({ data: { kind: 'LEVEL', name: `练习级别${Date.now()}` } })
    meta = {
      schoolId: school.id, grade: 6, subject: 'MATH', levelId: level.id,
      semesterId: null, examTypeId: null, knowledgePointId: null, price: 5, onShelf: true,
    }
  })

  it('Excel 模版入库为在线练习，存的是解析后的内容', async () => {
    const file = new File([new Uint8Array(await buildWorkbook(SAMPLE_PRACTICE))], '有理数.xlsx')
    await uploadMaterials(meta, [file])
    const row = await prisma.material.findFirstOrThrow({ where: { schoolId: meta.schoolId }, include: materialInclude })
    expect(toMaterialView(row)).toMatchObject({ title: '有理数', isPractice: true, formatLabel: '在线练习' })
    const content = JSON.parse((await loadFile(row.fileKey)).toString('utf8')) as PracticeContent
    expect(content.sections[0].questions).toHaveLength(4)
  })

  it('不接受绕过校验直接上传内容文件', async () => {
    const file = new File(['{}'], '伪造.practice')
    await expect(uploadMaterials(meta, [file])).rejects.toThrow('Excel 模版')
  })

  it('一批里有一个模版填错，整批都不入库', async () => {
    const before = await prisma.material.count({ where: { schoolId: meta.schoolId } })
    const files = [new File(['%PDF'], '卷子.pdf'), new File(['bad'], '坏模版.xlsx')]
    await expect(uploadMaterials(meta, files)).rejects.toThrow('坏模版.xlsx')
    expect(await prisma.material.count({ where: { schoolId: meta.schoolId } })).toBe(before)
  })
})
