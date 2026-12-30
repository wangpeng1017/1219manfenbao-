/** 初始化超级管理员与默认分类；可重复执行，不覆盖已有数据 */
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const DEFAULTS = {
  LEVEL: ['基础', '提分', '竞赛'],
  SEMESTER: ['上学期', '下学期'],
  EXAM_TYPE: ['月考', '期中', '期末', '模拟考'],
}

async function main() {
  const password = process.env.SEED_ADMIN_PASSWORD
  if (!password || password.length < 10) {
    throw new Error('请设置环境变量 SEED_ADMIN_PASSWORD（至少 10 位）')
  }
  await prisma.adminUser.upsert({
    where: { username: 'admin' },
    create: { username: 'admin', role: 'SUPER', passwordHash: await bcrypt.hash(password, 12) },
    update: {},
  })
  const categories = Object.entries(DEFAULTS).flatMap(([kind, names]) =>
    names.map((name, sort) => ({ kind, name, sort })),
  )
  await prisma.category.createMany({ data: categories, skipDuplicates: true })
  process.stdout.write('初始化完成：管理员 admin、默认级别/学期/考试类型\n')
}

main()
  .catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
