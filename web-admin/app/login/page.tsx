'use client'

import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { App, Button, Card, Form, Input } from 'antd'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { BrandLogo } from '@/components/BrandLogo'
import { api, session, type Session } from '@/components/api'

export default function LoginPage() {
  const { message } = App.useApp()
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const submit = async (values: { username: string; password: string }) => {
    setBusy(true)
    try {
      session.set(await api<Session>('/api/admin/login', { method: 'POST', body: JSON.stringify(values) }))
      router.replace('/admin')
    } catch (error) {
      message.error((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #f5f7fa 0%, #e8f1ff 100%)',
        padding: 16,
      }}
    >
      <Card
        style={{
          width: 380,
          borderRadius: 12,
          boxShadow: '0 8px 30px rgba(15, 23, 42, 0.08)',
        }}
      >
        <div style={{ marginBottom: 24 }}>
          <BrandLogo size={42} subtitle="教研资料管理后台" centered />
        </div>
        <Form layout="vertical" onFinish={submit} size="large">
          <Form.Item name="username" label="账号" rules={[{ required: true, message: '请输入账号' }]}>
            <Input prefix={<UserOutlined style={{ color: '#9ca3af' }} />} placeholder="请输入管理员账号" autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password prefix={<LockOutlined style={{ color: '#9ca3af' }} />} placeholder="请输入密码" autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={busy} block>
            登录
          </Button>
        </Form>
      </Card>
    </div>
  )
}
