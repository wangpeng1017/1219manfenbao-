import type { Tx } from './db'
import { INVITE_GIFT, grant, lockUser } from './diamond'
import { getInviteCap } from './settings'

/** 被邀请人首次兑换下载时给邀请人发钻；重复调用不重复发 */
export async function rewardInviter(tx: Tx, inviteeId: string, now: Date): Promise<void> {
  const claimed = await tx.invite.updateMany({
    where: { inviteeId, rewardedAt: null },
    data: { rewardedAt: now },
  })
  if (claimed.count === 0) return

  const invite = await tx.invite.findUniqueOrThrow({ where: { inviteeId } })
  // 邀请人一定早于被邀请人注册，加锁顺序恒为「新 → 旧」，不会死锁
  await lockUser(tx, invite.inviterId)

  const cap = await getInviteCap(tx)
  if (cap > 0) {
    const rewarded = await tx.invite.count({
      where: { inviterId: invite.inviterId, reward: { gt: 0 } },
    })
    if (rewarded >= cap) return
  }

  await grant(tx, {
    userId: invite.inviterId,
    source: 'INVITE_GIFT',
    amount: INVITE_GIFT,
    note: '邀请好友奖励',
    now,
  })
  await tx.invite.update({ where: { id: invite.id }, data: { reward: INVITE_GIFT } })
}
