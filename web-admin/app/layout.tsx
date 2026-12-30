import { AntdRegistry } from '@ant-design/nextjs-registry'
import type { ReactNode } from 'react'
import Providers from './providers'

export const metadata = { title: '知练集管理后台' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body style={{ margin: 0 }}>
        <AntdRegistry>
          <Providers>{children}</Providers>
        </AntdRegistry>
      </body>
    </html>
  )
}
