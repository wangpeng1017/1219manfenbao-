/** 源码守卫：全量遍历目录，新增出口不走唯一入口就红 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '..')

const walk = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`
    if (statSync(path.join(ROOT, rel)).isDirectory()) return walk(rel)
    return /\.tsx?$/.test(name) ? [rel] : []
  })

const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8')
const source = [...walk('app'), ...walk('lib'), ...walk('components')]
const routes = source.filter((f) => f.endsWith('/route.ts'))
const offenders = (files: string[], bad: (code: string) => boolean) => files.filter((f) => bad(read(f)))

describe('守卫', () => {
  it('钻石账户只能由 lib/diamond.ts 改动', () => {
    const write = /diamond(Batch|Txn)\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\b/
    const others = source.filter((f) => f !== 'lib/diamond.ts')
    expect(offenders(others, (code) => write.test(code))).toEqual([])
  })

  it('所有后台接口都校验管理员权限', () => {
    const admin = routes.filter((f) => f.startsWith('app/api/admin/') && f !== 'app/api/admin/login/route.ts')
    expect(admin.length).toBeGreaterThan(5)
    expect(offenders(admin, (code) => !code.includes('await requireAdmin('))).toEqual([])
  })

  it('小程序接口默认要登录，公开接口须登记在此', () => {
    const open = [
      'app/api/mp/auth/login/route.ts',
      'app/api/mp/auth/register/route.ts',
      'app/api/mp/meta/route.ts',
      'app/api/mp/leads/route.ts',
      'app/api/mp/files/[token]/route.ts',
    ]
    const guarded = routes.filter((f) => f.startsWith('app/api/mp/') && !open.includes(f))
    expect(guarded.length).toBeGreaterThan(5)
    expect(offenders(guarded, (code) => !/await (requireUser|optionalUser)\(/.test(code))).toEqual([])
  })

  it('格式名称一律走 formatLabel，页面不直接显示扩展名', () => {
    const mini = path.resolve(ROOT, '../wechat-miniapp/pages')
    const pages = readdirSync(mini).map((name) => `../wechat-miniapp/pages/${name}/${name}.wxml`)
    expect(pages.length).toBeGreaterThan(10)
    expect(offenders(pages, (code) => /\.(fileExt|ext)\s*\}\}/.test(code))).toEqual([])
    const admin = source.filter((f) => f.startsWith('app/admin/'))
    expect(offenders(admin, (code) => /dataIndex: 'fileExt'/.test(code))).toEqual([])
  })

  it('小程序里凡涉及购买、支付的文件都受 purchaseEnabled 控制', () => {
    const mini = path.resolve(ROOT, '../wechat-miniapp')
    const files = readdirSync(mini, { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.(js|wxml|json)$/.test(name))
      .map((name) => `../wechat-miniapp/${name.replaceAll('\\', '/')}`)
    const selling = files.filter((f) => /购买|支付|充值|套餐|requestVirtualPayment|requestPayment/.test(read(f)))
    expect(selling.length).toBeGreaterThan(3)
    expect(offenders(selling, (code) => !code.includes('purchaseEnabled'))).toEqual([])
  })

  it('用户侧下单、列套餐只走 lib/orders.ts', () => {
    const others = source.filter((f) => !f.startsWith('app/api/admin/') && !['lib/orders.ts', 'lib/admin-dict.ts'].includes(f))
    expect(offenders(others, (code) => /package\.find|order\.create\b/.test(code))).toEqual([])
  })

  it('小程序侧查资料列表必须套本校可见条件', () => {
    const userSide = source.filter((f) => f.startsWith('app/api/mp/') || f === 'lib/redeem.ts')
    const listing = userSide.filter((f) => /material\.(findMany|findFirst)\b/.test(read(f)))
    expect(listing.length).toBeGreaterThan(0)
    expect(offenders(listing, (code) => !code.includes('visibleMaterialWhere('))).toEqual([])
  })
})
