import { z } from 'zod'
import { materialMeta, uploadMaterials } from '@/lib/admin-materials'
import { requireAdmin } from '@/lib/auth'
import { SUBJECT_VALUES } from '@/lib/catalog'
import { prisma } from '@/lib/db'
import { handle, readJson } from '@/lib/http'

const PAGE_SIZE = 50

const filter = z.object({
  schoolId: z.string().optional(),
  grade: z.coerce.number().int().optional(),
  subject: z.enum(SUBJECT_VALUES).optional(),
  page: z.coerce.number().int().min(1).default(1),
})

const batch = z.object({
  ids: z.array(z.string()).min(1).max(500),
  price: z.number().int().min(0).max(100_000).optional(),
  onShelf: z.boolean().optional(),
})

export const GET = handle(async (req) => {
  await requireAdmin(req, 'content')
  const { page, ...where } = filter.parse(Object.fromEntries(new URL(req.url).searchParams))
  const [rows, total] = await Promise.all([
    prisma.material.findMany({
      where,
      include: { school: true, level: true },
      orderBy: [{ createdAt: 'desc' }, { title: 'asc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.material.count({ where }),
  ])
  return { rows, total, pageSize: PAGE_SIZE }
})

export const POST = handle(async (req) => {
  await requireAdmin(req, 'content')
  const form = await req.formData()
  const fields = Object.fromEntries([...form.entries()].filter(([key]) => key !== 'files'))
  const meta = materialMeta.parse({ ...fields, onShelf: fields.onShelf === 'true' })
  const files = form.getAll('files').filter((f): f is File => f instanceof File)
  return uploadMaterials(meta, files)
})

export const PUT = handle(async (req) => {
  await requireAdmin(req, 'content')
  const { ids, ...data } = batch.parse(await readJson(req))
  return prisma.material.updateMany({ where: { id: { in: ids } }, data })
})
