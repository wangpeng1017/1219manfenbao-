const api = require('../../utils/request')
const actions = require('../../utils/redeem')
const config = require('../../config')

Page({
  data: { items: null },

  async onShow() {
    try {
      const rows = await api.get('/api/mp/downloads')
      this.setData({ items: config.practiceEnabled ? rows : rows.filter((m) => !m.isPractice) })
    } catch (error) {
      this.setData({ items: [] })
      api.toast(error)
    }
  },

  open(e) {
    actions.openQueue([this.data.items[e.currentTarget.dataset.index]])
  }
})
