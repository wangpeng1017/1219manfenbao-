import { requireUser } from '@/lib/auth'
import { PRACTICE_EXT, gradeLabel, subjectLabel } from '@/lib/catalog'
import { isPracticeEnabled } from '@/lib/env'
import { ApiError } from '@/lib/errors'
import { handle } from '@/lib/http'
import { openRedeemed } from '@/lib/redeem'
import { loadFile } from '@/lib/storage'

/** 在线练习内容（含答案，供即时判对错），仅已兑换可取 */
export const GET = handle(async (req, { id }) => {
  const user = await requireUser(req)
  if (!isPracticeEnabled()) throw new ApiError('暂未开放', 403)
  const material = await openRedeemed(user.id, id)
  if (material.fileExt !== PRACTICE_EXT) throw new ApiError('该资料不是在线练习')
  return {
    title: material.title,
    gradeLabel: gradeLabel(material.grade),
    subjectLabel: subjectLabel(material.subject),
    content: JSON.parse((await loadFile(material.fileKey)).toString('utf8')),
  }
})
