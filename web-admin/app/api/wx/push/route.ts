/**
 * 微信消息推送（虚拟支付发货 / 退款）。
 * 推送内容只当作「去查单」的通知，到账与退款以 query_order 结果为准。
 */
import { prisma } from '@/lib/db'
import { refundOrder, settlePaidOrder } from '@/lib/orders'
import { queryPayState, verifyPushSignature } from '@/lib/wechat'

const reply = (ErrCode: number, ErrMsg: string) => Response.json({ ErrCode, ErrMsg })
const forbidden = () => new Response('forbidden', { status: 403 })

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  return verifyPushSignature(params) ? new Response(params.get('echostr') ?? '') : forbidden()
}

export async function POST(req: Request) {
  if (!verifyPushSignature(new URL(req.url).searchParams)) return forbidden()
  try {
    const message = (await req.json()) as { Event?: string; OutTradeNo?: string; MchOrderId?: string }
    const isDeliver = message.Event === 'xpay_goods_deliver_notify'
    const isRefund = message.Event === 'xpay_refund_notify'
    if (!isDeliver && !isRefund) return reply(0, 'success')

    const outTradeNo = message.OutTradeNo ?? message.MchOrderId
    const order = outTradeNo
      ? await prisma.order.findUnique({ where: { outTradeNo }, include: { user: true } })
      : null
    if (!order) return reply(0, 'success')

    const state = await queryPayState(order.user.openid, order.outTradeNo)
    if (isDeliver && state === 'paid') await settlePaidOrder(order.outTradeNo)
    else if (isRefund && state === 'refunded') await refundOrder(order.outTradeNo)
    else return reply(1, '订单状态未确认') // 让微信稍后重推
    return reply(0, 'success')
  } catch (error) {
    console.error('处理微信推送失败', error)
    return reply(1, '处理失败')
  }
}
