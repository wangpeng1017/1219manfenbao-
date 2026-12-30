'use client'

import { Tag } from 'antd'
import CrudPage from '@/components/CrudPage'

export default function SchoolsPage() {
  return (
    <CrudPage
      entity="schools"
      title="学校管理"
      columns={[
        { title: '学校名称', dataIndex: 'name' },
        {
          title: '资料数量',
          dataIndex: 'materialCount',
          sorter: (a, b) => Number(a.materialCount) - Number(b.materialCount),
          render: (n: number) => (n === 0 ? <Tag color="red">暂无资料</Tag> : n),
        },
        { title: '注册人数', dataIndex: 'userCount' },
        { title: '状态', dataIndex: 'enabled', render: (v: boolean) => (v ? '启用' : '停用') },
      ]}
      fields={[
        { name: 'name', label: '学校名称', type: 'text', required: true },
        { name: 'enabled', label: '启用', type: 'switch', initial: true },
      ]}
    />
  )
}
