/** 资料文件存取唯一入口（一期存本机磁盘；换 OSS 只改这里） */
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { PRACTICE_EXT } from './catalog'
import { ApiError } from './errors'

export const FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  [PRACTICE_EXT]: 'application/json', // 只由 Excel 模版解析生成
}

export const MAX_FILE_BYTES = 50 * 1024 * 1024

const root = () => path.resolve(process.env.STORAGE_DIR || './storage')

function fileExt(name: string): string {
  const ext = path.extname(name).slice(1).toLowerCase()
  if (!FILE_TYPES[ext]) throw new ApiError(`不支持的文件类型：${name}（仅支持 Word、PDF、音频）`)
  return ext
}

export function checkSize(file: File): void {
  if (file.size === 0) throw new ApiError(`文件是空的：${file.name}`)
  if (file.size > MAX_FILE_BYTES) throw new ApiError(`文件超过 50MB：${file.name}`)
}

/** 管理员直接上传的文件校验 */
export function checkUpload(file: File): void {
  if (fileExt(file.name) === PRACTICE_EXT) throw new ApiError('章节练习请上传 Excel 模版')
  checkSize(file)
}

export async function saveFile(file: File) {
  const ext = fileExt(file.name)
  checkSize(file)
  const fileKey = `${randomUUID()}.${ext}`
  await mkdir(root(), { recursive: true })
  await writeFile(path.join(root(), fileKey), Buffer.from(await file.arrayBuffer()))
  return { fileKey, fileName: file.name, fileExt: ext, fileSize: file.size }
}

export const loadFile = (fileKey: string) => readFile(path.join(root(), path.basename(fileKey)))

export async function removeFile(fileKey: string): Promise<void> {
  try {
    await unlink(path.join(root(), path.basename(fileKey)))
  } catch (error) {
    console.error('删除资料文件失败', fileKey, error)
  }
}
