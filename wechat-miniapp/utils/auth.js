// 登录状态与游客所选学校
const api = require('./request')

const GUEST = 'mfb_guest'
let regToken = ''

const wxCode = () =>
  new Promise((resolve, reject) => {
    wx.login({
      success: (res) => (res.code ? resolve(res.code) : reject(new Error('微信登录失败'))),
      fail: () => reject(new Error('微信登录失败'))
    })
  })

const save = (session) => {
  wx.setStorageSync(api.TOKEN, session.token)
  return session.user
}

// 返回用户信息；未注册返回 null
async function login() {
  const result = await api.post('/api/mp/auth/login', { code: await wxCode() })
  if (result.registered) return save(result)
  regToken = result.regToken
  wx.removeStorageSync(api.TOKEN)
  return null
}

async function register(form) {
  // 每次都重新登录取新的注册凭证（旧凭证 10 分钟过期）；已注册则直接返回
  const existing = await login()
  if (existing) return existing
  return save(await api.post('/api/mp/auth/register', Object.assign({ regToken }, form)))
}

async function currentUser() {
  if (!wx.getStorageSync(api.TOKEN)) return login()
  try {
    return await api.get('/api/mp/me')
  } catch (error) {
    if (error.status === 401) return login()
    throw error
  }
}

// 需要登录的动作调用它：未注册则跳注册页
async function requireLogin() {
  const user = await currentUser()
  if (!user) wx.navigateTo({ url: '/pages/register/register' })
  return user
}

module.exports = {
  wxCode,
  login,
  register,
  currentUser,
  requireLogin,
  getGuest: () => wx.getStorageSync(GUEST) || null,
  setGuest: (guest) => wx.setStorageSync(GUEST, guest)
}
