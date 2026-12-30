'use client'

import {
  AppstoreOutlined,
  BankOutlined,
  CloudDownloadOutlined,
  FileTextOutlined,
  GiftOutlined,
  HomeOutlined,
  LogoutOutlined,
  MessageOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  ShareAltOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  TransactionOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Avatar, Button, Layout, Menu, Space } from 'antd'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { BrandLogo } from '@/components/BrandLogo'
import { session, type Session } from '@/components/api'

const MENU_GROUPS = [
  {
    key: 'group-overview',
    label: '数据概览',
    items: [{ key: '/admin', label: '首页', icon: <HomeOutlined />, permission: 'content' }],
  },
  {
    key: 'group-content',
    label: '教研内容',
    items: [
      { key: '/admin/materials', label: '资料管理', icon: <FileTextOutlined />, permission: 'content' },
      { key: '/admin/schools', label: '学校管理', icon: <BankOutlined />, permission: 'content' },
      { key: '/admin/categories', label: '分类维护', icon: <AppstoreOutlined />, permission: 'content' },
      { key: '/admin/records/leads', label: '留资记录', icon: <MessageOutlined />, permission: 'content' },
    ],
  },
  {
    key: 'group-finance',
    label: '资产与用户',
    items: [
      { key: '/admin/packages', label: '套餐配置', icon: <GiftOutlined />, permission: 'finance' },
      { key: '/admin/records/orders', label: '买钻订单', icon: <ShoppingCartOutlined />, permission: 'finance' },
      { key: '/admin/records/txns', label: '钻石流水', icon: <TransactionOutlined />, permission: 'finance' },
      { key: '/admin/records/invites', label: '邀请记录', icon: <ShareAltOutlined />, permission: 'finance' },
      { key: '/admin/records/users', label: '注册记录', icon: <TeamOutlined />, permission: 'finance' },
      { key: '/admin/records/downloads', label: '下载记录', icon: <CloudDownloadOutlined />, permission: 'finance' },
    ],
  },
  {
    key: 'group-system',
    label: '系统管理',
    items: [
      { key: '/admin/admins', label: '管理员账号', icon: <SafetyCertificateOutlined />, permission: 'system' },
      { key: '/admin/settings', label: '系统配置', icon: <SettingOutlined />, permission: 'system' },
    ],
  },
]

const ALL_MENU = MENU_GROUPS.flatMap((g) => g.items)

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

  const menuItems = MENU_GROUPS.map((group) => ({
    type: 'group' as const,
    key: group.key,
    label: <span style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8' }}>{group.label}</span>,
    children: group.items
      .filter((m) => current.permissions.includes(m.permission))
      .map(({ key, label, icon }) => ({ key, label, icon })),
  })).filter((g) => g.children.length > 0)

  const activeItem = ALL_MENU.find((m) => m.key === pathname)

  return (
    <Layout style={{ minHeight: '100vh', background: '#f7f8fa' }}>
      <Layout.Sider
        theme="light"
        width={232}
        style={{ borderRight: '1px solid #eceff4' }}
      >
        <div
          style={{
            height: 62,
            padding: '0 20px',
            display: 'flex',
            alignItems: 'center',
            borderBottom: '1px solid #eceff4',
          }}
        >
          <BrandLogo size={34} subtitle="教研资料后台" />
        </div>
        <Menu
          mode="inline"
          selectedKeys={[pathname]}
          items={menuItems}
          onClick={({ key }) => router.push(key)}
          style={{ borderInlineEnd: 0, padding: '8px 6px' }}
        />
      </Layout.Sider>
      <Layout style={{ background: '#f7f8fa' }}>
        <Layout.Header
          style={{
            height: 62,
            lineHeight: '62px',
            background: '#fff',
            padding: '0 24px',
            borderBottom: '1px solid #eceff4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Space size={8} style={{ fontSize: 16, fontWeight: 700, color: '#1f2937' }}>
            {activeItem?.icon}
            <span>{activeItem?.label ?? '管理后台'}</span>
          </Space>
          <Space size={12}>
            <Space size={8}>
              <Avatar size="small" icon={<UserOutlined />} style={{ backgroundColor: '#58cc02' }} />
              <span style={{ color: '#374151', fontWeight: 600 }}>{current.username}</span>
            </Space>
            <Button type="text" icon={<LogoutOutlined />} onClick={logout}>
              退出
            </Button>
          </Space>
        </Layout.Header>
        <Layout.Content style={{ padding: 24 }}>{children}</Layout.Content>
      </Layout>
    </Layout>
  )
}
