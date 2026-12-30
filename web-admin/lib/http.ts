import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { ApiError } from './errors'

type Context = { params: Promise<Record<string, string>> }
type Handler = (req: Request, params: Record<string, string>) => Promise<unknown>

const fail = (error: string, status: number, data?: unknown) =>
  Response.json({ success: false, error, data }, { status })

/** 所有 API 路由的唯一出入口：统一响应格式与错误翻译 */
export function handle(handler: Handler) {
  return async (req: Request, context: Context): Promise<Response> => {
    try {
      const result = await handler(req, (await context?.params) ?? {})
      if (result instanceof Response) return result
      return Response.json({ success: true, data: result ?? null })
    } catch (error) {
      if (error instanceof ApiError) return fail(error.message, error.status, error.data)
      if (error instanceof ZodError) return fail('提交的内容格式不正确', 400, error.flatten())
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') return fail('记录已存在，请勿重复提交', 409)
        if (error.code === 'P2003') return fail('该记录仍被其他数据引用，不能删除', 409)
        if (error.code === 'P2025') return fail('记录不存在', 404)
      }
      // Postgres 18+ 的 RESTRICT 外键报 23001，Prisma 未归类到 P2003
      if (error instanceof Prisma.PrismaClientUnknownRequestError && error.message.includes('code: "23001"')) {
        return fail('该记录仍被其他数据引用，不能删除', 409)
      }
      console.error(`[${req.method} ${req.url}]`, error)
      return fail('服务器开小差了，请稍后重试', 500)
    }
  }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    throw new ApiError('请求内容不是合法的 JSON')
  }
}
