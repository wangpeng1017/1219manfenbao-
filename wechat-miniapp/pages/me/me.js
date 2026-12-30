const api = require('../../utils/request')
const auth = require('../../utils/auth')
const config = require('../../config')

Page({
  data: { user: null, grades: [], courseEnabled: false },

  async onShow() {
    this.setData({ courseEnabled: config.courseEnabled })
    try {
      const [user, meta] = await Promise.all([auth.currentUser(), api.get('/api/mp/meta')])
      this.setData({ user, grades: meta.grades })
    } catch (error) {
      api.toast(error)
    }
  },

  async pickGrade(e) {
    const grade = this.data.grades[Number(e.detail.value)].value
    try {
      this.setData({ user: await api.put('/api/mp/me', { schoolId: this.data.user.schoolId, grade }) })
      wx.showToast({ title: '已修改' })
    } catch (error) {
      api.toast(error)
    }
  },

  changeSchool() {
    getApp().globalData.pickSchool = true
    wx.switchTab({ url: '/pages/home/home' })
  }
})
