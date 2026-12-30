'use client'

import { App, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table } from 'antd'
import type { TableColumnsType } from 'antd'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

export interface Field {
  name: string
  label: string
  /** yuan：界面填元，接口存分 */
  type: 'text' | 'number' | 'yuan' | 'switch' | 'select' | 'password'
  options?: { value: string; label: string }[]
  required?: boolean
  initial?: unknown
}

type Row = Record<string, unknown> & { id: string }

interface Props {
  entity: string
  title: string
  columns: TableColumnsType<Row>
  fields: Field[]
}

const toForm = (row: Row, fields: Field[]) =>
  Object.fromEntries(
    fields.map((f) => [f.name, f.type === 'yuan' ? Number(row[f.name]) / 100 : row[f.name]]),
  )

const fromForm = (values: Record<string, unknown>, fields: Field[]) =>
  Object.fromEntries(
    fields.map((f) => [f.name, f.type === 'yuan' ? Math.round(Number(values[f.name]) * 100) : values[f.name]]),
  )

const control = (field: Field) => {
  if (field.type === 'number') return <InputNumber min={0} precision={0} style={{ width: '100%' }} />
  if (field.type === 'yuan') return <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
  if (field.type === 'switch') return <Switch />
  if (field.type === 'select') return <Select options={field.options} allowClear />
  if (field.type === 'password') return <Input.Password autoComplete="new-password" />
  return <Input />
}

export default function CrudPage({ entity, title, columns, fields }: Props) {
  const { message } = App.useApp()
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [form] = Form.useForm()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await api<Row[]>(`/api/admin/dict/${entity}`))
    } catch (error) {
      message.error((error as Error).message)
    } finally {
      setLoading(false)
    }
  }, [entity, message])

  useEffect(() => void load(), [load])

  const open = (row: Row | 'new') => {
    form.resetFields()
    form.setFieldsValue(
      row === 'new' ? Object.fromEntries(fields.map((f) => [f.name, f.initial])) : toForm(row, fields),
    )
    setEditing(row)
  }

  const run = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action()
      message.success(done)
      setEditing(null)
      await load()
    } catch (error) {
      message.error((error as Error).message)
    }
  }

  const save = async () => {
    const body = JSON.stringify(fromForm(await form.validateFields(), fields))
    const isNew = editing === 'new'
    const url = isNew ? `/api/admin/dict/${entity}` : `/api/admin/dict/${entity}/${(editing as Row).id}`
    await run(() => api(url, { method: isNew ? 'POST' : 'PUT', body }), '已保存')
  }

  const actions: TableColumnsType<Row>[number] = {
    title: '操作',
    width: 140,
    render: (_, row) => (
      <Space>
        <a onClick={() => open(row)}>编辑</a>
        <Popconfirm
          title="确定删除？"
          onConfirm={() => run(() => api(`/api/admin/dict/${entity}/${row.id}`, { method: 'DELETE' }), '已删除')}
        >
          <a>删除</a>
        </Popconfirm>
      </Space>
    ),
  }

  return (
    <Card title={title} extra={<Button type="primary" onClick={() => open('new')}>新增</Button>}>
      <Table rowKey="id" loading={loading} dataSource={rows} columns={[...columns, actions]} />
      <Modal open={editing !== null} title={title} onOk={save} onCancel={() => setEditing(null)} forceRender>
        <Form form={form} layout="vertical">
          {fields.map((f) => (
            <Form.Item
              key={f.name}
              name={f.name}
              label={f.label}
              valuePropName={f.type === 'switch' ? 'checked' : 'value'}
              rules={f.required ? [{ required: true, message: `请填写${f.label}` }] : []}
            >
              {control(f)}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </Card>
  )
}
