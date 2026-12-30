// 批量下载：逐个文件依次打开
const api = require('../../utils/request')
const files = require('../../utils/file')
const actions = require('../../utils/redeem')

Page({
  data: { list: [], next: 0, busy: false },

  onLoad(query) {
    const list = JSON.parse(decodeURIComponent(query.list || '%5B%5D'))
    this.cache = {}
    this.setData({ list: list.map((m) => Object.assign({}, m, { status: m.practice ? '在线练习' : '待下载', audio: false, ready: false })) })
    // 第一份是练习时不自动跳走，让用户先看到清单
    if (list.length && !list[0].practice) this.open(0)
  },

  onUnload() {
    files.stopAudio()
  },

  mark(index, change) {
    this.setData({ list: this.data.list.map((m, i) => (i === index ? Object.assign({}, m, change) : m)) })
  },

  async open(index) {
    const item = this.data.list[index]
    if (!item || this.data.busy) return
    if (item.practice) {
      this.setData({ next: Math.max(this.data.next, Number(index) + 1) })
      return actions.openPractice(item.id)
    }
    this.setData({ busy: true })
    this.mark(index, { status: '下载中…' })
    try {
      const file = this.cache[item.id] || (await files.fetchFile(item.id))
      this.cache[item.id] = file
      const audio = files.isAudio(file.ext)
      this.mark(index, { status: '已下载', ready: true, audio })
      this.setData({ next: Math.max(this.data.next, index + 1) })
      if (audio) files.playAudio(file)
      else await files.openDocument(file)
    } catch (error) {
      this.mark(index, { status: '失败，可重试' })
      api.toast(error)
    } finally {
      this.setData({ busy: false })
    }
  },

  tapOpen(e) {
    this.open(e.currentTarget.dataset.index)
  },

  openNext() {
    this.open(this.data.next)
  },

  share(e) {
    const file = this.cache[this.data.list[e.currentTarget.dataset.index].id]
    if (file) files.share(file)
  }
})
