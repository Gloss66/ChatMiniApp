const api = require('../../api/index')
const ws  = require('../../utils/ws')
const app = getApp()
const ErrorHandler = require('../../utils/errorHandler')
const Validators = require('../../utils/validators')

Page({
  data: {
    currentTab: 'chat',  // 'chat' | 'contacts'
    currentContactsTab: 'friends',  // 'friends' | 'groups' | 'applications'
    sessions: [], pendingCount: 0, menuVisible: false,
    // 通讯录数据
    contacts: [], groups: [], applications: [],
    contactsLoaded: false,
    friendMenuVisible: false,
    selectedFriend: null
  },

  onLoad() {
    if (!app.globalData.token) return wx.reLaunch({ url: '/pages/auth/login' })
    
    // 检查WebSocket连接状态，避免重复连接
    const state = ws.getState()
    console.log('[聊天列表] onLoad - WebSocket状态:', state)
    
    if (state !== 'connected') {
      console.log('[聊天列表] WebSocket未连接，正在连接...')
      ws.connect()
    } else {
      console.log('[聊天列表] WebSocket已连接，跳过连接')
    }
    
    this.subscribeMessages()
    this.loadContactsData()
    this.loadMyInfo().then(() => {
      this.ensureMyMessageSession()
    })
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 })
    }
    console.log('[onShow] 开始执行')
    this.loadSessions()
    this.ensureMyMessageSession()
    if (!this.data._pendingLoaded) {
      this.loadPending()
    }
    console.log('[onShow] 执行完成，当前会话列表:', this.data.sessions)
  },

  // 订阅WebSocket消息，动态添加会话
  subscribeMessages() {
    const dest = '/user/queue/private'
    this._wsCallback = async (msg) => {
      const isMine = msg.senderId === app.globalData.userInfo?.id
      const otherId = isMine ? msg.toUserId : msg.senderId
      const myId = app.globalData.userInfo?.id

      // 检查是否为错误消息
      if (msg.error === 'NOT_FRIEND') {
        wx.showToast({
          title: msg.message || '你们还不是好友',
          icon: 'none'
        })
        return
      }

      // 如果是自己给自己发的消息，跳过好友关系验证
      if (otherId !== myId) {
        // 验证好友关系
        try {
          const isFriendRes = await api.checkFriend(otherId)
          if (!isFriendRes.data) {
            console.log('收到非好友消息，忽略:', otherId)
            // 不创建会话，不显示通知
            return
          }
        } catch (e) {
          console.error('好友关系验证失败:', e)
          // 验证失败时保守处理，不创建会话
          return
        }
      }

      // 查找是否已存在该会话
      const exists = this.data.sessions.find(s => s.uid === otherId)
      if (!exists) {
        // 从通讯录中查找用户信息
        const friend = this.data.contacts.find(c => c.id === otherId)
        
        // 如果是自己给自己发的消息，使用自己的信息
        let userName, userAvatar
        if (otherId === myId) {
          userName = '我的消息'
          userAvatar = app.globalData.userInfo?.avatar || ''
        } else if (friend) {
          userName = friend.remark || friend.nickname || ('用户' + otherId)
          userAvatar = friend.avatar || ''
        } else {
          return
        }
        
        const newSession = {
          id: 'user_' + otherId,
          uid: otherId,
          type: 'private',
          name: userName,
          avatar: userAvatar,
          preview: msg.type === 1 ? msg.content : (msg.type === 2 ? '[图片]' : '[视频]'),
          time: this.formatTime(msg.createdAt),
          unread: isMine ? 0 : 1
        }
        this.setData({ sessions: [newSession, ...this.data.sessions] })
        this.saveSessions()
      } else {
        // 更新现有会话
        this.updateSession(exists.id, msg, isMine)
      }
    }
    ws.subscribe(dest, this._wsCallback)
  },

  // 格式化时间
  formatTime(timeStr) {
    if (!timeStr) return ''
    const date = new Date(timeStr)
    const now = new Date()
    const diff = now - date
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
    if (date.toDateString() === now.toDateString()) {
      return date.getHours().toString().padStart(2, '0') + ':' + date.getMinutes().toString().padStart(2, '0')
    }
    return (date.getMonth() + 1) + '/' + date.getDate()
  },

  // 更新会话信息
  updateSession(sessionId, msg, isMine) {
    const sessions = this.data.sessions.map(s => {
      if (s.id === sessionId) {
        return {
          ...s,
          preview: msg.type === 1 ? msg.content : (msg.type === 2 ? '[图片]' : '[视频]'),
          time: this.formatTime(msg.createdAt),
          unread: isMine ? 0 : (s.unread || 0) + 1
        }
      }
      return s
    })
    // 将更新的会话移到顶部
    const updated = sessions.find(s => s.id === sessionId)
    const others = sessions.filter(s => s.id !== sessionId)
    this.setData({ sessions: [updated, ...others] })
    this.saveSessions()
  },

  // 从本地存储加载会话列表
  loadSessions() {
    const saved = wx.getStorageSync('chat_sessions') || []
    console.log('[loadSessions] 从本地存储加载的会话:', saved)
    
    // 检查并修复本地存储中的数据
    const myId = app.globalData.userInfo?.id
    let hasMyMessage = false
    
    if (this.data.contacts.length > 0) {
      const updated = saved.map(session => {
        // 检查是否是我的消息会话
        if (session.type === 'private' && session.uid === myId) {
          hasMyMessage = true
          console.log('[loadSessions] 找到"我的消息"会话:', session)
          // 确保名称和预览正确
          if (session.name !== '我的消息' || session.preview !== '点击给自己发消息') {
            console.log('[loadSessions] 修复"我的消息"会话')
            return {
              ...session,
              name: '我的消息',
              preview: '点击给自己发消息',
              avatar: app.globalData.userInfo?.avatar || session.avatar || ''
            }
          }
          return session
        }
        
        // 普通好友会话，从通讯录获取最新信息
        if (session.type === 'private' && session.uid !== myId) {
          const friend = this.data.contacts.find(c => c.id === session.uid)
          if (friend) {
            // 更新名称（优先使用备注，其次昵称）
            const correctName = friend.remark || friend.nickname || ('用户' + session.uid)
            // 更新头像
            const correctAvatar = friend.avatar || session.avatar || ''
            
            // 检查是否需要更新
            if (session.name !== correctName || session.avatar !== correctAvatar) {
              console.log('[loadSessions] 更新好友会话:', session.uid, '旧名称:', session.name, '新名称:', correctName)
              return {
                ...session,
                name: correctName,
                avatar: correctAvatar
              }
            }
          }
        }
        return session
      })
      console.log('[loadSessions] 更新后的会话:', updated)
      console.log('[loadSessions] 是否包含"我的消息":', hasMyMessage)
      this.setData({ sessions: updated })
    } else {
      this.setData({ sessions: saved })
    }
  },

  // 保存会话列表到本地存储
  saveSessions() {
    wx.setStorageSync('chat_sessions', this.data.sessions)
  },

  // 加载我的信息
  async loadMyInfo() {
    try {
      const res = await api.getMe()
      if (res.data) {
        app.globalData.userInfo = res.data
        // 更新"我的消息"会话的头像
        const myId = app.globalData.userInfo?.id
        if (myId) {
          const sessions = this.data.sessions.map(s => {
            if (s.uid === myId) {
              return { ...s, avatar: res.data.avatar || '' }
            }
            return s
          })
          this.setData({ sessions })
          this.saveSessions()
        }
      }
    } catch (e) {
      console.error('加载用户信息失败:', e)
    }
  },

  // 确保"我的消息"会话存在
  ensureMyMessageSession() {
    const myId = app.globalData.userInfo?.id
    if (!myId) {
      console.log('[ensureMyMessageSession] myId 为空，跳过')
      return
    }
    
    console.log('[ensureMyMessageSession] 当前会话列表:', this.data.sessions)
    console.log('[ensureMyMessageSession] myId:', myId)
    
    const exists = this.data.sessions.find(s => s.uid === myId)
    if (!exists) {
      console.log('[ensureMyMessageSession] 创建"我的消息"会话')
      const mySession = {
        id: 'user_' + myId,
        uid: myId,
        type: 'private',
        name: '我的消息',
        avatar: app.globalData.userInfo?.avatar || '',
        preview: '点击给自己发消息',
        time: '',
        unread: 0
      }
      this.setData({ sessions: [mySession, ...this.data.sessions] })
      this.saveSessions()
    } else {
      console.log('[ensureMyMessageSession] "我的消息"会话已存在:', exists)
    }
    
    // 检查所有会话，确保没有错误的"我的消息"标记
    const sessions = this.data.sessions.map(session => {
      if (session.type === 'private' && session.uid === myId) {
        // 这应该是"我的消息"会话
        if (session.name !== '我的消息' || session.preview !== '点击给自己发消息') {
          console.log('[ensureMyMessageSession] 修复错误的"我的消息"会话:', session)
          return {
            ...session,
            name: '我的消息',
            preview: '点击给自己发消息',
            avatar: app.globalData.userInfo?.avatar || session.avatar || ''
          }
        }
      } else if (session.type === 'private' && session.name === '我的消息') {
        // 这不是我的消息会话，但名称错误
        console.log('[ensureMyMessageSession] 修复错误标记的会话:', session)
        return {
          ...session,
          name: session.name === '我的消息' ? ('用户' + session.uid) : session.name,
          preview: session.preview === '点击给自己发消息' ? '点击开始聊天' : session.preview
        }
      }
      return session
    })
    
    // 检查是否有变化
    const hasChanges = JSON.stringify(sessions) !== JSON.stringify(this.data.sessions)
    if (hasChanges) {
      console.log('[ensureMyMessageSession] 会话列表有变化，更新')
      this.setData({ sessions })
      this.saveSessions()
    }
  },

  async loadPending() {
    try {
      const res = await api.getPending()
      this.setData({ pendingCount: (res.data || []).length, _pendingLoaded: true })
    } catch(e) {
      ErrorHandler.logError('加载待处理数', e)
    }
  },

  openChat(e) {
    const { type, uid, gid, name, avatar } = e.currentTarget.dataset
    console.log('[openChat] 点击会话:', { type, uid, gid, name, avatar })
    
    if (type === 'private') {
      const myId = app.globalData.userInfo?.id
      const isMyMessage = uid === myId
      
      const friend = this.data.contacts.find(c => c.id === uid)
      const friendAvatar = friend?.avatar || avatar || ''
      
      const exists = this.data.sessions.find(s => s.uid === uid)
      console.log('[openChat] 是否存在会话:', !!exists, '是否是我的消息:', isMyMessage)
      
      if (!exists) {
        const newSession = {
          id: 'user_' + uid,
          uid: uid,
          type: 'private',
          name: isMyMessage ? '我的消息' : name,
          avatar: isMyMessage ? (app.globalData.userInfo?.avatar || '') : friendAvatar,
          preview: isMyMessage ? '点击给自己发消息' : '点击开始聊天',
          time: '',
          unread: 0
        }
        console.log('[openChat] 创建新会话:', newSession)
        this.setData({ sessions: [newSession, ...this.data.sessions] })
        this.saveSessions()
      } else {
        // 如果是我的消息会话，不要修改名称和预览
        if (!isMyMessage) {
          if (friendAvatar && !exists.avatar) {
            exists.avatar = friendAvatar
            this.saveSessions()
          }
        }
      }
      wx.navigateTo({ url: '/pages/chat/detail/index?type=private&uid=' + uid + '&name=' + encodeURIComponent(name) })
    } else {
      const exists = this.data.sessions.find(s => s.gid === gid)
      if (!exists) {
        const newSession = {
          id: 'group_' + gid,
          gid: gid,
          type: 'group',
          name: name,
          avatar: avatar || '',
          preview: '群聊',
          time: '',
          unread: 0
        }
        this.setData({ sessions: [newSession, ...this.data.sessions] })
        this.saveSessions()
      }
      wx.navigateTo({ url: '/pages/chat/detail/index?type=group&gid=' + gid + '&name=' + encodeURIComponent(name) })
    }
  },

  goSearch()      { wx.navigateTo({ url: '/pages/contacts/search/index' }) },
  goPending()     { this.switchTabToContacts('applications') },
  goCreateGroup() { this.hideMenu(); wx.navigateTo({ url: '/pages/contacts/create-group/index' }) },
  showCreateMenu(){ this.setData({ menuVisible: true }) },
  hideMenu()      { this.setData({ menuVisible: false }) },

  // Tab 切换
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ currentTab: tab })
    if (tab === 'contacts' && !this.data.contactsLoaded) {
      this.loadContactsData()
    }
  },

  switchTabToContacts(subTab) {
    this.setData({ currentTab: 'contacts' })
    this.setData({ currentContactsTab: subTab || 'friends' })
    if (!this.data.contactsLoaded) {
      this.loadContactsData()
    }
  },

  // 通讯录子Tab切换
  switchContactsTab(e) {
    this.setData({ currentContactsTab: e.currentTarget.dataset.tab })
  },

  // 加载通讯录数据
  async loadContactsData() {
    try {
      const [cr, gr, pr] = await Promise.all([
        api.getContacts(), api.getMyGroups(), api.getPending()
      ])
      console.log('[loadContactsData] 原始通讯录数据:', cr.data)
      this.setData({
        contacts: cr.data || [],
        groups:   gr.data || [],
        applications: pr.data || [],
        contactsLoaded: true
      })
      
      // 保存到全局数据，供其他页面使用
      app.globalData.contacts = cr.data || []
      
      // 更新会话列表中缺失的头像和名称
      if (this.data.sessions.length > 0) {
        const updated = this.data.sessions.map(session => {
          if (session.type === 'private' && session.uid !== app.globalData.userInfo?.id) {
            const friend = (cr.data || []).find(c => c.id === session.uid)
            if (friend) {
              const correctName = friend.remark || friend.nickname || ('用户' + session.uid)
              const correctAvatar = friend.avatar || session.avatar || ''
              console.log('[loadContactsData] 更新会话:', session.uid, '旧名称:', session.name, '新名称:', correctName)
              return { ...session, name: correctName, avatar: correctAvatar }
            }
          }
          return session
        })
        this.setData({ sessions: updated })
        this.saveSessions()
      }
    } catch(e) {
      ErrorHandler.logError('加载通讯录', e)
    }
  },

  // 打开私聊
  openPrivateChat(e) {
    const { id, nickname, remark, avatar } = e.currentTarget.dataset
    console.log('[openPrivateChat] 接收到的数据:', { id, nickname, remark, avatar })
    const name = remark || nickname || ('用户' + id)
    console.log('[openPrivateChat] 计算后的名称:', name)

    // 查找或创建私聊会话
    const exists = this.data.sessions.find(s => s.uid === id)
    if (!exists) {
      const newSession = {
        id: 'user_' + id,
        uid: id,
        type: 'private',
        name: name,
        avatar: avatar || '',
        preview: '点击开始聊天',
        time: '',
        unread: 0
      }
      this.setData({ sessions: [newSession, ...this.data.sessions] })
      this.saveSessions()
    }

    wx.navigateTo({ url: '/pages/chat/detail/index?type=private&uid=' + id + '&name=' + encodeURIComponent(name) })
  },

  // 打开群聊
  openGroupChat(e) {
    const { id, name, avatar } = e.currentTarget.dataset

    // 查找或创建群聊会话
    const exists = this.data.sessions.find(s => s.gid === id)
    if (!exists) {
      const newSession = {
        id: 'group_' + id,
        gid: id,
        type: 'group',
        name: name,
        avatar: avatar || '',
        preview: '群聊',
        time: '',
        unread: 0
      }
      this.setData({ sessions: [newSession, ...this.data.sessions] })
      this.saveSessions()
    }

    wx.navigateTo({ url: '/pages/chat/detail/index?type=group&gid=' + id + '&name=' + encodeURIComponent(name) })
  },

  // 处理好友申请
  async handleApply(e) {
    const { id, action } = e.currentTarget.dataset
    try {
      await api.handleApply(Validators.validateId(id, '好友申请ID'), Validators.safeInt(action))
      wx.showToast({ title: action == 1 ? '已同意' : '已拒绝' })
      this.loadContactsData()
      this.loadPending()
    } catch(e) {
      ErrorHandler.handleApiError(e, '处理好友申请')
    }
  },

  // 显示好友菜单
  showFriendMenu(e) {
    const { id, nickname, remark } = e.currentTarget.dataset
    this.setData({ selectedFriend: { id, nickname, remark }, friendMenuVisible: true })
  },

  hideFriendMenu() { this.setData({ friendMenuVisible: false }) },

  // 修改备注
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
            this.loadContactsData()
          } catch(e) {
            ErrorHandler.handleApiError(e, '修改备注')
          }
        }
      }
    })
    this.hideFriendMenu()
  },

  // 删除好友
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
            // 同时删除对应的会话
            const sessions = this.data.sessions.filter(s => s.uid !== friend.id)
            this.setData({ sessions })
            this.saveSessions()
            this.loadContactsData()
          } catch(e) {
            ErrorHandler.handleApiError(e, '删除好友')
          }
        }
      }
    })
    this.hideFriendMenu()
  },

  onUnload() {
    if (this._wsCallback) {
      ws.unsubscribe('/user/queue/private', this._wsCallback)
    }
  }
})