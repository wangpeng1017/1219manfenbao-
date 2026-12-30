import { PrismaClient, type Prisma } from '@prisma/client'

const holder = globalThis as unknown as { prisma?: PrismaClient }

export const prisma = holder.prisma ?? new PrismaClient()
if (process.env.NODE_ENV !== 'production') holder.prisma = prisma

export type Tx = Prisma.TransactionClient
