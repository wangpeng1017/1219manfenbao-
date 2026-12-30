import { z } from 'zod'
import { PRACTICE_EXT, SUBJECT_VALUES } from './catalog'
import { prisma } from './db'
import { ApiError } from './errors'
import { parseWorkbook } from './practice'
import { checkSize, checkUpload, removeFile, saveFile } from './storage'

const optionalId = z.string().nullish().transform((v) => v || null)

export const materialMeta = z.object({
  schoolId: z.string().min(1),
  grade: z.coerce.number().int().min(1).max(12),
  subject: z.enum(SUBJECT_VALUES),
  levelId: z.string().min(1),
  semesterId: optionalId,
  examTypeId: optionalId,
  knowledgePointId: optionalId,
  price: z.coerce.number().int().min(0).max(100_000),
  onShelf: z.boolean(),
})

/** 上传文件归一化：Excel 模版解析成章节练习，其余按资料文件校验 */
async function prepare(file: File): Promise<{ file: File; title: string }> {
  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    checkUpload(file)
    return { file, title: file.name.replace(/\.[^.]+$/, '') }
  }
  checkSize(file)
  const content = await parseWorkbook(await file.arrayBuffer()).catch((error) => {
    throw error instanceof ApiError ? new ApiError(`${file.name} — ${error.message}`) : error
  })
  const json = new File([JSON.stringify(content)], `${content.title}.${PRACTICE_EXT}`)
  return { file: json, title: content.title }
}

/** 批量上传：先整批校验，再落盘入库，避免传一半 */
export async function uploadMaterials(meta: z.infer<typeof materialMeta>, files: File[]) {
  if (files.length === 0) throw new ApiError('请选择要上传的文件')
  const prepared = await Promise.all(files.map(prepare))
  const saved = await Promise.all(prepared.map(async (p) => ({ ...(await saveFile(p.file)), title: p.title })))
  try {
    await prisma.material.createMany({
      data: saved.map((f) => ({ ...meta, ...f })),
    })
  } catch (error) {
    await Promise.all(saved.map((f) => removeFile(f.fileKey)))
    throw error
  }
  return { count: saved.length }
}

export async function deleteMaterial(id: string) {
  const used = await prisma.redemption.count({ where: { materialId: id } })
  if (used > 0) throw new ApiError('已有用户兑换过，不能删除，请改为下架')
  const material = await prisma.material.delete({ where: { id } })
  await removeFile(material.fileKey)
}
