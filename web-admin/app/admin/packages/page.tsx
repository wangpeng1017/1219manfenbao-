'use client'

import { Alert } from 'antd'
import CrudPage from '@/components/CrudPage'

export default function PackagesPage() {
  return (
    <>
      <Alert
        style={{ marginBottom: 16 }}
        type="warning"
        message="道具 ID 和价格必须与微信公众平台「虚拟支付 → 道具管理」里已发布的道具一致，否则支付会失败。"
      />
      <CrudPage
        entity="packages"
        title="买钻套餐"
        columns={[
          { title: '套餐名称', dataIndex: 'name' },
          { title: '价格（元）', dataIndex: 'priceFen', render: (v: number) => (v / 100).toFixed(2) },
          { title: '钻数', dataIndex: 'diamonds' },
          { title: '道具 ID', dataIndex: 'productId' },
          { title: '状态', dataIndex: 'enabled', render: (v: boolean) => (v ? '上架' : '下架') },
        ]}
        fields={[
          { name: 'name', label: '套餐名称', type: 'text', required: true },
          { name: 'priceFen', label: '价格（元）', type: 'yuan', required: true },
          { name: 'diamonds', label: '钻数', type: 'number', required: true },
          { name: 'productId', label: '微信道具 ID', type: 'text', required: true },
          { name: 'sort', label: '排序', type: 'number', initial: 0 },
          { name: 'enabled', label: '上架', type: 'switch', initial: true },
        ]}
      />
    </>
  )
}
