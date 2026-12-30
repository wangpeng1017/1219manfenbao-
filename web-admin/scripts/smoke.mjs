/** 本地冒烟：临时 Postgres + next dev（微信 mock），走一遍后台与小程序主链路 */
import assert from 'node:assert/strict'
import { execSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { rm } from 'node:fs/promises'
import EmbeddedPostgres from 'embedded-postgres'
import { miniappFlow } from './smoke-miniapp.mjs'
import { stopPg } from './stop-pg.mjs'

const PG_PORT = 54330
const PORT = 3199
const BASE = `http://localhost:${PORT}`
const env = {
  ...process.env,
  DATABASE_URL: `postgresql://postgres:postgres@localhost:${PG_PORT}/smoke`,
  JWT_SECRET: 'smoke-secret-only-0123456789abcdef',
  WX_MOCK: '1',
  PURCHASE_ENABLED: '1',
  PRACTICE_ENABLED: '1',
  WX_PUSH_TOKEN: 'smoke-token',
  PUBLIC_BASE_URL: BASE,
  STORAGE_DIR: './storage/smoke',
  SEED_ADMIN_PASSWORD: 'smoke-password-123',
  NEXT_TELEMETRY_DISABLED: '1',
}

async function call(method, url, { token, body, expect = 200 } = {}) {
  const isForm = body instanceof FormData
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body && !isForm ? { 'content-type': 'application/json' } : {}),
    },
    body: !body || isForm ? body : JSON.stringify(body),
  })
  const text = await res.text()
  assert.equal(res.status, expect, `${method} ${url} → ${res.status} ${text.slice(0, 300)}`)
  return res.headers.get('content-type')?.includes('json') ? JSON.parse(text).data : text
}

async function flow() {
  const admin = (await call('POST', '/api/admin/login', { body: { username: 'admin', password: env.SEED_ADMIN_PASSWORD } })).token
  const a = { token: admin }

  const school = await call('POST', '/api/admin/dict/schools', { ...a, body: { name: '冒烟中学', enabled: true } })
  const categories = await call('GET', '/api/admin/dict/categories', a)
  const level = categories.find((c) => c.kind === 'LEVEL' && c.name === '基础')
  const pack = await call('POST', '/api/admin/dict/packages', {
    ...a, body: { name: '小包', priceFen: 600, diamonds: 60, productId: 'd60', enabled: true, sort: 0 },
  })

  const form = new FormData()
  Object.entries({ schoolId: school.id, grade: '8', subject: 'MATH', levelId: level.id, price: '30', onShelf: 'true' })
    .forEach(([k, v]) => form.set(k, v))
  form.append('files', new Blob(['%PDF-smoke']), '期中卷.pdf')
  form.append('files', new Blob(['ID3']), '听力.mp3')
  assert.equal((await call('POST', '/api/admin/materials', { ...a, body: form })).count, 2)

  const bad = new FormData()
  bad.set('schoolId', school.id)
  bad.set('grade', '8')
  bad.set('subject', 'MATH')
  bad.set('levelId', level.id)
  bad.set('price', '1')
  bad.set('onShelf', 'true')
  bad.append('files', new Blob(['x']), '病毒.exe')
  await call('POST', '/api/admin/materials', { ...a, body: bad, expect: 400 })

  const register = async (code, phone, inviterId) => {
    const login = await call('POST', '/api/mp/auth/login', { body: { code } })
    assert.equal(login.registered, false)
    return call('POST', '/api/mp/auth/register', {
      body: { regToken: login.regToken, phoneCode: phone, schoolId: school.id, grade: 8, agreed: true, inviterId },
    })
  }

  const guestList = await call('GET', `/api/mp/materials?schoolId=${school.id}`)
  assert.equal(guestList.length, 2)
  assert.ok(!('fileKey' in guestList[0]), '不应下发 fileKey')

  const first = await register('u1', '13800000001')
  const u = { token: first.token }
  assert.equal(first.user.balance, 20)
  assert.equal(first.user.phone, '138****0001')

  const list = await call('GET', '/api/mp/materials?stage=JUNIOR&subject=MATH', u)
  const paper = list.find((m) => m.fileExt === 'pdf')
  await call('POST', '/api/mp/cart', { ...u, body: { id: paper.id } })
  assert.equal((await call('GET', '/api/mp/cart', u)).length, 1)
  await call('GET', `/api/mp/materials/${paper.id}/download`, { ...u, expect: 403 })
  await call('POST', '/api/mp/redeem', { ...u, body: { ids: [paper.id] }, expect: 402 })

  const order = await call('POST', '/api/mp/orders', { ...u, body: { packageId: pack.id, code: 'u1' } })
  const confirmed = await call('POST', '/api/mp/orders/confirm', { ...u, body: { outTradeNo: order.outTradeNo } })
  assert.deepEqual(confirmed, { paid: true, balance: 80 })

  const second = await register('u2', '13800000002', first.user.id)
  const redeemed = await call('POST', '/api/mp/redeem', { ...u, body: { ids: [paper.id] } })
  assert.equal(redeemed.balance, 50)
  assert.equal((await call('GET', '/api/mp/cart', u)).length, 0)

  const link = await call('GET', `/api/mp/materials/${paper.id}/download`, u)
  const file = await fetch(link.url)
  assert.equal(await file.text(), '%PDF-smoke')
  await call('GET', '/api/mp/files/forged-token', { expect: 401 })

  await call('POST', '/api/mp/redeem', {
    token: second.token, body: { ids: [list.find((m) => m.fileExt === 'pdf').id] }, expect: 402,
  })
  await call('PUT', '/api/admin/materials', { ...a, body: { ids: [paper.id], price: 10 } })
  await call('POST', '/api/mp/redeem', { token: second.token, body: { ids: [paper.id] } })
  const account = await call('GET', '/api/mp/diamonds', u)
  assert.equal(account.balance, 70, '邀请奖励应到账')
  assert.equal(account.packages.length, 1)
  assert.equal((await call('GET', '/api/mp/downloads', u)).length, 1)
  await call('PUT', '/api/mp/me', { ...u, body: { schoolId: school.id, grade: 9 } })
  await call('POST', '/api/mp/leads', { body: { schoolName: '别的中学', phone: '13900000000' } })
  await call('GET', '/api/mp/me', { expect: 401 })

  for (const type of ['orders', 'txns', 'invites', 'users', 'downloads', 'leads']) {
    assert.ok((await call('GET', `/api/admin/records/${type}`, a)).total >= 1, type)
  }
  assert.equal((await call('GET', '/api/admin/stats', a))[0].downloads, 1)
  assert.equal((await call('GET', '/api/admin/dict/schools', a))[0].materialCount, 2)
  await call('PUT', '/api/admin/settings', { ...a, body: { inviteCap: 3 } })
  await call('DELETE', `/api/admin/materials/${paper.id}`, { ...a, expect: 400 })
  await call('DELETE', `/api/admin/dict/categories/${level.id}`, { ...a, expect: 409 })
  assert.ok((await call('GET', '/api/admin/users/export', a)).includes('13800000001'))

  await call('POST', '/api/admin/dict/admins', {
    ...a, body: { username: 'editor', password: 'editor-password', role: 'OPERATOR', enabled: true },
  })
  const editor = (await call('POST', '/api/admin/login', { body: { username: 'editor', password: 'editor-password' } })).token
  await call('GET', '/api/admin/users/export', { token: editor, expect: 403 })
  await call('GET', '/api/admin/records/users', { token: editor, expect: 403 })
  await call('GET', '/api/admin/stats', { token: first.token, expect: 401 })

  // 章节练习：下载模版 → 原样上传 → 兑换 → 取内容
  const template = await fetch(`${BASE}/api/admin/materials/template`, { headers: { authorization: `Bearer ${admin}` } })
  assert.equal(template.status, 200)
  const upload = new FormData()
  Object.entries({ schoolId: school.id, grade: '9', subject: 'MATH', levelId: level.id, price: '0', onShelf: 'true' })
    .forEach(([k, v]) => upload.set(k, v))
  upload.append('files', new Blob([await template.arrayBuffer()]), '有理数.xlsx')
  assert.equal((await call('POST', '/api/admin/materials', { ...a, body: upload })).count, 1)
  const practice = (await call('GET', '/api/mp/materials?stage=JUNIOR&subject=MATH', u)).find((m) => m.isPractice)
  assert.equal(practice.formatLabel, '在线练习')
  await call('GET', `/api/mp/materials/${practice.id}/practice`, { ...u, expect: 403 })
  await call('POST', '/api/mp/redeem', { ...u, body: { ids: [practice.id] } })
  const opened = await call('GET', `/api/mp/materials/${practice.id}/practice`, u)
  assert.equal(opened.content.sections.length, 7)
  await call('GET', `/api/mp/materials/${paper.id}/practice`, { ...u, expect: 400 })

  const sign = createHash('sha1').update(['smoke-token', '1', '2'].sort().join('')).digest('hex')
  assert.equal(await call('GET', `/api/wx/push?signature=${sign}&timestamp=1&nonce=2&echostr=ok`), 'ok')
  await call('POST', '/api/wx/push?signature=bad&timestamp=1&nonce=2', { body: {}, expect: 403 })

  for (const page of ['/login', '/admin', '/admin/materials', '/admin/schools', '/admin/categories',
    '/admin/packages', '/admin/admins', '/admin/settings', '/admin/records/orders']) {
    await call('GET', page)
  }
}

const DIR = './.pgdata-smoke'
await rm(DIR, { recursive: true, force: true })
await rm('./storage/smoke', { recursive: true, force: true })
const pg = new EmbeddedPostgres({
  databaseDir: DIR, port: PG_PORT, user: 'postgres', password: 'postgres', persistent: false,
  initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {},
})
let server
let log = ''
try {
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('smoke')
  execSync('npx prisma db push --skip-generate', { env, stdio: 'pipe' })
  execSync('node scripts/seed.mjs', { env, stdio: 'pipe' })
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-p', String(PORT)], { env })
  server.stdout.on('data', (d) => (log += d))
  server.stderr.on('data', (d) => (log += d))
  for (let i = 0; ; i += 1) {
    if (i > 120) throw new Error('服务启动超时')
    if (await fetch(`${BASE}/api/mp/meta`).then((r) => r.ok, () => false)) break
    await new Promise((r) => setTimeout(r, 1000))
  }
  await flow()
  await miniappFlow(BASE)
  process.stdout.write('冒烟通过\n')
  // --serve：保留服务供浏览器手工查看，Ctrl+C 或结束任务后清理
  if (process.argv.includes('--serve')) {
    process.stdout.write(`SERVING ${BASE} admin / ${env.SEED_ADMIN_PASSWORD}\n`)
    await new Promise((resolve) => setTimeout(resolve, 600_000))
  }
} catch (error) {
  console.error(error.message)
  console.error(log.slice(-3000))
  process.exitCode = 1
} finally {
  // 只结束本脚本启动的服务（Windows 下连子进程一起）
  if (server?.pid) {
    if (process.platform === 'win32') {
      try { execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' }) } catch { /* 已退出 */ }
    } else server.kill()
  }
  await stopPg(pg, DIR)
  await rm(DIR, { recursive: true, force: true })
  await rm('./storage/smoke', { recursive: true, force: true })
}
