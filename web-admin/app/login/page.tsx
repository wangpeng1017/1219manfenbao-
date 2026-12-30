'use client'

import { App, Button, Card, Form, Input } from 'antd'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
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
    <Card title="知练集管理后台" style={{ width: 360, margin: '15vh auto' }}>
      <Form layout="vertical" onFinish={submit}>
        <Form.Item name="username" label="账号" rules={[{ required: true, message: '请输入账号' }]}>
          <Input autoComplete="username" />
        </Form.Item>
        <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={busy} block>
          登录
        </Button>
      </Form>
    </Card>
  )
}
