import type { User } from '@prisma/client'
import { gradeLabel } from './catalog'
import { prisma } from './db'
import { getBalance, getExpiringSoon, lockUser, settleExpired } from './diamond'
import { signToken } from './token'

export const USER_TOKEN_SECONDS = 30 * 86_400

export async function toProfile(user: User) {
  const school = await prisma.school.findUniqueOrThrow({ where: { id: user.schoolId } })
  const now = new Date()
  const account = await prisma.$transaction(async (tx) => {
    await lockUser(tx, user.id)
    await settleExpired(tx, user.id, now)
    return {
      balance: await getBalance(tx, user.id, now),
      expiring: await getExpiringSoon(tx, user.id, now),
    }
  })
  return {
    id: user.id,
    phone: user.phone.replace(/^(\d{3})\d+(\d{4})$/, '$1****$2'),
    grade: user.grade,
    gradeLabel: gradeLabel(user.grade),
    schoolId: user.schoolId,
    schoolName: school.name,
    ...account,
  }
}

export const toSession = async (user: User) => ({
  registered: true,
  token: signToken('user', { uid: user.id }, USER_TOKEN_SECONDS),
  user: await toProfile(user),
})
