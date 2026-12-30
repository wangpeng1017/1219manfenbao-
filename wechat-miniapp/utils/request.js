// 所有后端请求的唯一出口
const config = require('../config')

const TOKEN = 'mfb_token'

function request(method, url, data) {
  const token = wx.getStorageSync(TOKEN)
  return new Promise((resolve, reject) => {
    wx.request({
      url: config.apiUrl + url,
      method,
      data,
      header: token ? { Authorization: 'Bearer ' + token } : {},
      success(res) {
        const body = res.data || {}
        if (body.success) return resolve(body.data)
        if (res.statusCode === 401) wx.removeStorageSync(TOKEN)
        const error = new Error(body.error || '请求失败，请稍后重试')
        error.status = res.statusCode
        error.data = body.data
        reject(error)
      },
      fail: () => reject(new Error('网络异常，请检查后重试'))
    })
  })
}

// GET 的查询参数去掉空值，避免传 "undefined"
const clean = (data) =>
  Object.keys(data || {}).reduce((acc, key) => {
    const value = data[key]
    return value === undefined || value === null || value === '' ? acc : Object.assign(acc, { [key]: value })
  }, {})

const toast = (error) => wx.showToast({ title: error.message || '操作失败', icon: 'none', duration: 2500 })

module.exports = {
  TOKEN,
  toast,
  get: (url, data) => request('GET', url, clean(data)),
  post: (url, data) => request('POST', url, data),
  put: (url, data) => request('PUT', url, data),
  del: (url) => request('DELETE', url)
}
