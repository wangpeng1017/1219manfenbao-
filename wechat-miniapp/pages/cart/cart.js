const api = require('../../utils/request')
const auth = require('../../utils/auth')
const actions = require('../../utils/redeem')

Page({
  data: { items: [], picked: [], total: 0, guest: false },

  async onShow() {
    try {
      const user = await auth.currentUser()
      const items = user ? await api.get('/api/mp/cart') : []
      this.apply(items.map((m) => Object.assign({}, m, { checked: true })), !user)
    } catch (error) {
      api.toast(error)
    }
  },

  apply(items, guest) {
    const picked = items.filter((m) => m.checked)
    this.setData({ items, guest, picked: picked.map((m) => m.id), total: picked.reduce((s, m) => s + m.price, 0) })
  },

  toggle(e) {
    const ids = e.detail.value
    this.apply(this.data.items.map((m) => Object.assign({}, m, { checked: ids.indexOf(m.id) >= 0 })), false)
  },

  async remove(e) {
    const { id } = e.currentTarget.dataset
    try {
      await api.del('/api/mp/cart?id=' + id)
      this.apply(this.data.items.filter((m) => m.id !== id), false)
    } catch (error) {
      api.toast(error)
    }
  },

  checkout() {
    actions.redeemAndDownload(this.data.items.filter((m) => m.checked))
  },

  login() {
    wx.navigateTo({ url: '/pages/register/register' })
  }
})
