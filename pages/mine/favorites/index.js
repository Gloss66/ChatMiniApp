const api = require('../../../api/index')
const app = getApp()

Page({
  data: { type: 0, list: [], messageFavorites: [], productCache: {}, postCache: {}, groupCache: {}, userCache: {} },
  onLoad(q) { if (q.type) this.setData({ type: parseInt(q.type) }); this.loadFavs() },
  setType(e) { this.setData({ type: parseInt(e.currentTarget.dataset.t), list:[] }); this.loadFavs() },
  async loadFavs() {
    try {
      if (this.data.type === 0) {
        // 全部：加载所有类型的收藏
        const [msgRes, prodRes, postRes] = await Promise.all([
          api.getMessageFavorites(),
          api.getFavorites(2),
          api.getFavorites(3)
        ])
        
        console.log('[收藏夹] 消息收藏数据:', msgRes.data)
        console.log('[收藏夹] 商品收藏数据:', prodRes.data)
        console.log('[收藏夹] 帖子收藏数据:', postRes.data)
        
        // 为商品和帖子加载详细信息
        const productIds = (prodRes.data || []).map(item => item.targetId)
        const postIds = (postRes.data || []).map(item => item.targetId)
        
        // 为群聊消息加载群组信息
        const groupIds = (msgRes.data || [])
          .filter(item => item.chatType === 2 && item.groupId)
          .map(item => item.groupId)
        await this.loadGroupDetails(groupIds)
        
        await this.loadProductDetails(productIds)
        await this.loadPostDetails(postIds)
        
        // 合并所有收藏，添加类型标识
        const allFavorites = [
          ...(msgRes.data || []).map(item => ({ ...item, favType: 1 })),
          ...(prodRes.data || []).map(item => ({ ...item, favType: 2 })),
          ...(postRes.data || []).map(item => ({ ...item, favType: 3 }))
        ]
        
        // 按时间倒序排序
        allFavorites.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        
        console.log('[收藏夹] 合并后的收藏列表:', allFavorites)
        this.setData({ list: allFavorites })
      } else if (this.data.type === 1) {
        // 消息类型：使用新的详情接口
        const res = await api.getMessageFavorites()
        console.log('[收藏夹] 消息收藏数据:', res.data)
        
        // 为群聊消息加载群组信息
        const groupIds = (res.data || [])
          .filter(item => item.chatType === 2 && item.groupId)
          .map(item => item.groupId)
        await this.loadGroupDetails(groupIds)
        
        this.setData({
          messageFavorites: res.data || [],
          list: res.data || []
        })
      } else if (this.data.type === 2) {
        // 商品类型：加载商品详情
        const r = await api.getFavorites(2)
        console.log('[收藏夹] 商品收藏数据:', r.data)
        const productIds = (r.data || []).map(item => item.targetId)
        await this.loadProductDetails(productIds)
        this.setData({ list: r.data || [] })
      } else if (this.data.type === 3) {
        // 帖子类型：加载帖子详情
        const r = await api.getFavorites(3)
        console.log('[收藏夹] 帖子收藏数据:', r.data)
        const postIds = (r.data || []).map(item => item.targetId)
        await this.loadPostDetails(postIds)
        this.setData({ list: r.data || [] })
      }
    } catch(e) {
      console.error('加载收藏失败', e)
    }
  },

  // 加载群组详情
  async loadGroupDetails(groupIds) {
    console.log('[收藏夹] loadGroupDetails 开始, groupIds:', groupIds)
    if (!groupIds || groupIds.length === 0) return
    
    const groupCache = { ...this.data.groupCache }
    
    // 尝试从 globalData 获取群组列表
    let groups = app.globalData.groups || []
    console.log('[收藏夹] loadGroupDetails globalData.groups:', groups)
    
    // 如果 globalData 中没有群组，尝试从 API 获取
    if (groups.length === 0) {
      try {
        const res = await api.getMyGroups()
        groups = res.data || []
        console.log('[收藏夹] loadGroupDetails 从API获取群组列表:', groups)
      } catch (e) {
        console.error('[收藏夹] loadGroupDetails 获取群组列表失败:', e)
        groups = []
      }
    }
    
    for (const groupId of groupIds) {
      console.log('[收藏夹] loadGroupDetails 处理群组, groupId:', groupId)
      if (!groupCache[groupId]) {
        try {
          // 从群组列表中查找群组信息
          const group = groups.find(g => g.id == groupId)
          console.log('[收藏夹] loadGroupDetails 找到的群组:', group)
          
          if (group) {
            groupCache[groupId] = {
              name: group.name || group.groupName || '群聊',
              avatar: group.avatar || ''
            }
            console.log('[收藏夹] loadGroupDetails 群组信息已缓存:', groupCache[groupId])
          } else {
            // 如果群组列表中没有，使用默认值
            groupCache[groupId] = {
              name: '群聊 #' + groupId,
              avatar: ''
            }
            console.log('[收藏夹] loadGroupDetails 群组列表中未找到群组，使用默认值')
          }
        } catch (e) {
          console.error('[加载群组详情失败]', e)
          groupCache[groupId] = {
            name: '群聊 #' + groupId,
            avatar: ''
          }
        }
      } else {
        console.log('[收藏夹] loadGroupDetails 群组已在缓存中:', groupCache[groupId])
      }
    }
    
    console.log('[收藏夹] loadGroupDetails 完成, groupCache:', groupCache)
    this.setData({ groupCache })
  },

  // 加载商品详情
  async loadProductDetails(productIds) {
    if (!productIds || productIds.length === 0) return
    
    const productCache = { ...this.data.productCache }
    
    for (const productId of productIds) {
      if (!productCache[productId]) {
        try {
          const res = await api.getProductDetail(productId)
          const product = res.data || {}
          
          // 处理图片URL
          if (product.images) {
            const images = product.images.split(',').map(img => {
              // 如果是localhost，替换为实际IP
              if (img.includes('localhost')) {
                const baseUrl = app.globalData.baseUrl
                const protocol = baseUrl.includes('https') ? 'https://' : 'http://'
                const host = baseUrl.replace(protocol, '')
                return img.replace('localhost:25479', host)
              }
              // 如果是相对路径，拼接baseUrl
              else if (img.startsWith('/file/')) {
                return app.globalData.baseUrl + img
              }
              // 如果已经是完整URL，直接返回
              return img
            })
            productCache[productId] = {
              ...product,
              images: images.join(',')
            }
          } else {
            productCache[productId] = product
          }
          
          console.log('[收藏夹] 商品详情加载成功:', productCache[productId])
        } catch (e) {
          console.error('[加载商品详情失败]', e)
          productCache[productId] = {}
        }
      }
    }
    
    this.setData({ productCache })
  },

  // 加载帖子详情
  async loadPostDetails(postIds) {
    if (!postIds || postIds.length === 0) return
    
    const postCache = { ...this.data.postCache }
    
    for (const postId of postIds) {
      if (!postCache[postId]) {
        try {
          const res = await api.getPostDetail(postId)
          const post = res.data || {}
          
          // 获取发帖人信息
          const userInfo = await this.getUserInfo(post.userId)
          let authorName = userInfo.nickname
          let authorAvatar = userInfo.avatar
          
          // 处理头像URL（如果是相对路径，拼接baseUrl）
          if (authorAvatar && authorAvatar.startsWith('/file/')) {
            authorAvatar = app.globalData.baseUrl + authorAvatar
          }
          
          postCache[postId] = {
            ...post,
            authorName,
            authorAvatar
          }
          
          console.log('[收藏夹] 帖子详情加载成功:', postCache[postId])
        } catch (e) {
          console.error('[加载帖子详情失败]', e)
          postCache[postId] = {}
        }
      }
    }
    
    this.setData({ postCache })
  },

  // 获取用户信息（带缓存）
  async getUserInfo(userId) {
    console.log('[收藏夹] getUserInfo 开始获取用户信息, userId:', userId)
    
    // 检查缓存
    if (this.data.userCache && this.data.userCache[userId]) {
      console.log('[收藏夹] getUserInfo 从缓存获取:', this.data.userCache[userId])
      return this.data.userCache[userId]
    }
    
    try {
      // 尝试从通讯录中查找
      const contacts = app.globalData.contacts || []
      console.log('[收藏夹] getUserInfo 通讯录中的联系人数量:', contacts.length)
      const contact = contacts.find(c => c.id == userId)
      console.log('[收藏夹] getUserInfo 找到的联系人:', contact)
      
      if (contact) {
        const userInfo = {
          nickname: contact.nickname || contact.remark || contact.username || ('用户' + userId),
          avatar: contact.avatar || ''
        }
        console.log('[收藏夹] getUserInfo 从通讯录获取用户信息:', userInfo)
        // 更新缓存
        if (!this.data.userCache) {
          this.setData({ userCache: {} })
        }
        this.setData({
          userCache: { ...this.data.userCache, [userId]: userInfo }
        })
        return userInfo
      }
      
      // 如果通讯录中没有，尝试从自己的信息中获取（如果是自己发的帖）
      if (userId == app.globalData.userInfo?.id) {
        const myInfo = app.globalData.userInfo
        const userInfo = {
          nickname: myInfo.nickname || myInfo.username || myInfo.name || '我',
          avatar: myInfo.avatar || ''
        }
        console.log('[收藏夹] getUserInfo 从自己的信息获取:', userInfo)
        // 更新缓存
        if (!this.data.userCache) {
          this.setData({ userCache: {} })
        }
        this.setData({
          userCache: { ...this.data.userCache, [userId]: userInfo }
        })
        return userInfo
      }
      
      // 如果都没有，调用API获取用户信息
      console.log('[收藏夹] getUserInfo 通讯录中未找到，尝试通过API获取用户信息')
      try {
        const userRes = await api.getUserInfo(userId)
        console.log('[收藏夹] getUserInfo API返回结果:', userRes)
        
        if (userRes.data) {
          const userInfo = {
            nickname: userRes.data.nickname || userRes.data.username || userRes.data.name || ('用户' + userId),
            avatar: userRes.data.avatar || ''
          }
          console.log('[收藏夹] getUserInfo 从API获取用户信息:', userInfo)
          // 更新缓存
          if (!this.data.userCache) {
            this.setData({ userCache: {} })
          }
          this.setData({
            userCache: { ...this.data.userCache, [userId]: userInfo }
          })
          return userInfo
        }
      } catch (apiErr) {
        console.error('[收藏夹] getUserInfo 调用API失败:', apiErr)
      }
      
      // 如果都没有，返回默认值
      console.log('[收藏夹] getUserInfo 使用默认值')
      return {
        nickname: '用户' + userId,
        avatar: ''
      }
    } catch (e) {
      console.error('[收藏夹] getUserInfo 获取用户信息失败]', e)
      return {
        nickname: '用户' + userId,
        avatar: ''
      }
    }
  },

  // 点击收藏项，跳转到详情页
  goToDetail(e) {
    const { type, item } = e.currentTarget.dataset
    const favType = type === 0 ? item.favType : type

    if (favType == 3) {
      // 帖子，跳转到帖子详情页
      wx.navigateTo({
        url: '/pages/forum/detail/index?id=' + item.targetId
      })
    } else if (favType == 2) {
      // 商品，跳转到商品详情页
      wx.navigateTo({
        url: '/pages/shop/detail/index?id=' + item.targetId
      })
    } else if (favType == 1) {
      // 消息，跳转到聊天详情页
      this.goToChatDetail(item)
    }
  },

  // 跳转到聊天详情页面
  goToChatDetail(msgFav) {
    // 如果没有扩展信息，显示提示
    if (!msgFav.chatType) {
      wx.showToast({
        title: '历史收藏（无详情）',
        icon: 'none'
      })
      return
    }

    const { chatType, otherUserId, groupId, messageId, otherUserName, groupName } = msgFav

    if (chatType === 1) {
      // 私聊：跳转到私聊页面
      const name = otherUserName || '用户'
      wx.navigateTo({
        url: `/pages/chat/detail/index?type=private&uid=${otherUserId}&name=${encodeURIComponent(name)}&highlightMsgId=${messageId}`
      })
    } else if (chatType === 2) {
      // 群聊：跳转到群聊页面
      const name = groupName || '群聊'
      wx.navigateTo({
        url: `/pages/chat/detail/index?type=group&gid=${groupId}&name=${encodeURIComponent(name)}&highlightMsgId=${messageId}`
      })
    }
  },

  async removeFav(e) {
    const id = e.currentTarget.dataset.id
    
    if (!id) {
      wx.showToast({ title: '删除失败', icon: 'none' })
      return
    }
    
    try {
      await api.removeFavorite(id)
      wx.showToast({ 
        title: '已取消收藏', 
        icon: 'success',
        duration: 2000
      })
      this.loadFavs()
    } catch(e) {
      console.error('[收藏夹] 取消收藏失败', e)
      wx.showToast({ 
        title: '删除失败', 
        icon: 'none',
        duration: 2000
      })
    }
  }
})