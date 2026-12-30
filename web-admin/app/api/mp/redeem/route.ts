import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { handle, readJson } from '@/lib/http'
import { redeem } from '@/lib/redeem'

// 上限与资料列表接口一次返回的 300 条一致，保证「全科下载」可用
const body = z.object({ ids: z.array(z.string().min(1)).min(1).max(300) })

export const POST = handle(async (req) => {
  const user = await requireUser(req)
  return redeem(user.id, body.parse(await readJson(req)).ids)
})
