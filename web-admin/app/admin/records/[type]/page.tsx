'use client'

import { App, Button, Card, Table } from 'antd'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { api, download, session } from '@/components/api'

const TITLES: Record<string, string> = {
  orders: '买钻订单',
  txns: '钻石流水',
  invites: '邀请记录',
  users: '注册记录',
  downloads: '下载记录',
  leads: '留资记录',
}

interface Page {
  rows: Record<string, string | number>[]
  total: number
  pageSize: number
}

export default function RecordsPage() {
  const { type } = useParams<{ type: string }>()
  const { message } = App.useApp()
  const [page, setPage] = useState(1)
  const [data, setData] = useState<Page | null>(null)

  useEffect(() => {
    setData(null)
    api<Page>(`/api/admin/records/${type}?page=${page}`)
      .then(setData)
      .catch((error: Error) => message.error(error.message))
  }, [type, page, message])

  const canExport = type === 'users' && session.get()?.permissions.includes('export')
  const exportUsers = () =>
    download('/api/admin/users/export', '注册用户.csv').catch((error: Error) => message.error(error.message))

  const columns = Object.keys(data?.rows[0] ?? {})
    .filter((key) => key !== 'id')
    .map((key) => ({ title: key, dataIndex: key }))

  return (
    <Card title={TITLES[type] ?? '记录'} extra={canExport && <Button onClick={exportUsers}>导出全部</Button>}>
      <Table
        rowKey="id"
        loading={data === null}
        dataSource={data?.rows ?? []}
        columns={columns}
        scroll={{ x: true }}
        pagination={{ current: page, total: data?.total, pageSize: data?.pageSize, onChange: setPage }}
      />
    </Card>
  )
}
