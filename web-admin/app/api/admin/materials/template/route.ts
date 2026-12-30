import { requireAdmin } from '@/lib/auth'
import { handle } from '@/lib/http'
import { buildWorkbook } from '@/lib/practice'
import { SAMPLE_PRACTICE } from '@/lib/practice-sample'

/** 章节练习的 Excel 模版（带示例内容） */
export const GET = handle(async (req) => {
  await requireAdmin(req, 'content')
  const bytes = await buildWorkbook(SAMPLE_PRACTICE)
  return new Response(new Uint8Array(bytes), {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent('章节练习模版.xlsx')}`,
    },
  })
})
