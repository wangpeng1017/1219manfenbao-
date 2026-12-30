'use client'

export interface Session {
  token: string
  username: string
  permissions: string[]
}

const KEY = 'mfb_admin'

export const session = {
  get(): Session | null {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  },
  set: (value: Session) => window.localStorage.setItem(KEY, JSON.stringify(value)),
  clear: () => window.localStorage.removeItem(KEY),
}

async function send(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  const current = session.get()
  if (current) headers.set('authorization', `Bearer ${current.token}`)
  if (typeof init.body === 'string') headers.set('content-type', 'application/json')
  const res = await fetch(url, { ...init, headers })
  if (res.status === 401 && !url.endsWith('/login')) {
    session.clear()
    window.location.href = '/login'
  }
  return res
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await send(url, init)
  const body = await res.json().catch(() => null)
  if (!body?.success) throw new Error(body?.error ?? '请求失败，请稍后重试')
  return body.data as T
}

export async function download(url: string, filename: string) {
  const res = await send(url)
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? '导出失败')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await res.blob())
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}
