'use client'

import { App, Button, Card, Form, InputNumber, Switch } from 'antd'
import { useEffect } from 'react'
import { api } from '@/components/api'

export default function SettingsPage() {
  const { message } = App.useApp()
  const [form] = Form.useForm<{ capped: boolean; cap: number }>()
  const capped = Form.useWatch('capped', form)

  useEffect(() => {
    api<{ inviteCap: number }>('/api/admin/settings')
      .then(({ inviteCap }) => form.setFieldsValue({ capped: inviteCap > 0, cap: inviteCap || 20 }))
      .catch((error: Error) => message.error(error.message))
  }, [form, message])

  const save = async (values: { capped: boolean; cap: number }) => {
    try {
      const body = JSON.stringify({ inviteCap: values.capped ? values.cap : 0 })
      await api('/api/admin/settings', { method: 'PUT', body })
      message.success('已保存')
    } catch (error) {
      message.error((error as Error).message)
    }
  }

  return (
    <Card title="邀请奖励上限" style={{ maxWidth: 480 }}>
      <Form form={form} layout="vertical" onFinish={save} initialValues={{ capped: false, cap: 20 }}>
        <Form.Item name="capped" label="启用上限（默认关闭，出现刷号时开启）" valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item name="cap" label="每人最多获得奖励的次数" hidden={!capped}>
          <InputNumber min={1} precision={0} />
        </Form.Item>
        <Button type="primary" htmlType="submit">
          保存
        </Button>
      </Form>
    </Card>
  )
}
