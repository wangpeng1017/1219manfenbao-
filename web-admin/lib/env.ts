export function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`缺少环境变量 ${name}`)
  return value
}

/** 买钻开关，默认关。开启前须先有「课程销售」类目，并与小程序 config.js 的 purchaseEnabled 一起重新提审 */
export function isPurchaseEnabled(): boolean {
  return process.env.PURCHASE_ENABLED === '1'
}

/** 在线练习开关，默认关。开启前须确认类目允许在线答题，并与小程序 config.js 的 practiceEnabled 一起重新提审 */
export function isPracticeEnabled(): boolean {
  return process.env.PRACTICE_ENABLED === '1'
}

export function isWxMock(): boolean {
  return process.env.WX_MOCK === '1' && process.env.NODE_ENV !== 'production'
}
