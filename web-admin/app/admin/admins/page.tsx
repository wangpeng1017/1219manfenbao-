'use client'

import CrudPage from '@/components/CrudPage'

const ROLES = [
  { value: 'SUPER', label: '超级管理员（全部权限）' },
  { value: 'OPERATOR', label: '运营（资料、学校、分类、留资、统计）' },
]

export default function AdminsPage() {
  return (
    <CrudPage
      entity="admins"
      title="管理员账号"
      columns={[
        { title: '账号', dataIndex: 'username' },
        { title: '角色', dataIndex: 'role', render: (v: string) => ROLES.find((r) => r.value === v)?.label },
        { title: '状态', dataIndex: 'enabled', render: (v: boolean) => (v ? '启用' : '停用') },
      ]}
      fields={[
        { name: 'username', label: '账号', type: 'text', required: true },
        { name: 'password', label: '密码（至少 10 位，编辑时留空表示不改）', type: 'password' },
        { name: 'role', label: '角色', type: 'select', options: ROLES, required: true, initial: 'OPERATOR' },
        { name: 'enabled', label: '启用', type: 'switch', initial: true },
      ]}
    />
  )
}
