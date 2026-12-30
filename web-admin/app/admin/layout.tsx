'use client'

import { Button, Layout, Menu } from 'antd'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { session, type Session } from '@/components/api'

const MENU = [
  { key: '/admin', label: '下载统计', permission: 'content' },
  { key: '/admin/materials', label: '资料管理', permission: 'content' },
  { key: '/admin/schools', label: '学校管理', permission: 'content' },
  { key: '/admin/categories', label: '分类维护', permission: 'content' },
  { key: '/admin/records/leads', label: '留资记录', permission: 'content' },
  { key: '/admin/packages', label: '套餐配置', permission: 'finance' },
  { key: '/admin/records/orders', label: '买钻订单', permission: 'finance' },
  { key: '/admin/records/txns', label: '钻石流水', permission: 'finance' },
  { key: '/admin/records/invites', label: '邀请记录', permission: 'finance' },
  { key: '/admin/records/users', label: '注册记录', permission: 'finance' },
  { key: '/admin/records/downloads', label: '下载记录', permission: 'finance' },
  { key: '/admin/admins', label: '管理员账号', permission: 'system' },
  { key: '/admin/settings', label: '系统配置', permission: 'system' },
]

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [current, setCurrent] = useState<Session | null>(null)

  useEffect(() => {
    const saved = session.get()
    if (saved) setCurrent(saved)
    else router.replace('/login')
  }, [router])

  if (!current) return null

  const logout = () => {
    session.clear()
    router.replace('/login')
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider theme="light">
        <h3 style={{ textAlign: 'center' }}>知练集</h3>
        <Menu
          selectedKeys={[pathname]}
          items={MENU.filter((m) => current.permissions.includes(m.permission))}
          onClick={({ key }) => router.push(key)}
        />
      </Layout.Sider>
      <Layout>
        <div style={{ textAlign: 'right', padding: '12px 24px 0' }}>
          {current.username} <Button type="link" onClick={logout}>退出</Button>
        </div>
        <Layout.Content style={{ padding: 24 }}>{children}</Layout.Content>
      </Layout>
    </Layout>
  )
}
