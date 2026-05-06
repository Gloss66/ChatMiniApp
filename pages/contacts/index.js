const api = require('../../api/index')
const ErrorHandler = require('../../utils/errorHandler')
const Validators = require('../../utils/validators')

Page({
  data: {
    tab: 'contacts',
    contacts: [], groups: [], pending: [],
    friendMenuVisible: false,
    selectedFriend: null
  },

  onLoad(q) {
    if (q.tab) this.setData({ tab: q.tab })
  },

  onShow() {
    // 每次显示页面时都重新加载数据，确保显示最新的群聊列表
    this.loadAll()
  },

  async loadAll() {
    try {
      const [cr, gr, pr] = await Promise.all([
        api.getContacts(), api.getMyGroups(), api.getPending()
      ])
      this.setData({
        contacts: cr.data || [],
        groups:   gr.data || [],
        pending:  pr.data || []
      })
    } catch(e) {
      ErrorHandler.logError('加载通讯录', e)
    }
  },

  setTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }) },
  goSearch() { wx.navigateTo({ url: '/pages/contacts/search/index' }) },

  openPrivateChat(e) {
    const { id, nickname, remark } = e.currentTarget.dataset
    const name = remark || nickname || ('用户' + id)
    wx.navigateTo({ url: '/pages/chat/detail/index?type=private&uid=' + id + '&name=' + encodeURIComponent(name) })
  },

  openGroupChat(e) {
    const { id, name } = e.currentTarget.dataset
    wx.navigateTo({ url: '/pages/chat/detail/index?type=group&gid=' + id + '&name=' + encodeURIComponent(name) })
  },

  async handleApply(e) {
    const { id, action } = e.currentTarget.dataset
    try {
      await api.handleApply(Validators.validateId(id, '好友申请ID'), Validators.safeInt(action))
      wx.showToast({ title: action == 1 ? '已同意' : '已拒绝' })
      this.loadAll()
    } catch(e) {
      ErrorHandler.handleApiError(e, '处理好友申请')
    }
  },

  showFriendMenu(e) {
    const { id, nickname, remark } = e.currentTarget.dataset
    this.setData({ selectedFriend: { id, nickname, remark }, friendMenuVisible: true })
  },
  hideFriendMenu() { this.setData({ friendMenuVisible: false }) },

  setRemark() {
    const friend = this.data.selectedFriend
    wx.showModal({
      title: '修改备注', editable: true,
      placeholderText: friend.remark || friend.nickname || '',
      success: async (res) => {
        if (res.confirm && res.content) {
          try {
            await api.updateRemark(friend.id, res.content)
            wx.showToast({ title: '已更新' })
            this.loadAll()
          } catch(e) {
            ErrorHandler.handleApiError(e, '修改备注')
          }
        }
      }
    })
    this.hideFriendMenu()
  },

  confirmDelete() {
    const friend = this.data.selectedFriend
    wx.showModal({
      title: '删除好友',
      content: '确认删除 ' + (friend.nickname || '该好友') + '？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.deleteFriend(friend.id)
            wx.showToast({ title: '已删除' })
            this.loadAll()
          } catch(e) {
            ErrorHandler.handleApiError(e, '删除好友')
          }
        }
      }
    })
    this.hideFriendMenu()
  }
})
