// 兑换 / 下载 / 加购的唯一入口，列表页、购物车、下载记录都走这里
const api = require('./request')
const auth = require('./auth')
const config = require('../config')

const confirm = (title, content, confirmText) =>
  new Promise((resolve) => {
    wx.showModal({ title, content, confirmText, success: (res) => resolve(res.confirm), fail: () => resolve(false) })
  })

const openPractice = (id) => wx.navigateTo({ url: '/pages/practice/practice?id=' + id })

// 只有一份在线练习时直接进入；其余走逐个打开页
const openQueue = (items) => {
  if (items.length === 1 && items[0].isPractice) return openPractice(items[0].id)
  const list = items.map((m) => ({ id: m.id, title: m.title, practice: m.isPractice }))
  wx.navigateTo({ url: '/pages/queue/queue?list=' + encodeURIComponent(JSON.stringify(list)) })
}

// 兑换（已兑换的不扣钻）后进入逐个下载页；返回是否成功
async function redeemAndDownload(items) {
  try {
    if (!items.length || !(await auth.requireLogin())) return false
    const unpaid = items.filter((m) => !m.owned)
    const cost = unpaid.reduce((sum, m) => sum + m.price, 0)
    if (cost > 0 && !(await confirm('确认兑换', `${unpaid.length} 份资料，共 ${cost} 钻`, '兑换'))) return false
    if (unpaid.length) await api.post('/api/mp/redeem', { ids: unpaid.map((m) => m.id) })
    openQueue(items)
    return true
  } catch (error) {
    if (error.status === 402) {
      const gap = error.data && error.data.shortfall
      const next = config.purchaseEnabled
        ? { text: '去购买', url: '/pages/diamonds/diamonds' }
        : { text: '邀请得钻', url: '/pages/invite/invite' }
      if (await confirm('钻石不足', `还差 ${gap} 钻`, next.text)) wx.navigateTo({ url: next.url })
      return false
    }
    api.toast(error)
    return false
  }
}

async function addToCart(id) {
  try {
    if (!(await auth.requireLogin())) return false
    await api.post('/api/mp/cart', { id })
    wx.showToast({ title: '已加入购物车' })
    return true
  } catch (error) {
    api.toast(error)
    return false
  }
}

module.exports = { redeemAndDownload, addToCart, openQueue, openPractice }
