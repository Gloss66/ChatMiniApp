const api = require('../../../api/index')
Page({
  data: { keyword: '', result: null, searched: false, loading: false },
  onInput(e) { this.setData({ keyword: e.detail.value }) },
  async doSearch() {
    const kw = this.data.keyword.trim()
    if (!kw) return
    wx.showLoading({ title: '搜索中' })
    try {
      const res = await api.searchUser(kw)
      this.setData({ result: res.data || null, searched: true })
    } catch { this.setData({ result: null, searched: true }) }
    wx.hideLoading()
  },
  async applyFriend() {
    const { result } = this.data
    if (!result) return
    this.setData({ loading: true })
    try {
      await api.applyFriend(result.id)
      wx.showToast({ title: '申请已发送' })
      setTimeout(() => wx.navigateBack(), 1200)
    } catch {}
    this.setData({ loading: false })
  }
})
