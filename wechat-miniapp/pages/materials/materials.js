const api = require('../../utils/request')
const auth = require('../../utils/auth')
const actions = require('../../utils/redeem')
const config = require('../../config')

// 按科目分组（保持接口返回顺序）
const groupBySubject = (items) =>
  items.reduce((groups, item) => {
    const found = groups.find((g) => g.subject === item.subject)
    if (found) {
      return groups.map((g) => (g === found ? Object.assign({}, g, { items: g.items.concat(item) }) : g))
    }
    return groups.concat({ subject: item.subject, label: item.subjectLabel, items: [item] })
  }, [])

Page({
  data: { loading: true, all: [], levels: [], levelId: '', groups: [], lead: false, schoolName: '', phone: '', sent: false },

  onLoad(query) {
    this.params = query
    if (query.title) wx.setNavigationBarTitle({ title: decodeURIComponent(query.title) })
    if (query.lead) this.setData({ lead: true, loading: false })
  },

  onShow() {
    if (!this.data.lead) this.load()
  },

  async load() {
    const { schoolId, knowledgePointId, stage, subject, semesterId, examTypeId } = this.params
    try {
      await auth.currentUser()
      const rows = await api.get('/api/mp/materials', {
        schoolId, knowledgePointId, stage, subject, semesterId, examTypeId
      })
      const all = config.practiceEnabled ? rows : rows.filter((m) => !m.isPractice)
      const levels = all.reduce(
        (list, m) => (list.some((l) => l.id === m.levelId) ? list : list.concat({ id: m.levelId, name: m.levelName })),
        []
      )
      const levelId = levels.some((l) => l.id === this.data.levelId) ? this.data.levelId : (levels[0] || {}).id || ''
      const guest = auth.getGuest()
      this.setData({ loading: false, all, levels, schoolName: all.length || !guest ? '' : guest.name })
      this.show(levelId)
    } catch (error) {
      this.setData({ loading: false })
      api.toast(error)
    }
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
