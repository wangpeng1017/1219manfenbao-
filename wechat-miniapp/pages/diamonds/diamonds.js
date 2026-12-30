const api = require('../../utils/request')
const auth = require('../../utils/auth')
const config = require('../../config')

const pad = (n) => String(n).padStart(2, '0')
const formatTime = (value) => {
  const d = new Date(value)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// 调起虚拟支付；mock 参数只在后端本地开发模式下返回
const pay = (params) =>
  new Promise((resolve, reject) => {
    if (params.mock) return resolve()
    if (!wx.requestVirtualPayment) return reject(new Error('请升级微信后再购买'))
    wx.requestVirtualPayment({
      signData: params.signData,
      mode: params.mode,
      paySig: params.paySig,
      signature: params.signature,
      success: resolve,
      fail: (err) =>
        reject(new Error(/cancel/i.test(err.errMsg || '') || err.errCode === -2 ? '已取消支付' : '支付未完成'))
    })
  })

Page({
  data: { account: null, paying: false, guest: false, purchaseEnabled: false },

  onShow() {
    this.load()
  },

  async load() {
    try {
      // 不在 onShow 里自动跳注册页，否则返回时会反复跳转
      const guest = !(await auth.currentUser())
      this.setData({ guest, purchaseEnabled: config.purchaseEnabled })
      if (guest) return
      const account = await api.get('/api/mp/diamonds')
      this.setData({
        account: Object.assign({}, account, {
          expireText: account.expiring ? formatTime(account.expiring.earliest) : '',
          packages: account.packages.map((p) => Object.assign({}, p, { yuan: (p.priceFen / 100).toFixed(2) })),
          txns: account.txns.map((t) => Object.assign({}, t, { time: formatTime(t.createdAt) }))
        })
      })
    } catch (error) {
      api.toast(error)
    }
  },

  async buy(e) {
    if (!config.purchaseEnabled || this.data.paying) return
    this.setData({ paying: true })
    try {
      const order = await api.post('/api/mp/orders', { packageId: e.currentTarget.dataset.id, code: await auth.wxCode() })
      await pay(order.payParams)
      const result = await api.post('/api/mp/orders/confirm', { outTradeNo: order.outTradeNo })
      wx.showToast({ title: result.paid ? '购买成功' : '到账确认中，请稍后查看', icon: 'none' })
      await this.load()
    } catch (error) {
      api.toast(error)
    } finally {
      this.setData({ paying: false })
    }
  }
})
