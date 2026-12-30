import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { handle, readJson } from '@/lib/http'
import { getInviteCap, setInviteCap } from '@/lib/settings'

const body = z.object({ inviteCap: z.number().int().min(0).max(10_000) })

export const GET = handle(async (req) => {
  await requireAdmin(req, 'system')
  return { inviteCap: await getInviteCap(prisma) }
})

export const PUT = handle(async (req) => {
  await requireAdmin(req, 'system')
  const { inviteCap } = body.parse(await readJson(req))
  await setInviteCap(prisma, inviteCap)
  return { inviteCap }
})
