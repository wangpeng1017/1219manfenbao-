import jwt from 'jsonwebtoken'
import { requireEnv } from './env'
import { ApiError } from './errors'

export type TokenType = 'user' | 'admin' | 'register' | 'file'

export function signToken(typ: TokenType, payload: Record<string, string>, expiresInSeconds: number) {
  return jwt.sign({ ...payload, typ }, requireEnv('JWT_SECRET'), { expiresIn: expiresInSeconds })
}

export function verifyToken(typ: TokenType, token: string): Record<string, string> {
  try {
    const payload = jwt.verify(token, requireEnv('JWT_SECRET'), { algorithms: ['HS256'] })
    if (typeof payload === 'string' || payload.typ !== typ) throw new Error('类型不符')
    return payload as Record<string, string>
  } catch {
    throw new ApiError('登录已失效，请重新进入', 401)
  }
}
