const api = require('../../utils/request')
const auth = require('../../utils/auth')
const actions = require('../../utils/redeem')
const config = require('../../config')

const fmtMeta = (m) => {
  if (m.isPractice) return { fmtCls: 'fmt-pra', fmtText: '练习' }
  if (m.formatLabel === '音频') return { fmtCls: 'fmt-mp3', fmtText: '音频' }
  if (m.formatLabel === 'Word') return { fmtCls: 'fmt-doc', fmtText: 'WORD' }
  return { fmtCls: 'fmt-pdf', fmtText: 'PDF' }
}

const decorate = (list) => list.map((m) => Object.assign({}, m, fmtMeta(m)))

Page({
  data: {
    meta: null,
    user: null,
    school: null,
    keyword: '',
    schoolKeyword: '',
    pickingSchool: false,
    matched: [],
    hotKps: [],
    featured: [],
    practiceEnabled: false,
    courseEnabled: false,
    stage: '',
    subject: '',
    semesterId: '',
    examTypeId: ''
  },

  async onShow() {
    this.setData({ practiceEnabled: config.practiceEnabled, courseEnabled: config.courseEnabled })
    try {
      const [meta, user] = await Promise.all([this.data.meta || api.get('/api/mp/meta'), auth.currentUser()])
      const school = user ? { id: user.schoolId, name: user.schoolName } : auth.getGuest()
      const app = getApp()
      const pickingSchool = !school || Boolean(app.globalData.pickSchool)
      app.globalData.pickSchool = false
      this.setData({
        meta,
        user,
        school,
        pickingSchool,
        hotKps: (meta.knowledgePoints || []).slice(0, 8)
      })
      if (school) await this.loadFeatured(school.id)
    } catch (error) {
      api.toast(error)
    }
  },

  async loadFeatured(schoolId) {
    try {
      const rows = await api.get('/api/mp/materials', { schoolId })
      const visible = config.practiceEnabled ? rows : rows.filter((m) => !m.isPractice)
      this.setData({ featured: decorate(visible.slice(0, 6)) })
    } catch (error) {
      // 首页推荐加载失败不阻塞主界面
    }
  },

  async searchSchool(e) {
    const q = e.detail.value
    this.setData({ schoolKeyword: q })
    try {
      const meta = await api.get('/api/mp/meta', { q })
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
      await this.loadFeatured(school.id)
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

  openDiamonds() {
    wx.navigateTo({ url: this.data.user ? '/pages/diamonds/diamonds' : '/pages/register/register' })
  },

  openLead() {
    getApp().globalData.libraryFilter = { lead: '1' }
    wx.switchTab({ url: '/pages/materials/materials' })
  },

  inputKeyword(e) {
    const keyword = e.detail.value.trim()
    const list = this.data.meta.knowledgePoints || []
    this.setData({ keyword, matched: keyword ? list.filter((k) => k.name.indexOf(keyword) >= 0).slice(0, 20) : [] })
  },

  openKnowledge(e) {
    const { id, name } = e.currentTarget.dataset
    this.go({ knowledgePointId: id, title: name })
  },

  quickExam(e) {
    const kind = e.currentTarget.dataset.kind
    const target = (this.data.meta.examTypes || []).find((x) =>
      kind === 'mid' ? x.name.indexOf('期中') >= 0 : x.name.indexOf('期末') >= 0
    )
    this.go({ examTypeId: target ? target.id : '', title: kind === 'mid' ? '期中冲刺' : '期末真题' })
  },

  goLibrary() {
    getApp().globalData.libraryFilter = {}
    wx.switchTab({ url: '/pages/materials/materials' })
  },

  goPracticeTab() {
    wx.switchTab({ url: '/pages/practice-hub/practice-hub' })
  },

  goCourse() {
    wx.navigateTo({ url: '/pages/course/course' })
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
    getApp().globalData.libraryFilter = Object.assign({ schoolId: this.data.school.id }, params)
    wx.switchTab({ url: '/pages/materials/materials' })
  },

  downloadFeatured(e) {
    const item = this.data.featured.find((m) => m.id === e.currentTarget.dataset.id)
    if (item) actions.redeemAndDownload([item])
  },

  async addCartFeatured(e) {
    if (await actions.addToCart(e.currentTarget.dataset.id) && this.data.school) {
      this.loadFeatured(this.data.school.id)
    }
  },

  onShareAppMessage() {
    return { title: '知练集 · 本校同步学习资料', path: '/pages/home/home' }
  }
})
