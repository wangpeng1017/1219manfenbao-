/** 生成可直接用 Excel 打开的 CSV；以 = + - @ 开头的内容加引号前缀防公式注入 */
export function toCsv(header: string[], rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    const text = String(value)
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
    return `"${safe.replaceAll('"', '""')}"`
  }
  return `﻿${[header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`
}
