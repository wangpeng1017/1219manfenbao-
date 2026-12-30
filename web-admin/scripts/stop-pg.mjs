/** 停止嵌入式 Postgres 的唯一入口（单测与冒烟共用） */
import { execFileSync } from 'node:child_process'

/**
 * Windows 下 embedded-postgres 的 stop() 是强杀，子进程会残留并占住共享内存，下次启动直接失败；
 * 所以先用 pg_ctl 正常关停。execFileSync 之后要立刻调 stop()（中间不能 await），否则收不到退出事件
 * @param {import('embedded-postgres').default} pg
 * @param {string} dir
 */
export async function stopPg(pg, dir) {
  if (process.platform === 'win32') {
    const { pg_ctl } = await import('@embedded-postgres/windows-x64')
    execFileSync(pg_ctl, ['stop', '-D', dir, '-m', 'fast', '-w'], { stdio: 'ignore' })
  }
  await pg.stop()
}
