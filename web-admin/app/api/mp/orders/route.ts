import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { isWxMock } from '@/lib/env'
import { ApiError } from '@/lib/errors'
import { handle, readJson } from '@/lib/http'
import { createOrder } from '@/lib/orders'
import { buildPayParams, code2session } from '@/lib/wechat'

const body = z.object({ packageId: z.string().min(1), code: z.string().min(1).max(128) })

/** 下单：用本次 wx.login 的 code 取 session_key 签名，session_key 不落库、不下发 */
export const POST = handle(async (req) => {
  const user = await requireUser(req)
  const { packageId, code } = body.parse(await readJson(req))
  const session = await code2session(code)
  // mock 模式下 openid 由 code 拼出，每次不同，跳过比对
  if (!isWxMock() && session.openid !== user.openid) {
    throw new ApiError('微信账号与当前登录不一致，请重新登录', 401)
  }
  const order = await createOrder(user.id, packageId)
  return { outTradeNo: order.outTradeNo, payParams: buildPayParams(order, session.sessionKey) }
})
