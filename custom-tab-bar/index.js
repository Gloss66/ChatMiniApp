const app = getApp()
const ErrorHandler = require('../utils/errorHandler')

Component({
  data: {
    selected: 0,
    safeBottom: 0,
    list: [
      { text: '信息', pagePath: 'pages/chat/index', iconPath: '/assets/icons/chat.png', iconPathSelected: '/assets/icons/chat_on.png', badge: 0 },
      { text: '购物', pagePath: 'pages/shop/index', iconPath: '/assets/icons/shop.png', iconPathSelected: '/assets/icons/shop_on.png' },
      { text: '发现', pagePath: 'pages/forum/index', iconPath: '/assets/icons/forum.png', iconPathSelected: '/assets/icons/forum_on.png' },
      { text: '我',   pagePath: 'pages/mine/index', iconPath: '/assets/icons/mine.png', iconPathSelected: '/assets/icons/mine_on.png' }
    ]
  },

  lifetimes: {
    attached() {
      // 用新 API 替代废弃的 wx.getSystemInfoSync
      try {
        const windowInfo = wx.getWindowInfo()
        const safeBottom = windowInfo.screenHeight - windowInfo.safeArea.bottom
        this.setData({ safeBottom })
      } catch(e) {
        ErrorHandler.logError('获取窗口信息', e)
        // 兜底：旧版基础库
        try {
          const info = wx.getSystemInfoSync()
          const safeBottom = info.screenHeight - info.safeArea.bottom
          this.setData({ safeBottom })
        } catch(e2) {
          ErrorHandler.logError('获取系统信息(兜底)', e2)
        }
      }
    }
  },

  pageLifetimes: {
    show() {
      this.refreshBadges()
    }
  },

  methods: {
    switchTab(e) {
      const { path, index } = e.currentTarget.dataset
      if (index === this.data.selected) return
      this.setData({ selected: index })
      wx.switchTab({ url: '/' + path })
    },

    refreshBadges() {
      const unread = app.globalData.unreadCount || 0
      const list = this.data.list.map((item, i) => {
        if (i === 0) return { ...item, badge: unread }
        return item
      })
      this.setData({ list })
    },

    setTabBadge(index, badge) {
      const list = [...this.data.list]
      list[index] = { ...list[index], badge }
      this.setData({ list })
    },

    setTabDot(index, dot) {
      const list = [...this.data.list]
      list[index] = { ...list[index], dot }
      this.setData({ list })
    }
  }
})
