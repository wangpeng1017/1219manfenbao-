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

const groupBySubject = (items) =>
  items.reduce((groups, item) => {
    const found = groups.find((g) => g.subject === item.subject)
    if (found) {
      return groups.map((g) => (g === found ? Object.assign({}, g, { items: g.items.concat(item) }) : g))
    }
    return groups.concat({ subject: item.subject, label: item.subjectLabel, items: [item] })
  }, [])

Page({
  data: {
    loading: true,
    meta: null,
    all: [],
    levels: [],
    levelId: '',
    groups: [],
    stage: '',
    subject: '',
    semesterId: '',
    examTypeId: '',
    knowledgePointId: '',
    filterTitle: '',
    cartCount: 0,
    lead: false,
    schoolName: '',
    phone: '',
    sent: false
  },

  onLoad(query) {
    this.params = query || {}
    if (this.params.title) wx.setNavigationBarTitle({ title: decodeURIComponent(this.params.title) })
    if (this.params.lead) this.setData({ lead: true, loading: false })
  },

  async onShow() {
    const app = getApp()
    const incoming = app.globalData && app.globalData.libraryFilter
    if (incoming) {
      app.globalData.libraryFilter = null
      this.params = incoming
      if (incoming.lead) {
        this.setData({ lead: true, loading: false, all: [], sent: false })
        return
      }
      this.setData({
        lead: false,
        stage: incoming.stage || '',
        subject: incoming.subject || '',
        semesterId: incoming.semesterId || '',
        examTypeId: incoming.examTypeId || '',
        knowledgePointId: incoming.knowledgePointId || '',
        filterTitle: incoming.title || ''
      })
    }
    if (!this.data.lead) await this.load()
  },

  async load() {
    const p = this.params || {}
    try {
      const [meta, user] = await Promise.all([this.data.meta || api.get('/api/mp/meta'), auth.currentUser()])
      const guest = auth.getGuest()
      const schoolId = p.schoolId || (user && user.schoolId) || (guest && guest.id) || ''
      if (!schoolId) {
        this.setData({ meta, loading: false, all: [], levels: [], groups: [] })
        return
      }
      const query = {
        schoolId,
        knowledgePointId: this.data.knowledgePointId || p.knowledgePointId,
        stage: this.data.stage || p.stage,
        subject: this.data.subject || p.subject,
        semesterId: this.data.semesterId || p.semesterId,
        examTypeId: this.data.examTypeId || p.examTypeId
      }
      const [rows, cart] = await Promise.all([
        api.get('/api/mp/materials', query),
        user ? api.get('/api/mp/cart').catch(() => []) : Promise.resolve([])
      ])
      const visible = (config.practiceEnabled ? rows : rows.filter((m) => !m.isPractice)).map((m) =>
        Object.assign({}, m, fmtMeta(m))
      )
      const levels = visible.reduce(
        (list, m) => (list.some((l) => l.id === m.levelId) ? list : list.concat({ id: m.levelId, name: m.levelName })),
        []
      )
      const levelId = levels.some((l) => l.id === this.data.levelId) ? this.data.levelId : (levels[0] || {}).id || ''
      this.setData({
        meta,
        loading: false,
        all: visible,
        levels,
        cartCount: cart.length,
        schoolName: visible.length || !guest ? '' : guest.name
      })
      this.show(levelId)
    } catch (error) {
      this.setData({ loading: false })
      api.toast(error)
    }
  },

  pickFilter(e) {
    const { field, value } = e.currentTarget.dataset
    const next = this.data[field] === value ? '' : value
    this.params = {}
    this.setData({ [field]: next, knowledgePointId: '', filterTitle: '' })
    this.load()
  },

  clearFilter() {
    this.params = {}
    this.setData({ stage: '', subject: '', semesterId: '', examTypeId: '', knowledgePointId: '', filterTitle: '', lead: false })
    this.load()
  },

  show(levelId) {
    this.setData({ levelId, groups: groupBySubject(this.data.all.filter((m) => m.levelId === levelId)) })
  },

  pickLevel(e) {
    this.show(e.currentTarget.dataset.id)
  },

  find(id) {
    return this.data.all.find((m) => m.id === id)
  },

  download(e) {
    actions.redeemAndDownload([this.find(e.currentTarget.dataset.id)])
  },

  downloadAll() {
    actions.redeemAndDownload(this.data.all.filter((m) => m.levelId === this.data.levelId))
  },

  downloadSubject(e) {
    actions.redeemAndDownload(this.data.groups[e.currentTarget.dataset.index].items)
  },

  async addCart(e) {
    if (await actions.addToCart(e.currentTarget.dataset.id)) this.load()
  },

  openCart() {
    wx.navigateTo({ url: '/pages/cart/cart' })
  },

  input(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value.trim() })
  },

  async submitLead() {
    const { schoolName, phone } = this.data
    if (schoolName.length < 2) return api.toast(new Error('请填写学校名称'))
    if (!/^1\d{10}$/.test(phone)) return api.toast(new Error('请填写正确的手机号'))
    try {
      await api.post('/api/mp/leads', { schoolName, phone })
      this.setData({ sent: true })
    } catch (error) {
      api.toast(error)
    }
  }
})
