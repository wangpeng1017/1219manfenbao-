const auth = require('./utils/auth')

App({
  globalData: { inviterId: '' },

  onLaunch(options) {
    this.captureInviter(options)
    // 静默登录：老用户直接进入；新用户保持游客，不强制授权
    auth.currentUser().catch(() => {})
  },

  onShow(options) {
    this.captureInviter(options)
  },

  captureInviter(options) {
    const inviter = options && options.query && options.query.inviter
    if (inviter) this.globalData.inviterId = inviter
  }
})
