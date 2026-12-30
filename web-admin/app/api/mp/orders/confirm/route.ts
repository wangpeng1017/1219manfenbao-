import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getBalance } from '@/lib/diamond'
import { ApiError } from '@/lib/errors'
import { handle, readJson } from '@/lib/http'
import { confirmOrder } from '@/lib/orders'

const body = z.object({ outTradeNo: z.string().min(8).max(32) })

/** 客户端支付后查单到账（推送丢失时的兜底） */
export const POST = handle(async (req) => {
  const user = await requireUser(req)
  const { outTradeNo } = body.parse(await readJson(req))
  const order = await prisma.order.findFirst({ where: { outTradeNo, userId: user.id } })
  if (!order) throw new ApiError('订单不存在', 404)
  const paid = await confirmOrder(user.openid, order)
  return { paid, balance: await getBalance(prisma, user.id) }
})
