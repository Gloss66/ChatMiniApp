const api = require('../../../api/index')
const ws  = require('../../../utils/ws')
const app = getApp()
const Validators = require('../../../utils/validators')
const Constants = require('../../../utils/constants')
const ErrorHandler = require('../../../utils/errorHandler')

Page({
  data: {
    chatType: 'private',
    uid: null, gid: null, name: '',
    messages: [], page: 1,
    inputText: '', scrollId: 'msg-bottom',
    myAvatar: '', myId: null,
    ctxMenu: { visible: false, x: 0, y: 0 },
    currentMsg: null,
    favoritedMessageIds: [],  // 已收藏消息ID集合
    contactAvatar: '',       // 私聊对方头像
    groupMembers: {}          // 群组成员信息映射 {userId: {avatar, nickname}}
  },

  onLoad(q) {
    console.log('[聊天详情] onLoad被调用')
    console.log('[聊天详情] 当前WebSocket状态:', ws.getState())

    try {
      // 验证类型参数
      const validTypes = ['private', 'group']
      const type = validTypes.includes(q.type) ? q.type : 'private'

      // 安全的ID转换
      const uid = Validators.safeInt(q.uid, null)
      const gid = Validators.safeInt(q.gid, null)
      const name = q.name ? decodeURIComponent(q.name) : ''

      // 验证至少有一个有效ID
      if (!uid && !gid) {
        throw new Error('缺少必要参数：uid或gid')
      }

      // 私聊必须有uid，群聊必须有gid
      if (type === 'private' && !uid) {
        throw new Error('私聊必须提供uid参数')
      }
      if (type === 'group' && !gid) {
        throw new Error('群聊必须提供gid参数')
      }

      // 私聊需要验证好友关系
      if (type === 'private' && uid) {
        this.validateFriendship(uid).then(() => {
          this.initChat(type, uid, gid, name)
        }).catch(error => {
          ErrorHandler.logError('好友关系验证', error)
          wx.showModal({
            title: '无法聊天',
            content: error.message || '你们还不是好友，请先添加好友',
            showCancel: false,
            success: () => { wx.navigateBack() }
          })
        })
      } else {
        this.initChat(type, uid, gid, name)
      }
    } catch (error) {
      ErrorHandler.logError('参数验证', error)
      wx.showToast({
        title: error.message || '参数错误',
        icon: 'none'
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }
  },

  onUnload() {
    console.log('[聊天详情] onUnload被调用，取消订阅')
    if (this._wsCallback) {
      const dest = this.data.chatType === 'group'
        ? '/topic/group/' + this.data.gid
        : '/user/queue/private'
      ws.unsubscribe(dest, this._wsCallback)
      console.log('[聊天详情] 已取消订阅:', dest)
    }
  },

  onShow() {
    console.log('[聊天详情] onShow被调用')
    console.log('[聊天详情] 当前对话信息:', {
      chatType: this.data.chatType,
      uid: this.data.uid,
      gid: this.data.gid,
      name: this.data.name
    })
    
    // 检查UID是否为null，如果是null，说明initChat还没完成，不重新订阅
    if (this.data.chatType === 'private' && !this.data.uid) {
      console.log('[聊天详情] UID为null，initChat还没完成，跳过重新订阅')
      return
    }
    
    // 检查WebSocket连接状态，如果断开了，重新订阅
    const state = ws.getState()
    console.log('[聊天详情] onShow - WebSocket状态:', state)
    
    if (state === 'connected') {
      // 已连接，先取消旧订阅，再重新订阅
      console.log('[聊天详情] WebSocket已连接，重新订阅')
      if (this._wsCallback) {
        const dest = this.data.chatType === 'group'
          ? '/topic/group/' + this.data.gid
          : '/user/queue/private'
        ws.unsubscribe(dest, this._wsCallback)
        console.log('[聊天详情] 已取消旧订阅:', dest)
      }
      this.subscribeWS()
    } else {
      // 未连接，等待连接后订阅
      console.log('[聊天详情] WebSocket未连接，等待连接后订阅')
      const checkInterval = setInterval(() => {
        const currentState = ws.getState()
        if (currentState === 'connected') {
          clearInterval(checkInterval)
          console.log('[聊天详情] 连接成功，重新订阅')
          this.subscribeWS()
        }
      }, 500)
      
      // 10秒后超时
      setTimeout(() => {
        clearInterval(checkInterval)
      }, 10000)
    }
  },

  // 验证好友关系
  async validateFriendship(uid) {
    const myId = app.globalData.userInfo?.id
    
    // 如果是自己给自己发消息，跳过好友关系验证
    if (uid === myId) {
      return
    }
    
    try {
      const res = await api.checkFriend(uid)
      if (!res.data) {
        throw new Error('你们还不是好友，请先添加好友')
      }
    } catch (e) {
      if (e.message && e.message.includes('好友')) {
        throw e
      }
      throw new Error('好友关系验证失败，请稍后重试')
    }
  },

  // 加载联系人信息
  async loadContactInfo(uid) {
    try {
      // 从通讯录中查找对方信息
      const contacts = app.globalData.contacts || []
      const contact = contacts.find(c => c.id === uid)
      
      if (contact && contact.avatar) {
        this.setData({ contactAvatar: contact.avatar })
        console.log('[loadContactInfo] 从通讯录找到联系人头像:', contact.avatar)
      } else {
        // 如果通讯录中没有，尝试搜索用户
        try {
          const searchRes = await api.searchUser(uid.toString())
          if (searchRes.data && searchRes.data.avatar) {
            this.setData({ contactAvatar: searchRes.data.avatar })
            console.log('[loadContactInfo] 从搜索找到用户头像:', searchRes.data.avatar)
          }
        } catch (e) {
          console.log('[loadContactInfo] 搜索用户失败:', e)
        }
      }
    } catch (e) {
      console.error('[loadContactInfo] 加载联系人信息失败:', e)
    }
  },

  // 加载群组成员信息
  async loadGroupMembers(gid) {
    try {
      console.log('[loadGroupMembers] 开始加载群组成员, gid:', gid)
      const res = await api.getGroupMembers(gid)
      console.log('[loadGroupMembers] API返回数据:', res)
      console.log('[loadGroupMembers] res.data:', res.data)
      
      if (res.data && Array.isArray(res.data)) {
        // 将成员列表转换为以userId为key的映射对象
        const membersMap = {}
        res.data.forEach(member => {
          console.log('[loadGroupMembers] 处理成员:', member)
          // 后端返回的字段是 user_id
          const userId = member.user_id
          const avatar = member.avatar
          const nickname = member.nickname || member.username || member.name
          
          if (userId) {
            membersMap[userId] = {
              avatar: avatar,
              nickname: nickname
            }
            console.log('[loadGroupMembers] 添加成员映射:', userId, '->', membersMap[userId])
          }
        })
        this.setData({ groupMembers: membersMap })
        console.log('[loadGroupMembers] 最终成员映射:', membersMap)
      } else {
        console.log('[loadGroupMembers] 返回数据格式不正确或为空')
      }
    } catch (e) {
      console.error('[loadGroupMembers] 加载群组成员信息失败:', e)
    }
  },

  // 初始化聊天
  async initChat(type, uid, gid, name) {
    // 获取最新的用户信息
    try {
      const res = await api.getMe()
      if (res.data) {
        app.globalData.userInfo = res.data
      }
    } catch (e) {
      console.error('获取用户信息失败:', e)
    }
    
    const userInfo = app.globalData.userInfo || {}
    this.setData({
      chatType: type, uid, gid, name,
      myAvatar: userInfo.avatar || '',
      myId:     userInfo.id
    })
    
    // 如果是私聊，加载对方信息
    if (type === 'private' && uid) {
      await this.loadContactInfo(uid)
    }
    
    // 如果是群聊，加载群组成员信息
    if (type === 'group' && gid) {
      await this.loadGroupMembers(gid)
    }
    
    wx.setNavigationBarTitle({ title: name || '聊天' })
    this.loadHistory()
    this.loadFavoritedMessages()  // 加载收藏状态
    this.subscribeWS()
    if (type === 'private' && uid) api.markRead(uid).catch((e) => {
      console.error('标记已读', e)
      ErrorHandler.logError('标记已读', e)
    })
  },

  subscribeWS() {
    const { chatType, gid, uid } = this.data
    const dest = chatType === 'group'
      ? '/topic/group/' + gid
      : '/user/queue/private'
    
    console.log('[subscribeWS] ========== 开始订阅 ==========')
    console.log('[subscribeWS] 目标destination:', dest)
    console.log('[subscribeWS] chatType:', chatType, 'uid:', uid, 'gid:', gid)
    console.log('[subscribeWS] myId:', this.data.myId)
    
    this._wsCallback = (msg) => {
      console.log('[subscribeWS] ========== 收到消息 ==========')
      console.log('[subscribeWS] 消息内容:', msg)
      console.log('[subscribeWS] chatType:', chatType, 'uid:', uid, 'gid:', gid)
      console.log('[subscribeWS] msg.senderId:', msg.senderId, 'msg.toUserId:', msg.toUserId)
      console.log('[subscribeWS] myId:', this.data.myId)
      
      const isMine = msg.senderId === this.data.myId
      
      if (chatType === 'private') {
        const other = this.data.uid
        console.log('[subscribeWS] 私聊过滤: other=', other, 'isMine=', isMine)
        
        // 只显示与当前对话相关的消息
        // 1. 对方发送给我的消息：senderId === other && toUserId === myId
        // 2. 我发送给对方的消息：senderId === myId && toUserId === other
        // 3. 我自己发的消息：isMine === true
        
        // 过滤掉不相关的消息
        if (!isMine && msg.senderId !== other) {
          console.log('[subscribeWS] 消息被过滤，不是当前对话的人发的')
          return
        }
        
        // 过滤掉不是发给当前用户的消息
        if (!isMine && msg.toUserId !== this.data.myId) {
          console.log('[subscribeWS] 消息被过滤，不是发给当前用户的')
          return
        }
      }
      
      console.log('[subscribeWS] 消息通过过滤，添加到列表')
      this.setData({
        messages: [...this.data.messages, this.buildMsg(msg, isMine)],
        scrollId: 'msg-bottom'
      })
    }
    
    // 检查WebSocket连接状态
    const state = ws.getState()
    console.log('[subscribeWS] WebSocket状态:', state)
    
    if (state === 'connected') {
      // 已连接，直接订阅
      const subId = ws.subscribe(dest, this._wsCallback)
      console.log('[subscribeWS] 已订阅:', dest, '订阅ID:', subId)
      
      // 测试：发送一个测试消息，看看WebSocket是否正常工作
      console.log('[subscribeWS] 发送测试消息到后端')
      ws.sendPrivate(this.data.uid || 0, { type: 0, content: 'TEST_MESSAGE' })
    } else {
      // 未连接，等待连接成功后订阅
      console.log('[subscribeWS] WebSocket未连接，等待连接...')
      const checkInterval = setInterval(() => {
        const currentState = ws.getState()
        console.log('[subscribeWS] 检查连接状态:', currentState)
        if (currentState === 'connected') {
          clearInterval(checkInterval)
          const subId = ws.subscribe(dest, this._wsCallback)
          console.log('[subscribeWS] 连接成功，已订阅:', dest, '订阅ID:', subId)
          
          // 测试：发送一个测试消息，看看WebSocket是否正常工作
          console.log('[subscribeWS] 发送测试消息到后端')
          ws.sendPrivate(this.data.uid || 0, { type: 0, content: 'TEST_MESSAGE' })
        }
      }, 500)
      
      // 10秒后超时
      setTimeout(() => {
        clearInterval(checkInterval)
        console.log('[subscribeWS] 订阅超时')
      }, 10000)
    }
  },

  async loadHistory() {
    const { chatType, uid, gid, page } = this.data
    try {
      const res = chatType === 'group'
        ? await api.getGroupHistory(gid, page)
        : await api.getPrivateHistory(uid, page)
      console.log('[loadHistory] 原始消息数据:', res.data)
      const myId = this.data.myId
      const msgs = (res.data || []).reverse().map(m => this.buildMsg(m, m.senderId === myId))
      this.setData({ messages: msgs, scrollId: 'msg-bottom' })
    } catch(e) {
      console.error('加载历史消息', e)
      ErrorHandler.logError('加载历史消息', e)
    }
  },

  buildMsg(m, isMine) {
    let senderAvatar = ''
    let senderName = ''
    
    if (isMine) {
      senderAvatar = this.data.myAvatar
      senderName = '我'
    } else {
      if (m.senderAvatar) {
        senderAvatar = m.senderAvatar
      }
      if (m.senderName) {
        senderName = m.senderName
      }
      
      if (this.data.chatType === 'group') {
        const memberInfo = this.data.groupMembers[m.senderId]
        
        if (memberInfo) {
          if (!senderAvatar && memberInfo.avatar) {
            senderAvatar = memberInfo.avatar
          }
          if (!senderName && memberInfo.nickname) {
            senderName = memberInfo.nickname
          }
        }
      } else {
        if (!senderAvatar && this.data.contactAvatar) {
          senderAvatar = this.data.contactAvatar
        }
      }
      
      if (!senderName) {
        senderName = '用户' + m.senderId
      }
    }
    
    return {
      ...m, isMine,
      senderName:   senderName,
      senderAvatar: senderAvatar,
      isFavorited:  this.data.favoritedMessageIds.includes(m.id)
    }
  },

  // 加载已收藏消息列表
  async loadFavoritedMessages() {
    try {
      const res = await api.getFavoritedMessageIds()
      this.setData({
        favoritedMessageIds: res.data || []
      })
      // 更新当前消息列表的收藏状态
      const messages = this.data.messages.map(msg => ({
        ...msg,
        isFavorited: (res.data || []).includes(msg.id)
      }))
      this.setData({ messages })
    } catch(e) {
      console.error('加载收藏状态失败', e)
    }
  },

  async loadMore() {
    const { chatType, uid, gid, page } = this.data
    const nextPage = page + 1
    try {
      const res = chatType === 'group'
        ? await api.getGroupHistory(gid, nextPage)
        : await api.getPrivateHistory(uid, nextPage)
      const myId = this.data.myId
      const older = (res.data || []).reverse().map(m => this.buildMsg(m, m.senderId === myId))
      this.setData({ messages: [...older, ...this.data.messages], page: nextPage })
    } catch(e) {
      console.error('加载更多消息', e)
      ErrorHandler.logError('加载更多消息', e)
    }
    wx.stopPullDownRefresh()
  },

  onInputChange(e) { this.setData({ inputText: e.detail.value }) },

  sendText() {
    const text = this.data.inputText.trim()
    if (!text) return

    console.log('[发送消息] 内容:', text)
    console.log('[发送消息] WebSocket状态:', ws.getState())
    console.log('[发送消息] 聊天类型:', this.data.chatType)
    console.log('[发送消息] UID:', this.data.uid, 'GID:', this.data.gid)

    // 立即显示发送的消息（乐观UI）
    const tempMsg = {
      id: Date.now(),
      isMine: true,
      senderId: this.data.myId,
      senderName: '我',
      senderAvatar: this.data.myAvatar,
      type: Constants.MESSAGE_TYPE.TEXT,
      content: text,
      createdAt: new Date().toISOString()
    }
    this.setData({
      messages: [...this.data.messages, tempMsg],
      scrollId: 'msg-bottom'
    })

    this.dispatch({ type: Constants.MESSAGE_TYPE.TEXT, content: text })
    this.setData({ inputText: '' })

    // 延迟刷新以获取服务器返回的完整消息（包含正确的ID）
    setTimeout(() => {
      this.loadHistory()
    }, 1000)
  },

  chooseImage() {
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'],
      success: async (res) => {
        wx.showLoading({ title: '上传中' })
        try {
          // 立即显示发送的图片（乐观UI）
          const tempMsg = {
            id: Date.now(),
            isMine: true,
            senderId: this.data.myId,
            senderName: '我',
            senderAvatar: this.data.myAvatar,
            type: Constants.MESSAGE_TYPE.IMAGE,
            content: '',
            fileUrl: res.tempFiles[0].tempFilePath,
            createdAt: new Date().toISOString()
          }
          this.setData({
            messages: [...this.data.messages, tempMsg],
            scrollId: 'msg-bottom'
          })
          
          const up = await api.uploadImage(res.tempFiles[0].tempFilePath)
          this.dispatch({ type: Constants.MESSAGE_TYPE.IMAGE, fileUrl: up.data })
          
          // 延迟刷新以获取服务器返回的完整消息（包含正确的ID）
          setTimeout(() => {
            this.loadHistory()
          }, 1000)
        } catch(e) {
          ErrorHandler.handleUploadError(e)
        }
        wx.hideLoading()
      }
    })
  },

  chooseVideo() {
    wx.chooseMedia({
      count: 1, mediaType: ['video'], sourceType: ['album', 'camera'],
      success: async (res) => {
        wx.showLoading({ title: '上传中' })
        try {
          // 立即显示发送的视频（乐观UI）
          const tempMsg = {
            id: Date.now(),
            isMine: true,
            senderId: this.data.myId,
            senderName: '我',
            senderAvatar: this.data.myAvatar,
            type: Constants.MESSAGE_TYPE.VIDEO,
            content: '',
            fileUrl: res.tempFiles[0].tempFilePath,
            createdAt: new Date().toISOString()
          }
          this.setData({
            messages: [...this.data.messages, tempMsg],
            scrollId: 'msg-bottom'
          })
          
          const up = await api.uploadPostVideo(res.tempFiles[0].tempFilePath)
          this.dispatch({ type: Constants.MESSAGE_TYPE.VIDEO, fileUrl: up.data })
          
          // 延迟刷新以获取服务器返回的完整消息（包含正确的ID）
          setTimeout(() => {
            this.loadHistory()
          }, 1000)
        } catch(e) {
          ErrorHandler.handleUploadError(e)
        }
        wx.hideLoading()
      }
    })
  },

  dispatch(msg) {
    const { chatType, uid, gid } = this.data
    console.log('[dispatch] 聊天类型:', chatType, '目标UID:', uid, '目标GID:', gid)
    console.log('[dispatch] 消息内容:', msg)

    if (chatType === 'group') {
      console.log('[dispatch] 发送群聊消息')
      ws.sendGroup(gid, msg)
    } else {
      console.log('[dispatch] 发送私聊消息')
      ws.sendPrivate(uid, msg)
    }
  },

  previewImg(e) {
    wx.previewImage({ urls: [e.currentTarget.dataset.url], current: e.currentTarget.dataset.url })
  },

  onLongPress(e) {
    const touch = e.touches[0]
    this.setData({
      currentMsg: e.currentTarget.dataset.msg,
      ctxMenu: { visible: true, x: touch.clientX, y: touch.clientY }
    })
  },

  hideCtx() { this.setData({ 'ctxMenu.visible': false }) },

  copyMsg() {
    const msg = this.data.currentMsg
    if (msg && msg.content) wx.setClipboardData({ data: msg.content })
    this.hideCtx()
  },

  async collectMsg() {
    const msg = this.data.currentMsg
    if (!msg) return
    try {
      const { chatType, uid, gid } = this.data

      // 构建扩展的收藏请求
      const favData = {
        targetType: Constants.FAVORITE_TYPE.MESSAGE,
        targetId: msg.id,
        chatType: chatType === 'private' ? 1 : 2,
        otherUserId: chatType === 'private' ? uid : null,
        groupId: chatType === 'group' ? gid : null,
        contentPreview: msg.type === 1 ? msg.content :
                       (msg.type === 2 ? '[图片]' : '[视频]'),
        note: '' // 用户可选添加备注
      }

      await api.addFavoriteWithDetail(favData)

      // 更新收藏状态
      const favoritedIds = this.data.favoritedMessageIds
      favoritedIds.push(msg.id)
      this.setData({
        favoritedMessageIds: favoritedIds,
        messages: this.data.messages.map(m =>
          m.id === msg.id ? { ...m, isFavorited: true } : m
        )
      })

      wx.showToast({ title: '已收藏' })
    } catch(e) {
      console.error('收藏消息', e)
      // ErrorHandler.logError('收藏消息', e)
    }
    this.hideCtx()
  }
})