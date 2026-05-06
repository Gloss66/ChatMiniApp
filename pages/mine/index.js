const { removeStorage } = require('../../utils/storage')
const ws  = require('../../utils/ws')
const app = getApp()
Page({
  data: { userInfo: {} },
  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 })
    }
    this.setData({ userInfo: app.globalData.userInfo || {} })
  },
  goProfile()  { wx.navigateTo({ url: '/pages/mine/profile/index' }) },
  goFavorites(){ wx.navigateTo({ url: '/pages/mine/favorites/index' }) },
  goMyProducts(){ wx.navigateTo({ url: '/pages/mine/my-products/index' }) },
  goOrders(e)  { wx.navigateTo({ url: `/pages/shop/order/index?role=${e.currentTarget.dataset.role}` }) },
  logout() {
    wx.showModal({ title:'退出登录', content:'确认退出？',
      success(res) {
        if (res.confirm) {
          removeStorage('token'); removeStorage('userInfo')
          app.globalData.token = ''; app.globalData.userInfo = null
          ws.disconnect()
          wx.reLaunch({ url: '/pages/auth/login' })
        }
      }
    })
  }
})