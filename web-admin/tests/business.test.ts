import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/lib/db'
import { PRACTICE_EXT } from '@/lib/catalog'
import { getBalance, getExpiringSoon } from '@/lib/diamond'
import { visibleMaterialWhere } from '@/lib/materials'
import { createOrder, listPackages, reconcilePending, refundOrder, settlePaidOrder } from '@/lib/orders'
import { redeem } from '@/lib/redeem'
import { registerUser } from '@/lib/register'
import { setInviteCap } from '@/lib/settings'

const DAY = 86_400_000
const later = (days: number) => new Date(Date.now() + days * DAY)

let schoolId: string
let otherSchoolId: string
let levelId: string
let seq = 0

const newUser = (inviterId?: string, school = schoolId) => {
  seq += 1
  return registerUser({
    openid: `o${seq}`,
    phone: `138${String(seq).padStart(8, '0')}`,
    schoolId: school,
    grade: 8,
    inviterId,
  })
}

const newMaterial = (price: number, extra: { schoolId?: string; onShelf?: boolean } = {}) =>
  prisma.material.create({
    data: {
      title: `资料${++seq}`,
      schoolId: extra.schoolId ?? schoolId,
      onShelf: extra.onShelf ?? true,
      grade: 8,
      subject: 'MATH',
      levelId,
      fileKey: `${seq}.pdf`,
      fileName: `${seq}.pdf`,
      fileExt: 'pdf',
      fileSize: 1,
      price,
    },
  })

const buy = async (userId: string, diamonds: number) => {
  const pack = await prisma.package.create({
    data: { name: 'p', priceFen: 100, diamonds, productId: `prod${++seq}` },
  })
  const order = await createOrder(userId, pack.id)
  await settlePaidOrder(order.outTradeNo)
  return order
}

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE users, schools, categories, materials, packages, orders, invites, settings, redemptions, download_logs, cart_items, diamond_batches, diamond_txns CASCADE',
  )
  schoolId = (await prisma.school.create({ data: { name: '一中' } })).id
  otherSchoolId = (await prisma.school.create({ data: { name: '二中' } })).id
  levelId = (await prisma.category.create({ data: { kind: 'LEVEL', name: '基础' } })).id
})

describe('钻石账户', () => {
  it('注册送 20 钻，30 天后过期并记流水', async () => {
    const user = await newUser()
    expect(await getBalance(prisma, user.id)).toBe(20)
    expect(await getBalance(prisma, user.id, later(31))).toBe(0)

    const material = await newMaterial(1)
    await expect(redeem(user.id, [material.id], later(31))).rejects.toMatchObject({ status: 402 })
  })

  it('7 天内到期的赠送钻会提醒', async () => {
    const user = await newUser()
    expect(await getExpiringSoon(prisma, user.id)).toBeNull()
    expect(await getExpiringSoon(prisma, user.id, later(25))).toMatchObject({ amount: 20 })
  })

  it('先扣赠送钻，购买钻永久保留', async () => {
    const user = await newUser()
    await buy(user.id, 100)
    await redeem(user.id, [(await newMaterial(25)).id])
    expect(await getBalance(prisma, user.id)).toBe(95)
    expect(await getBalance(prisma, user.id, later(400))).toBe(95)
  })

  it('同一订单重复到账只发一次；退款扣回未用部分', async () => {
    const user = await newUser()
    const order = await buy(user.id, 50)
    await Promise.all([settlePaidOrder(order.outTradeNo), settlePaidOrder(order.outTradeNo)])
    expect(await getBalance(prisma, user.id)).toBe(70)

    await refundOrder(order.outTradeNo)
    expect(await getBalance(prisma, user.id)).toBe(20)
  })
})

describe('买钻开关', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('默认关闭：不下发套餐、拒绝下单；关闭前已付款的订单仍能到账', async () => {
    const user = await newUser()
    const pack = await prisma.package.create({ data: { name: 'p', priceFen: 100, diamonds: 60, productId: 'off' } })
    const paid = await createOrder(user.id, pack.id)
    expect(await listPackages()).toHaveLength(1)

    vi.stubEnv('PURCHASE_ENABLED', undefined)
    expect(await listPackages()).toEqual([])
    await expect(createOrder(user.id, pack.id)).rejects.toMatchObject({ status: 403 })
    expect(await prisma.order.count()).toBe(1)
    await settlePaidOrder(paid.outTradeNo)
    expect(await getBalance(prisma, user.id)).toBe(80)
  })
})

describe('在线练习开关', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('默认关闭：本校可见列表不包含练习资料，且不能兑换', async () => {
    const user = await newUser()
    const paper = await newMaterial(5)
    const practice = await prisma.material.create({
      data: {
        title: '有理数',
        schoolId,
        onShelf: true,
        grade: 8,
        subject: 'MATH',
        levelId,
        fileKey: 'p.practice',
        fileName: '有理数.practice',
        fileExt: PRACTICE_EXT,
        fileSize: 10,
        price: 5,
      },
    })
    expect(await prisma.material.findMany({ where: visibleMaterialWhere(schoolId) })).toHaveLength(2)

    vi.stubEnv('PRACTICE_ENABLED', undefined)
    const visible = await prisma.material.findMany({ where: visibleMaterialWhere(schoolId) })
    expect(visible.map((m) => m.id)).toEqual([paper.id])
    await expect(redeem(user.id, [practice.id])).rejects.toMatchObject({ status: 409 })
  })
})

describe('补单', () => {
  it('已支付但没收到推送的订单，查钻石账户时到账一次', async () => {
    const user = await newUser()
    const pack = await prisma.package.create({
      data: { name: 'p', priceFen: 100, diamonds: 50, productId: 'lost' },
    })
    await createOrder(user.id, pack.id)
    await reconcilePending(user)
    await reconcilePending(user)
    expect(await getBalance(prisma, user.id)).toBe(70)
  })
})

describe('兑换', () => {
  it('已兑换的资料不重复扣钻', async () => {
    const user = await newUser()
    const material = await newMaterial(5)
    await redeem(user.id, [material.id])
    const again = await redeem(user.id, [material.id, material.id])
    expect(again).toMatchObject({ charged: 0, count: 0, balance: 15 })
  })

  it('批量兑换余额不足时整单不扣，并返回缺口', async () => {
    const user = await newUser()
    const ids = [(await newMaterial(15)).id, (await newMaterial(15)).id]
    await expect(redeem(user.id, ids)).rejects.toMatchObject({ status: 402, data: { shortfall: 10 } })
    expect(await getBalance(prisma, user.id)).toBe(20)
    expect(await prisma.redemption.count()).toBe(0)
  })

  it('不能兑换外校或下架资料', async () => {
    const user = await newUser()
    const foreign = await newMaterial(1, { schoolId: otherSchoolId })
    const off = await newMaterial(1, { onShelf: false })
    await expect(redeem(user.id, [foreign.id])).rejects.toMatchObject({ status: 409 })
    await expect(redeem(user.id, [off.id])).rejects.toMatchObject({ status: 409 })
  })

  it('并发兑换不会超扣', async () => {
    const user = await newUser()
    const materials = await Promise.all(Array.from({ length: 6 }, () => newMaterial(8)))
    const results = await Promise.allSettled(materials.map((m) => redeem(user.id, [m.id])))
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2)
    expect(await getBalance(prisma, user.id)).toBe(4)
  })
})

describe('邀请', () => {
  it('被邀请人首次下载后邀请人得 20 钻，且只发一次', async () => {
    const inviter = await newUser()
    const invitee = await newUser(inviter.id)
    expect(await getBalance(prisma, inviter.id)).toBe(20)

    await redeem(invitee.id, [(await newMaterial(1)).id])
    await redeem(invitee.id, [(await newMaterial(1)).id])
    expect(await getBalance(prisma, inviter.id)).toBe(40)
  })

  it('手机号已注册时改绑微信，不重复送钻也不算邀请', async () => {
    const inviter = await newUser()
    const first = await newUser()
    const again = await registerUser({
      openid: 'new-wechat', phone: first.phone, schoolId, grade: 8, inviterId: inviter.id,
    })
    expect(again.id).toBe(first.id)
    expect(await getBalance(prisma, first.id)).toBe(20)
    expect(await prisma.invite.count()).toBe(0)
  })

  it('开启上限后超出部分不发', async () => {
    await setInviteCap(prisma, 1)
    const inviter = await newUser()
    const material = await newMaterial(1)
    for (const invitee of [await newUser(inviter.id), await newUser(inviter.id)]) {
      await redeem(invitee.id, [material.id])
    }
    expect(await getBalance(prisma, inviter.id)).toBe(40)
  })
})
