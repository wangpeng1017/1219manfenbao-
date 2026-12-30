// 章节练习：章总览 + 小节答题（点选项即判对错），作答记录存在本机
const api = require('../../utils/request')
const auth = require('../../utils/auth')
const config = require('../../config')

const LETTERS = ['A', 'B', 'C', 'D']

const storeKey = (id) => 'mfb_practice_' + id

const score = (section, answers) => {
  const done = section.questions.filter((q) => answers[q.no] !== undefined)
  const right = done.filter((q) => answers[q.no] === q.answer).length
  const finished = section.questions.length > 0 && done.length === section.questions.length
  const rate = done.length ? Math.round((right / done.length) * 100) : 0
  const status = !section.questions.length
    ? '待补充'
    : !done.length
      ? '未开始'
      : !finished
        ? `已做 ${done.length}/${section.questions.length}`
        : rate >= section.passRate
          ? `已达标 ${rate}%`
          : `未达标 ${rate}%`
  return { done: done.length, rate, finished, passed: finished && rate >= section.passRate, status }
}

const questionView = (question, answers) => {
  const chosen = answers[question.no]
  const answered = chosen !== undefined
  return Object.assign({}, question, {
    difficulty: '★'.repeat(question.stars),
    answered,
    correct: chosen === question.answer,
    options: question.options.map((text, i) => ({
      letter: LETTERS[i],
      text,
      state: !answered ? '' : i === question.answer ? 'right' : i === chosen ? 'wrong' : ''
    }))
  })
}

Page({
  data: { loading: true, subtitle: '', chapter: null, menu: false, index: -1, sections: [], framework: [], section: null },

  async onLoad(query) {
    if (!config.practiceEnabled) {
      this.setData({ loading: false })
      return api.toast(new Error('暂未开放'))
    }
    this.id = query.id
    this.answers = wx.getStorageSync(storeKey(this.id)) || {}
    try {
      await auth.currentUser()
      const result = await api.get(`/api/mp/materials/${this.id}/practice`)
      this.content = result.content
      wx.setNavigationBarTitle({ title: result.title })
      this.setData({ subtitle: `${result.gradeLabel} · ${result.subjectLabel}` })
      this.show(-1)
    } catch (error) {
      this.setData({ loading: false })
      api.toast(error)
    }
  },

  // index 为 -1 时显示章总览
  show(index) {
    const content = this.content
    const sections = content.sections.map((s) => ({
      no: s.no,
      title: s.title,
      tag: s.tag,
      ready: s.questions.length > 0,
      status: score(s, this.answers).status
    }))
    const framework = content.framework.map((group) => ({
      branch: group.branch,
      nodes: group.nodes.map((node) => {
        const target = sections.findIndex((s) => s.no === node.sectionNo && s.ready)
        return Object.assign({}, node, { target })
      })
    }))
    const current = content.sections[index]
    const section = current
      ? Object.assign({}, current, score(current, this.answers), {
          questions: current.questions.map((q) => questionView(q, this.answers))
        })
      : null
    this.setData({
      loading: false,
      menu: false,
      index,
      sections,
      framework,
      section,
      chapter: {
        title: content.title,
        goal: content.goal,
        passRate: content.passRate,
        abilityCount: content.abilityCount,
        sectionCount: content.sections.length
      }
    })
  },

  go(e) {
    const index = Number(e.currentTarget.dataset.index)
    if (index >= 0 && !this.content.sections[index].questions.length) return
    this.show(index)
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
  },

  toggleMenu() {
    this.setData({ menu: !this.data.menu })
  },

  save() {
    wx.setStorageSync(storeKey(this.id), this.answers)
    this.show(this.data.index)
  },

  answer(e) {
    const { no, option } = e.currentTarget.dataset
    if (this.answers[no] !== undefined) return
    this.answers = Object.assign({}, this.answers, { [no]: Number(option) })
    this.save()
  },

  retry() {
    const current = this.content.sections[this.data.index]
    const own = current.questions.map((q) => q.no)
    this.answers = Object.keys(this.answers)
      .filter((no) => own.indexOf(no) < 0)
      .reduce((acc, no) => Object.assign(acc, { [no]: this.answers[no] }), {})
    this.save()
  }
})
