const api = require('../../api/index')
const { setStorage } = require('../../utils/storage')
const ws  = require('../../utils/ws')
const app = getApp()
const ErrorHandler = require('../../utils/errorHandler')

Page({
  data: { form: { username: '', password: '' }, loading: false },

  onInput(e) {
    this.setData({ [`form.${e.currentTarget.dataset.key}`]: e.detail.value })
  },

  async handleLogin() {
    const { username, password } = this.data.form
    if (!username || !password) return wx.showToast({ title: '请填写完整', icon: 'none' })
    this.setData({ loading: true })
    try {
      let res = await api.login(username, password)
      let msg = res.msg
      const { token, userInfo } = res.data
      app.globalData.token    = token
      app.globalData.userInfo = userInfo
      setStorage('token',    token)
      setStorage('userInfo', userInfo)
      ws.connect()
      wx.switchTab({ url: '/pages/chat/index' })
      if(res.code==500) return wx.showToast({ title: '登录失败: '+msg})
      else return wx.showToast({ title: '登录成功'})
    } catch(e) {
      ErrorHandler.handleApiError('账号或密码错误','登录失败')
    }
    this.setData({ loading: false })
  },

  goRegister() { wx.navigateTo({ url: '/pages/auth/register' }) }
})
