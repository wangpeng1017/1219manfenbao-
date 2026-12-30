/**
 * 微信接口唯一入口。WX_MOCK=1（仅非生产）时不发真实请求。
 * 虚拟支付用「道具直购」：每个买钻套餐对应 MP 后台一个道具，钻石账户在本系统。
 */
import { createHash, createHmac } from 'node:crypto'
import { isWxMock, requireEnv } from './env'
import { ApiError } from './errors'

const HOST = 'https://api.weixin.qq.com'
const PAID_STATUSES = [2, 3, 4] // 已支付待发货 / 发货中 / 已发货
const REFUNDED_STATUSES = [5, 8]

export const hmacHex = (key: string, message: string) =>
  createHmac('sha256', key).update(message).digest('hex')

const payEnv = () => Number(process.env.WX_PAY_ENV ?? '1')

async function callJson<T>(url: string, body?: string): Promise<T & { errcode?: number; errmsg?: string }> {
  const res = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    body,
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`微信接口 HTTP ${res.status}`)
  return res.json()
}

function assertWxOk(result: { errcode?: number; errmsg?: string }, action: string) {
  if (result.errcode) {
    console.error(`微信接口失败：${action}`, result.errcode, result.errmsg)
    throw new ApiError(`${action}失败，请稍后重试`, 502)
  }
}

let cachedToken = { value: '', expiresAt: 0 }

async function accessToken(): Promise<string> {
  if (cachedToken.expiresAt > Date.now()) return cachedToken.value
  const result = await callJson<{ access_token: string; expires_in: number }>(
    `${HOST}/cgi-bin/stable_token`,
    JSON.stringify({
      grant_type: 'client_credential',
      appid: requireEnv('WX_APPID'),
      secret: requireEnv('WX_SECRET'),
    }),
  )
  assertWxOk(result, '获取微信凭证')
  cachedToken = { value: result.access_token, expiresAt: Date.now() + (result.expires_in - 300) * 1000 }
  return cachedToken.value
}

export async function code2session(code: string) {
  if (isWxMock()) return { openid: `mock_${code}`, sessionKey: 'mock-session-key' }
  const query = new URLSearchParams({
    appid: requireEnv('WX_APPID'),
    secret: requireEnv('WX_SECRET'),
    js_code: code,
    grant_type: 'authorization_code',
  })
  const result = await callJson<{ openid: string; session_key: string }>(`${HOST}/sns/jscode2session?${query}`)
  assertWxOk(result, '微信登录')
  return { openid: result.openid, sessionKey: result.session_key }
}

/** mock 模式下 code 本身就是手机号 */
export async function getPhoneNumber(code: string): Promise<string> {
  if (isWxMock()) return code
  const result = await callJson<{ phone_info: { purePhoneNumber: string } }>(
    `${HOST}/wxa/business/getuserphonenumber?access_token=${await accessToken()}`,
    JSON.stringify({ code }),
  )
  assertWxOk(result, '获取手机号')
  return result.phone_info.purePhoneNumber
}

interface PayOrder {
  outTradeNo: string
  productId: string
  priceFen: number
}

/** wx.requestVirtualPayment 的参数 */
export function buildPayParams(order: PayOrder, sessionKey: string) {
  if (isWxMock()) return { mock: true as const }
  const signData = JSON.stringify({
    offerId: requireEnv('WX_OFFER_ID'),
    buyQuantity: 1,
    env: payEnv(),
    currencyType: 'CNY',
    productId: order.productId,
    goodsPrice: order.priceFen,
    outTradeNo: order.outTradeNo,
    attach: order.outTradeNo,
  })
  return {
    mode: 'short_series_goods',
    signData,
    paySig: hmacHex(requireEnv('WX_APPKEY'), `requestVirtualPayment&${signData}`),
    signature: hmacHex(sessionKey, signData),
  }
}

async function xpay<T>(uri: string, payload: Record<string, unknown>) {
  const body = JSON.stringify(payload)
  const paySig = hmacHex(requireEnv('WX_APPKEY'), `${uri}&${body}`)
  const url = `${HOST}${uri}?access_token=${await accessToken()}&pay_sig=${paySig}`
  return callJson<T>(url, body)
}

export type PayState = 'paid' | 'refunded' | 'unpaid'

/** 向微信查单；到账只认查单结果，不信任推送内容 */
export async function queryPayState(openid: string, outTradeNo: string): Promise<PayState> {
  if (isWxMock()) return 'paid'
  const result = await xpay<{ order?: { status: number } }>('/xpay/query_order', {
    openid,
    env: payEnv(),
    order_id: outTradeNo,
  })
  assertWxOk(result, '查询订单')
  const status = result.order?.status ?? 0
  if (PAID_STATUSES.includes(status)) return 'paid'
  return REFUNDED_STATUSES.includes(status) ? 'refunded' : 'unpaid'
}

/** 轮询到账时告知微信已发货 */
export async function notifyProvideGoods(outTradeNo: string): Promise<void> {
  if (isWxMock()) return
  const result = await xpay('/xpay/notify_provide_goods', { order_id: outTradeNo, env: payEnv() })
  assertWxOk(result, '发货确认')
}

export function verifyPushSignature(params: URLSearchParams): boolean {
  const parts = [requireEnv('WX_PUSH_TOKEN'), params.get('timestamp') ?? '', params.get('nonce') ?? '']
  return createHash('sha1').update(parts.sort().join('')).digest('hex') === params.get('signature')
}
