const api = require('../../utils/request')
const auth = require('../../utils/auth')

Page({
  data: { grades: [], schools: [], school: null, gradeIndex: -1, keyword: '', agreed: false, popup: true },

  async onLoad() {
    try {
      const meta = await api.get('/api/mp/meta')
      this.setData({ grades: meta.grades, schools: meta.schools, school: auth.getGuest() })
    } catch (error) {
      api.toast(error)
    }
  },

  async searchSchool(e) {
    const q = e.detail.value
    this.setData({ keyword: q, school: null })
    try {
      const meta = await api.get('/api/mp/meta', { q })
      if (q === this.data.keyword) this.setData({ schools: meta.schools })
    } catch (error) {
      api.toast(error)
    }
  },

  pickSchool(e) {
    this.setData({ school: this.data.schools[e.currentTarget.dataset.index] })
  },

  pickGrade(e) {
    this.setData({ gradeIndex: Number(e.detail.value) })
  },

  toggleAgree(e) {
    this.setData({ agreed: e.detail.value.length > 0 })
  },

  agree() {
    this.setData({ agreed: true, popup: false })
  },

  reject() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/home/home' }) })
  },

  check() {
    const { school, gradeIndex, agreed } = this.data
    if (!school) return '请选择学校'
    if (gradeIndex < 0) return '请选择年级'
    if (!agreed) return '请先阅读并同意隐私政策和用户协议'
    return ''
  },

  hint() {
    api.toast(new Error(this.check()))
  },

  async onPhone(e) {
    if (!e.detail.code) return api.toast(new Error('需要授权手机号才能注册'))
    const { school, gradeIndex, grades } = this.data
    try {
      await auth.register({
        phoneCode: e.detail.code,
        schoolId: school.id,
        grade: grades[gradeIndex].value,
        agreed: true,
        inviterId: getApp().globalData.inviterId || undefined
      })
      wx.showToast({ title: '注册成功，已送 20 钻' })
      setTimeout(() => wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/home/home' }) }), 1200)
    } catch (error) {
      api.toast(error)
    }
  }
})
