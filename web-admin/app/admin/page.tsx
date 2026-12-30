'use client'

import { App, Card, Table } from 'antd'
import { useEffect, useState } from 'react'
import { api } from '@/components/api'

interface Stat {
  key: string
  grade: number
  subject: string
  gradeLabel: string
  subjectLabel: string
  downloads: number
  redemptions: number
}

export default function StatsPage() {
  const { message } = App.useApp()
  const [rows, setRows] = useState<Stat[] | null>(null)

  useEffect(() => {
    api<Stat[]>('/api/admin/stats')
      .then(setRows)
      .catch((error: Error) => message.error(error.message))
  }, [message])

  return (
    <Card title="下载量统计（按年级 / 科目）">
      <Table
        rowKey="key"
        loading={rows === null}
        dataSource={rows ?? []}
        columns={[
          { title: '年级', dataIndex: 'gradeLabel', sorter: (a, b) => a.grade - b.grade },
          { title: '科目', dataIndex: 'subjectLabel', sorter: (a, b) => a.subject.localeCompare(b.subject) },
          { title: '兑换量', dataIndex: 'redemptions', sorter: (a, b) => a.redemptions - b.redemptions },
          { title: '下载次数', dataIndex: 'downloads', sorter: (a, b) => a.downloads - b.downloads },
        ]}
      />
    </Card>
  )
}
