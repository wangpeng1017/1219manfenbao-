import { prisma } from './db'
import { REGISTER_GIFT, grant } from './diamond'
import { ApiError } from './errors'

export interface RegisterInput {
  openid: string
  phone: string
  schoolId: string
  grade: number
  inviterId?: string
}

export async function registerUser(input: RegisterInput, now = new Date()) {
  const { openid, phone, schoolId, grade, inviterId } = input
  return prisma.$transaction(async (tx) => {
    const samePhone = await tx.user.findUnique({ where: { phone } })
    // 手机号已注册（换了微信号）：改绑，不重复发注册礼
    if (samePhone) {
      return tx.user.update({ where: { id: samePhone.id }, data: { openid } })
    }

    const school = await tx.school.findFirst({ where: { id: schoolId, enabled: true } })
    if (!school) throw new ApiError('所选学校不存在，请重新选择')

    const user = await tx.user.create({
      data: { openid, phone, schoolId, grade, createdAt: now },
    })
    await grant(tx, {
      userId: user.id,
      source: 'REGISTER_GIFT',
      amount: REGISTER_GIFT,
      note: '新用户注册赠送',
      now,
    })
    if (inviterId && inviterId !== user.id) {
      const inviter = await tx.user.findUnique({ where: { id: inviterId } })
      if (inviter) await tx.invite.create({ data: { inviterId, inviteeId: user.id, createdAt: now } })
    }
    return user
  })
}
