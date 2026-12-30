const api = require('../../utils/request')
const auth = require('../../utils/auth')
const actions = require('../../utils/redeem')
const config = require('../../config')

Page({
  data: {
    enabled: false,
    loading: true,
    school: null,
    user: null,
    items: []
  },

  async onShow() {
    const enabled = Boolean(config.practiceEnabled)
    this.setData({ enabled })
    if (!enabled) return this.setData({ loading: false, items: [] })
    try {
      const user = await auth.currentUser()
      const school = user ? { id: user.schoolId, name: user.schoolName } : auth.getGuest()
      this.setData({ user, school })
      if (!school) return this.setData({ loading: false, items: [] })
      const rows = await api.get('/api/mp/materials', { schoolId: school.id })
      this.setData({ loading: false, items: rows.filter((m) => m.isPractice) })
    } catch (error) {
      this.setData({ loading: false })
      api.toast(error)
    }
  },

  openPractice(e) {
    const item = this.data.items.find((m) => m.id === e.currentTarget.dataset.id)
    if (item) actions.redeemAndDownload([item])
  },

  goLibrary() {
    wx.switchTab({ url: '/pages/materials/materials' })
  }
})
