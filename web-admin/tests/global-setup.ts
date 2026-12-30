/** 测试用一次性 Postgres：启动 → 建表 → 跑完销毁 */
import { execSync } from 'node:child_process'
import { rm } from 'node:fs/promises'
import EmbeddedPostgres from 'embedded-postgres'
import { stopPg } from '../scripts/stop-pg.mjs'

const DIR = './.pgdata-test'
const PORT = 54329

export default async function setup() {
  await rm(DIR, { recursive: true, force: true })
  const pg = new EmbeddedPostgres({
    databaseDir: DIR,
    port: PORT,
    user: 'postgres',
    password: 'postgres',
    persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => {},
  })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('manfenbao_test')
  execSync('npx prisma db push --skip-generate', {
    env: { ...process.env, DATABASE_URL: `postgresql://postgres:postgres@localhost:${PORT}/manfenbao_test` },
    stdio: 'pipe',
  })
  return async () => {
    await stopPg(pg, DIR)
    await rm(DIR, { recursive: true, force: true })
  }
}
