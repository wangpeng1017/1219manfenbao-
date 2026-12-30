/** 后台只读记录查询注册表：返回值一律是「中文列名 → 值」，页面通用渲染 */
import type { Permission } from './auth'
import { ORDER_LABELS, TXN_LABELS, gradeLabel } from './catalog'
import { prisma } from './db'
import { ApiError } from './errors'

type Row = Record<string, string | number> & { id: string }

interface RecordType {
  permission: Permission
  fetch: (skip: number, take: number) => Promise<[Row[], number]>
}

export const formatTime = (d: Date | null) =>
  d ? d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }) : ''

const newest = { createdAt: 'desc' } as const

export const RECORDS: Record<string, RecordType> = {
  orders: {
    permission: 'finance',
    fetch: async (skip, take) => {
      const rows = await prisma.order.findMany({ skip, take, orderBy: newest, include: { user: true } })
      return [
        rows.map((r) => ({
          id: r.id,
          订单号: r.outTradeNo,
          手机号: r.user.phone,
          金额元: (r.priceFen / 100).toFixed(2),
          钻数: r.diamonds,
          状态: ORDER_LABELS[r.status],
          下单时间: formatTime(r.createdAt),
          支付时间: formatTime(r.paidAt),
        })),
        await prisma.order.count(),
      ]
    },
  },
  txns: {
    permission: 'finance',
    fetch: async (skip, take) => {
      const rows = await prisma.diamondTxn.findMany({ skip, take, orderBy: newest, include: { user: true } })
      return [
        rows.map((r) => ({
          id: r.id,
          手机号: r.user.phone,
          类型: TXN_LABELS[r.type],
          变动: r.delta,
          余额: r.balanceAfter,
          说明: r.note,
          时间: formatTime(r.createdAt),
        })),
        await prisma.diamondTxn.count(),
      ]
    },
  },
  invites: {
    permission: 'finance',
    fetch: async (skip, take) => {
      const rows = await prisma.invite.findMany({ skip, take, orderBy: newest })
      const users = await prisma.user.findMany({
        where: { id: { in: rows.flatMap((r) => [r.inviterId, r.inviteeId]) } },
        select: { id: true, phone: true },
      })
      const phone = new Map(users.map((u) => [u.id, u.phone]))
      return [
        rows.map((r) => ({
          id: r.id,
          邀请人: phone.get(r.inviterId) ?? '',
          被邀请人: phone.get(r.inviteeId) ?? '',
          注册时间: formatTime(r.createdAt),
          首次下载时间: formatTime(r.rewardedAt),
          奖励钻数: r.reward,
        })),
        await prisma.invite.count(),
      ]
    },
  },
  users: {
    permission: 'finance',
    fetch: async (skip, take) => {
      const rows = await prisma.user.findMany({ skip, take, orderBy: newest, include: { school: true } })
      return [
        rows.map((r) => ({
          id: r.id,
          手机号: r.phone,
          学校: r.school.name,
          年级: gradeLabel(r.grade),
          注册时间: formatTime(r.createdAt),
        })),
        await prisma.user.count(),
      ]
    },
  },
  downloads: {
    permission: 'finance',
    fetch: async (skip, take) => {
      const rows = await prisma.downloadLog.findMany({
        skip,
        take,
        orderBy: newest,
        include: { user: true, material: true },
      })
      return [
        rows.map((r) => ({ id: r.id, 手机号: r.user.phone, 资料: r.material.title, 时间: formatTime(r.createdAt) })),
        await prisma.downloadLog.count(),
      ]
    },
  },
  leads: {
    permission: 'content',
    fetch: async (skip, take) => {
      const rows = await prisma.lead.findMany({ skip, take, orderBy: newest })
      return [
        rows.map((r) => ({ id: r.id, 学校名称: r.schoolName, 手机号: r.phone, 提交时间: formatTime(r.createdAt) })),
        await prisma.lead.count(),
      ]
    },
  },
}

export function getRecordType(type: string): RecordType {
  const record = Object.hasOwn(RECORDS, type) ? RECORDS[type] : undefined
  if (!record) throw new ApiError('接口不存在', 404)
  return record
}
