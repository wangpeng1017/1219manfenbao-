'use client'

import CrudPage from '@/components/CrudPage'
import { CATEGORY_KINDS, SUBJECTS, subjectLabel } from '@/lib/catalog'

export default function CategoriesPage() {
  return (
    <CrudPage
      entity="categories"
      title="分类维护"
      columns={[
        {
          title: '类型',
          dataIndex: 'kind',
          filters: CATEGORY_KINDS.map((k) => ({ text: k.label, value: k.value })),
          onFilter: (value, row) => row.kind === value,
          render: (v: string) => CATEGORY_KINDS.find((k) => k.value === v)?.label,
        },
        { title: '名称', dataIndex: 'name' },
        { title: '科目', dataIndex: 'subject', render: (v: string) => (v ? subjectLabel(v) : '—') },
        { title: '排序', dataIndex: 'sort' },
        { title: '状态', dataIndex: 'enabled', render: (v: boolean) => (v ? '启用' : '停用') },
      ]}
      fields={[
        { name: 'kind', label: '类型', type: 'select', options: [...CATEGORY_KINDS], required: true },
        { name: 'name', label: '名称', type: 'text', required: true },
        { name: 'subject', label: '科目（仅知识点需要）', type: 'select', options: [...SUBJECTS] },
        { name: 'sort', label: '排序', type: 'number', initial: 0 },
        { name: 'enabled', label: '启用', type: 'switch', initial: true },
      ]}
    />
  )
}
