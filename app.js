const { getStorage, setStorage } = require('./utils/storage')

App({
  globalData: {
    userInfo:    null,
    token:       '',
    baseUrl:     'http://192.168.4.14:25479',  // 使用新端口
    unreadCount: 0,
    hasPending:  false,
    contacts:    []  // 全局通讯录数据
  },

  onLaunch() {
    const token    = getStorage('token')
    const userInfo = getStorage('userInfo')
    if (token) {
      this.globalData.token    = token
      this.globalData.userInfo = userInfo
    }
  },

  checkLogin() {
    if (!this.globalData.token) {
      wx.reLaunch({ url: '/pages/auth/login' })
      return false
    }
    return true
  },

  updateTabBarBadge(unread, hasPending) {
    this.globalData.unreadCount = unread    || 0
    this.globalData.hasPending  = hasPending || false
    const pages = getCurrentPages()
    pages.forEach(page => {
      if (page.getTabBar) {
        const tb = page.getTabBar()
        if (tb && tb.refreshBadges) tb.refreshBadges()
      }
    })
  }
})