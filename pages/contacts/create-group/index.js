const api = require('../../../api/index')
const ErrorHandler = require('../../../utils/errorHandler')

Page({
  data: {
    groupName: '',
    friends: [],
    selectedFriends: [],
    searchKeyword: '',
    filteredFriends: []
  },

  onLoad() {
    this.loadFriends()
  },

  async loadFriends() {
    try {
      wx.showLoading({ title: '加载中' })
      const res = await api.getContacts()
      const friends = (res.data || []).map(friend => ({ ...friend, selected: false }))
      this.setData({ friends, filteredFriends: friends })
    } catch (e) {
      ErrorHandler.handleApiError(e, '加载好友列表')
    } finally {
      wx.hideLoading()
    }
  },

  onGroupNameInput(e) {
    this.setData({ groupName: e.detail.value })
  },

  onSearchInput(e) {
    const keyword = e.detail.value.toLowerCase()
    const filtered = this.data.friends.filter(friend => {
      const nickname = (friend.nickname || '').toLowerCase()
      const remark = (friend.remark || '').toLowerCase()
      return nickname.includes(keyword) || remark.includes(keyword)
    })
    this.setData({ searchKeyword: keyword, filteredFriends: filtered })
  },

  toggleFriend(e) {
    const { id } = e.currentTarget.dataset
    const friends = this.data.friends.map(friend => {
      if (friend.id === id) {
        return { ...friend, selected: !friend.selected }
      }
      return friend
    })

    const selectedFriends = friends.filter(f => f.selected)
    const filteredFriends = this.data.filteredFriends.map(friend => {
      const updated = friends.find(f => f.id === friend.id)
      return updated || friend
    })

    this.setData({ friends, filteredFriends, selectedFriends })
  },

  async createGroup() {
    const { groupName, selectedFriends } = this.data

    if (!groupName.trim()) {
      wx.showToast({ title: '请输入群名称', icon: 'none' })
      return
    }

    if (selectedFriends.length === 0) {
      wx.showToast({ title: '请至少选择一个群成员', icon: 'none' })
      return
    }

    try {
      wx.showLoading({ title: '创建中' })
      const memberIds = selectedFriends.map(f => f.id)
      const res = await api.createGroup(groupName.trim(), memberIds)

      wx.hideLoading()
      wx.showToast({ title: '创建成功', icon: 'success' })

      // 获取所有页面栈
      const pages = getCurrentPages()
      const prevPage = pages[pages.length - 2] // 获取上一个页面

      // 如果上一个页面是通讯录页面，刷新其数据
      if (prevPage && prevPage.route === 'pages/contacts/index') {
        prevPage.loadAll()
      }

      // 延迟返回，让用户看到成功提示
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    } catch (e) {
      wx.hideLoading()
      ErrorHandler.handleApiError(e, '创建群聊')
    }
  },

  cancel() {
    wx.navigateBack()
  }
})
