const auth = require('../../utils/auth')

Page({
  data: { user: null },

  async onShow() {
    const user = await auth.currentUser().catch(() => null)
    this.setData({ user })
  },

  onShareAppMessage() {
    const { user } = this.data
    return {
      title: `${user ? user.gradeLabel : ''}家长都在用的本校学习资料`,
      path: '/pages/home/home' + (user ? '?inviter=' + user.id : '')
    }
  }
})
