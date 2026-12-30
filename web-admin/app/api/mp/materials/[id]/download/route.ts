import { requireUser } from '@/lib/auth'
import { requireEnv } from '@/lib/env'
import { handle } from '@/lib/http'
import { openRedeemed } from '@/lib/redeem'
import { signToken } from '@/lib/token'

/** 仅已兑换的资料可取下载地址（下架后已兑换者仍可下载） */
export const GET = handle(async (req, { id }) => {
  const user = await requireUser(req)
  const { title, fileExt, fileName } = await openRedeemed(user.id, id)
  return {
    url: `${requireEnv('PUBLIC_BASE_URL')}/api/mp/files/${signToken('file', { mid: id }, 600)}`,
    title,
    fileExt,
    fileName,
  }
})
