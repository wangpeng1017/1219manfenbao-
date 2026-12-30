const api = require('../../utils/request')
const auth = require('../../utils/auth')

Page({
  data: {
    meta: null,
    user: null,
    school: null,
    keyword: '',
    schoolKeyword: '',
    pickingSchool: false,
    matched: [],
    stage: '',
    subject: '',
    semesterId: '',
    examTypeId: ''
  },

  async onShow() {
    try {
      const [meta, user] = await Promise.all([this.data.meta || api.get('/api/mp/meta'), auth.currentUser()])
      const school = user ? { id: user.schoolId, name: user.schoolName } : auth.getGuest()
      const app = getApp()
      this.setData({ meta, user, school, pickingSchool: !school || Boolean(app.globalData.pickSchool) })
      app.globalData.pickSchool = false
    } catch (error) {
      api.toast(error)
    }
  },

  async searchSchool(e) {
    const q = e.detail.value
    this.setData({ schoolKeyword: q })
    try {
      const meta = await api.get('/api/mp/meta', { q })
      // 只应用最后一次输入的结果
      if (q === this.data.schoolKeyword) this.setData({ 'meta.schools': meta.schools })
    } catch (error) {
      api.toast(error)
    }
  },

  async pickSchool(e) {
    const school = this.data.meta.schools[e.currentTarget.dataset.index]
    try {
      if (this.data.user) {
        const user = await api.put('/api/mp/me', { schoolId: school.id, grade: this.data.user.grade })
        this.setData({ user })
      } else {
        auth.setGuest(school)
      }
      this.setData({ school, pickingSchool: false })
    } catch (error) {
      api.toast(error)
    }
  },

  changeSchool() {
    this.setData({ pickingSchool: true })
  },

  cancelPick() {
    this.setData({ pickingSchool: false })
  },

  inputKeyword(e) {
    const keyword = e.detail.value.trim()
    const list = this.data.meta.knowledgePoints
    this.setData({ keyword, matched: keyword ? list.filter((k) => k.name.indexOf(keyword) >= 0).slice(0, 20) : [] })
  },

  openKnowledge(e) {
    const { id, name } = e.currentTarget.dataset
    this.go({ knowledgePointId: id, title: name })
  },

  pick(e) {
    const { field, value } = e.currentTarget.dataset
    this.setData({ [field]: this.data[field] === value ? '' : value })
  },

  searchPack() {
    const { stage, subject, semesterId, examTypeId } = this.data
    if (!stage) return api.toast(new Error('请先选择学段'))
    this.go({ stage, subject, semesterId, examTypeId, title: '资料包' })
  },

  go(params) {
    if (!this.data.school) return this.setData({ pickingSchool: true })
    const all = Object.assign({ schoolId: this.data.school.id }, params)
    const query = Object.keys(all)
      .filter((k) => all[k])
      .map((k) => `${k}=${encodeURIComponent(all[k])}`)
      .join('&')
    wx.navigateTo({ url: '/pages/materials/materials?' + query })
  },

  onShareAppMessage() {
    return { title: '知练集 · 本校同步学习资料', path: '/pages/home/home' }
  }
})
