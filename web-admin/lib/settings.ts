import type { Tx } from './db'

const INVITE_CAP = 'invite_cap'

/** 邀请奖励次数上限；0 = 不限（默认） */
export async function getInviteCap(db: Tx): Promise<number> {
  const row = await db.setting.findUnique({ where: { key: INVITE_CAP } })
  return row ? Number(row.value) : 0
}

export async function setInviteCap(db: Tx, cap: number): Promise<void> {
  await db.setting.upsert({
    where: { key: INVITE_CAP },
    create: { key: INVITE_CAP, value: String(cap) },
    update: { value: String(cap) },
  })
}
