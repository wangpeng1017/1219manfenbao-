const api = require('../../utils/request')
const actions = require('../../utils/redeem')

Page({
  data: { items: null },

  async onShow() {
    try {
      this.setData({ items: await api.get('/api/mp/downloads') })
    } catch (error) {
      this.setData({ items: [] })
      api.toast(error)
    }
  },

  open(e) {
    actions.openQueue([this.data.items[e.currentTarget.dataset.index]])
  }
})
