const api = require('../../api/index')

Page({
  data: { form: { username:'', nickname:'', password:'' }, loading: false },

  onInput(e) {
    this.setData({ [`form.${e.currentTarget.dataset.key}`]: e.detail.value })
  },

  async handleRegister() {
    const { username, nickname, password } = this.data.form
    if (!username || !nickname || !password) return wx.showToast({ title:'请填写完整', icon:'none' })
    this.setData({ loading: true })
    try {
      await api.register({ username, nickname, password })
      wx.showToast({ title: '注册成功' })
      setTimeout(() => wx.navigateBack(), 1200)
    } catch {}
    this.setData({ loading: false })
  },

  goLogin() { wx.navigateBack() }
})
