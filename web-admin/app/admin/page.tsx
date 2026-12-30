'use client'

import {
  BankOutlined,
  CloudDownloadOutlined,
  FileTextOutlined,
  MessageOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { App, Button, Card, Col, Row, Space, Table, Tag } from 'antd'
import { useRouter } from 'next/navigation'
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

interface Summary {
  users: number
  schools: number
  onShelfMaterials: number
  practiceMaterials: number
  redemptions: number
  downloads: number
  leads: number
}

const SUBJECT_COLOR: Record<string, string> = {
  MATH: 'blue',
  CHINESE: 'red',
  ENGLISH: 'purple',
  PHYSICS: 'cyan',
  CHEMISTRY: 'green',
}

export default function HomePage() {
  const { message } = App.useApp()
  const router = useRouter()
  const [rows, setRows] = useState<Stat[] | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)

  useEffect(() => {
    api<{ summary: Summary; rows: Stat[] }>('/api/admin/stats?summary=1')
      .then((res) => {
        setSummary(res.summary)
        setRows(res.rows)
      })
      .catch((error: Error) => message.error(error.message))
  }, [message])

  const kpis = [
    {
      title: '在架教研资料',
      value: summary?.onShelfMaterials ?? '—',
      sub: `含 ${summary?.practiceMaterials ?? 0} 份在线练习 · 覆盖 ${summary?.schools ?? 0} 所学校`,
      color: '#58cc02',
      bg: '#f2fce8',
      icon: <FileTextOutlined style={{ fontSize: 22, color: '#46a302' }} />,
    },
    {
      title: '累计兑换 / 下载',
      value: summary ? `${summary.redemptions} / ${summary.downloads}` : '—',
      sub: '按年级与科目统计详见下表',
      color: '#1cb0f6',
      bg: '#eaf8ff',
      icon: <CloudDownloadOutlined style={{ fontSize: 22, color: '#1899d6' }} />,
    },
    {
      title: '注册家长用户',
      value: summary?.users ?? '—',
      sub: '手机号验证注册并获赠 20 钻',
      color: '#ffc800',
      bg: '#fffbeb',
      icon: <TeamOutlined style={{ fontSize: 22, color: '#d97706' }} />,
    },
    {
      title: '校外留资线索',
      value: summary?.leads ?? '—',
      sub: '家长提交的待补充学校需求',
      color: '#ce82ff',
      bg: '#faf5ff',
      icon: <MessageOutlined style={{ fontSize: 22, color: '#9333ea' }} />,
    },
  ]

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Row gutter={[16, 16]}>
        {kpis.map((item) => (
          <Col xs={24} sm={12} lg={6} key={item.title}>
            <Card
              style={{
                borderRadius: 14,
                border: '1px solid #eceff4',
                boxShadow: '0 2px 8px rgba(15,23,42,0.03)',
              }}
              styles={{ body: { padding: 20 } }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>{item.title}</div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', margin: '6px 0 4px' }}>
                    {item.value}
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>{item.sub}</div>
                </div>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: item.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        title="下载量统计（按年级 / 科目）"
        style={{ borderRadius: 14, border: '1px solid #eceff4' }}
        extra={
          <Space>
            <Button icon={<FileTextOutlined />} type="primary" onClick={() => router.push('/admin/materials')}>
              资料管理
            </Button>
            <Button icon={<BankOutlined />} onClick={() => router.push('/admin/schools')}>
              学校管理
            </Button>
            <Button icon={<MessageOutlined />} onClick={() => router.push('/admin/records/leads')}>
              查看留资
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="key"
          loading={rows === null}
          dataSource={rows ?? []}
          columns={[
            { title: '年级', dataIndex: 'gradeLabel', sorter: (a, b) => a.grade - b.grade },
            {
              title: '科目',
              dataIndex: 'subjectLabel',
              sorter: (a, b) => a.subject.localeCompare(b.subject),
              render: (label: string, row: Stat) => (
                <Tag color={SUBJECT_COLOR[row.subject] ?? 'default'}>{label}</Tag>
              ),
            },
            { title: '兑换量', dataIndex: 'redemptions', sorter: (a, b) => a.redemptions - b.redemptions },
            { title: '下载次数', dataIndex: 'downloads', sorter: (a, b) => a.downloads - b.downloads },
          ]}
        />
      </Card>
    </Space>
  )
}
