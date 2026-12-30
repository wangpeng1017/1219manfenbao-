import { prisma } from '@/lib/db'
import { handle } from '@/lib/http'
import { FILE_TYPES, loadFile } from '@/lib/storage'
import { verifyToken } from '@/lib/token'

/** 凭 10 分钟有效的签名地址取文件（wx.downloadFile 不带登录头） */
export const GET = handle(async (_req, { token }) => {
  const { mid } = verifyToken('file', token)
  const material = await prisma.material.findUniqueOrThrow({ where: { id: mid } })
  const bytes = await loadFile(material.fileKey)
  return new Response(new Uint8Array(bytes), {
    headers: {
      'content-type': FILE_TYPES[material.fileExt] ?? 'application/octet-stream',
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(material.fileName)}`,
      'cache-control': 'private, no-store',
    },
  })
})
