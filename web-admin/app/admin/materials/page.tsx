'use client'

import {
  App, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Upload,
} from 'antd'
import type { UploadFile } from 'antd'
import { useCallback, useEffect, useState } from 'react'
import { api, download } from '@/components/api'
import { GRADES, SUBJECTS, formatLabel, gradeLabel, subjectLabel } from '@/lib/catalog'

interface Material {
  id: string
  title: string
  schoolId: string
  grade: number
  subject: string
  levelId: string
  semesterId: string | null
  examTypeId: string | null
  knowledgePointId: string | null
  price: number
  onShelf: boolean
  fileExt: string
  school: { name: string }
  level: { name: string }
}

interface Category {
  id: string
  kind: string
  name: string
  subject: string
}

interface Filter {
  schoolId?: string
  grade?: number
  subject?: string
}

export default function MaterialsPage() {
  const { message } = App.useApp()
  const [data, setData] = useState<{ rows: Material[]; total: number; pageSize: number } | null>(null)
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [filter, setFilter] = useState<Filter>({})
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])
  const [batchPrice, setBatchPrice] = useState<number | null>(null)
  const [editing, setEditing] = useState<Material | 'upload' | null>(null)
  const [files, setFiles] = useState<UploadFile[]>([])
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm()
  const subject = Form.useWatch('subject', form)

  const fail = useCallback((error: unknown) => message.error((error as Error).message), [message])

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page) })
    Object.entries(filter).forEach(([k, v]) => v && params.set(k, String(v)))
    try {
      setData(await api(`/api/admin/materials?${params}`))
      setSelected([])
    } catch (error) {
      fail(error)
    }
  }, [filter, page, fail])

  useEffect(() => void load(), [load])

  useEffect(() => {
    api<{ id: string; name: string }[]>('/api/admin/dict/schools').then(setSchools).catch(fail)
    api<Category[]>('/api/admin/dict/categories').then(setCategories).catch(fail)
  }, [fail])

  const options = (kind: string) =>
    categories
      .filter((c) => c.kind === kind && (kind !== 'KNOWLEDGE_POINT' || c.subject === subject))
      .map((c) => ({ value: c.id, label: c.name }))
  const schoolOptions = schools.map((s) => ({ value: s.id, label: s.name }))

  const open = (target: Material | 'upload') => {
    form.resetFields()
    if (target !== 'upload') form.setFieldsValue(target)
    setFiles([])
    setEditing(target)
  }

  const run = async (action: () => Promise<unknown>, done: string) => {
    setSaving(true)
    try {
      await action()
      message.success(done)
      setEditing(null)
      await load()
    } catch (error) {
      fail(error)
    } finally {
      setSaving(false)
    }
  }

  const save = async () => {
    const values = await form.validateFields()
    if (editing !== 'upload') {
      const body = JSON.stringify(values)
      return run(() => api(`/api/admin/materials/${(editing as Material).id}`, { method: 'PUT', body }), '已保存')
    }
    const body = new FormData()
    Object.entries(values).forEach(([k, v]) => body.set(k, String(v ?? '')))
    files.forEach((f) => body.append('files', f.originFileObj as File))
    return run(() => api('/api/admin/materials', { method: 'POST', body }), `已上传 ${files.length} 份`)
  }

  const batch = (change: { price?: number; onShelf?: boolean }) =>
    run(
      () => api('/api/admin/materials', { method: 'PUT', body: JSON.stringify({ ids: selected, ...change }) }),
      '批量设置完成',
    )

  const setFilterValue = (change: Filter) => {
    setFilter((prev) => ({ ...prev, ...change }))
    setPage(1)
  }

  const required = [{ required: true, message: '必填' }]

  return (
    <Card
      title="资料管理"
      extra={
        <Space>
          <Button onClick={() => download('/api/admin/materials/template', '章节练习模版.xlsx').catch(fail)}>
            下载练习模版
          </Button>
          <Button type="primary" onClick={() => open('upload')}>批量上传</Button>
        </Space>
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          allowClear showSearch optionFilterProp="label" placeholder="学校" style={{ width: 220 }}
          options={schoolOptions} onChange={(schoolId) => setFilterValue({ schoolId })}
        />
        <Select
          allowClear placeholder="年级" style={{ width: 120 }}
          options={GRADES} onChange={(grade) => setFilterValue({ grade })}
        />
        <Select
          allowClear placeholder="科目" style={{ width: 120 }}
          options={[...SUBJECTS]} onChange={(s) => setFilterValue({ subject: s })}
        />
        {selected.length > 0 && (
          <>
            <span>已选 {selected.length} 份</span>
            <Button onClick={() => batch({ onShelf: true })}>上架</Button>
            <Button onClick={() => batch({ onShelf: false })}>下架</Button>
            <InputNumber min={0} precision={0} placeholder="钻数" value={batchPrice} onChange={setBatchPrice} />
            <Button disabled={batchPrice === null} onClick={() => batch({ price: batchPrice ?? 0 })}>
              批量设钻数
            </Button>
          </>
        )}
      </Space>

      <Table
        rowKey="id"
        loading={data === null}
        dataSource={data?.rows ?? []}
        rowSelection={{ selectedRowKeys: selected, onChange: (keys) => setSelected(keys as string[]) }}
        pagination={{ current: page, total: data?.total, pageSize: data?.pageSize, onChange: setPage }}
        columns={[
          { title: '资料名称', dataIndex: 'title' },
          { title: '学校', render: (_, m) => m.school.name },
          { title: '年级', render: (_, m) => gradeLabel(m.grade) },
          { title: '科目', render: (_, m) => subjectLabel(m.subject) },
          { title: '级别', render: (_, m) => m.level.name },
          { title: '格式', render: (_, m) => formatLabel(m.fileExt) },
          { title: '钻数', dataIndex: 'price' },
          { title: '状态', render: (_, m) => (m.onShelf ? <Tag color="green">上架</Tag> : <Tag>下架</Tag>) },
          {
            title: '操作',
            render: (_, m) => (
              <Space>
                <a onClick={() => open(m)}>设置</a>
                <Popconfirm
                  title="确定删除？"
                  onConfirm={() => run(() => api(`/api/admin/materials/${m.id}`, { method: 'DELETE' }), '已删除')}
                >
                  <a>删除</a>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        open={editing !== null}
        title={editing === 'upload' ? '批量上传资料' : '资料设置'}
        onOk={save}
        confirmLoading={saving}
        onCancel={() => setEditing(null)}
        forceRender
      >
        <Form form={form} layout="vertical" initialValues={{ price: 0, onShelf: false }}>
          {editing === 'upload' ? (
            <Form.Item label="文件（Word / PDF / 音频 / 章节练习 Excel 模版，单个不超过 50MB，可多选）" required>
              <Upload.Dragger
                multiple
                accept=".pdf,.doc,.docx,.mp3,.m4a,.wav,.xlsx"
                fileList={files}
                beforeUpload={() => false}
                onChange={({ fileList }) => setFiles(fileList)}
              >
                点击或把文件拖到这里
              </Upload.Dragger>
            </Form.Item>
          ) : (
            <Form.Item name="title" label="资料名称" rules={required}>
              <Input />
            </Form.Item>
          )}
          <Form.Item name="schoolId" label="学校" rules={required}>
            <Select showSearch optionFilterProp="label" options={schoolOptions} />
          </Form.Item>
          <Form.Item name="grade" label="年级" rules={required}>
            <Select options={GRADES} />
          </Form.Item>
          <Form.Item name="subject" label="科目" rules={required}>
            <Select options={[...SUBJECTS]} onChange={() => form.setFieldValue('knowledgePointId', undefined)} />
          </Form.Item>
          <Form.Item name="levelId" label="级别" rules={required}>
            <Select options={options('LEVEL')} />
          </Form.Item>
          <Form.Item name="semesterId" label="学期">
            <Select allowClear options={options('SEMESTER')} />
          </Form.Item>
          <Form.Item name="examTypeId" label="考试类型">
            <Select allowClear options={options('EXAM_TYPE')} />
          </Form.Item>
          <Form.Item name="knowledgePointId" label="知识点（先选科目）">
            <Select allowClear showSearch optionFilterProp="label" options={options('KNOWLEDGE_POINT')} />
          </Form.Item>
          <Form.Item name="price" label="下载所需钻数" rules={required}>
            <InputNumber min={0} precision={0} />
          </Form.Item>
          <Form.Item name="onShelf" label="上架" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
