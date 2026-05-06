const api = require('../../api/index')
const app = getApp()

Page({
  data: { posts:[], postType:0, page:1, hasMore:true, loading:false, userCache:{} },
  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 })
    }
    if (!this.data._loaded) {
      this.resetLoad()
      this.setData({ _loaded: true })
    }
  },
  onPullDownRefresh(){ this.setData({ _loaded: false }); this.resetLoad(); this.setData({ _loaded: true }); wx.stopPullDownRefresh() },
  setType(e)        { this.setData({ postType: parseInt(e.currentTarget.dataset.t) }); this.resetLoad() },
  resetLoad()       { this.setData({ posts:[], page:1, hasMore:true }); this.loadPosts() },

  // 获取用户信息（带缓存）
  async getUserInfo(userId) {
    console.log('[getUserInfo] 开始获取用户信息, userId:', userId, '类型:', typeof userId)
    
    // 检查缓存
    if (this.data.userCache[userId]) {
      console.log('[getUserInfo] 从缓存获取:', this.data.userCache[userId])
      return this.data.userCache[userId]
    }
    
    try {
      // 尝试从通讯录中查找
      const contacts = app.globalData.contacts || []
      console.log('[getUserInfo] 通讯录中的联系人:', contacts)
      console.log('[getUserInfo] 通讯录联系人ID:', contacts.map(c => ({ id: c.id, type: typeof c.id })))
      const contact = contacts.find(c => c.id == userId)
      console.log('[getUserInfo] 找到的联系人:', contact)
      
      if (contact) {
        const userInfo = {
          nickname: contact.nickname || contact.remark || contact.username,
          avatar: contact.avatar
        }
        console.log('[getUserInfo] 从通讯录获取用户信息:', userInfo)
        // 更新缓存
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
        console.log('[getUserInfo] 从自己的信息获取:', userInfo)
        // 更新缓存
        this.setData({
          userCache: { ...this.data.userCache, [userId]: userInfo }
        })
        return userInfo
      }
      
      // 如果都没有，调用API获取用户信息
      console.log('[getUserInfo] 通讯录中未找到，尝试通过API获取用户信息')
      try {
        const userRes = await api.getUserInfo(userId)
        console.log('[getUserInfo] API返回结果:', userRes)
        
        if (userRes.data) {
          const userInfo = {
            nickname: userRes.data.nickname || userRes.data.username || userRes.data.name || ('用户' + userId),
            avatar: userRes.data.avatar || ''
          }
          console.log('[getUserInfo] 从API获取用户信息:', userInfo)
          // 更新缓存
          this.setData({
            userCache: { ...this.data.userCache, [userId]: userInfo }
          })
          return userInfo
        }
      } catch (apiErr) {
        console.error('[getUserInfo] 调用API失败:', apiErr)
      }
      
      // 如果都没有，返回默认值
      console.log('[getUserInfo] 使用默认值')
      return {
        nickname: '用户' + userId,
        avatar: ''
      }
    } catch (e) {
      console.error('[getUserInfo] 获取用户信息失败]', e)
      return {
        nickname: '用户' + userId,
        avatar: ''
      }
    }
  },

  // 处理帖子数据的辅助方法
  async processPosts(posts) {
    const processedPosts = await Promise.all(posts.map(async post => {
      console.log('[论坛列表] 原始帖子数据完整字段:', Object.keys(post))
      console.log('[论坛列表] 原始帖子数据:', JSON.stringify(post))
      console.log('[论坛列表] videoUrl类型:', typeof post.videoUrl, 'videoUrl值:', post.videoUrl)
      
      // 处理视频URL
      let videoUrl = post.videoUrl
      if (videoUrl && videoUrl.trim() !== '') {
        console.log('[论坛列表] 处理视频URL前:', videoUrl)
        console.log('[论坛列表] app.globalData.baseUrl:', app.globalData.baseUrl)
        
        // 如果是localhost，替换为实际IP
        if (videoUrl.includes('localhost')) {
          const baseUrl = app.globalData.baseUrl
          const protocol = baseUrl.includes('https') ? 'https://' : 'http://'
          const host = baseUrl.replace(protocol, '')
          console.log('[论坛列表] protocol:', protocol, 'host:', host)
          videoUrl = videoUrl.replace('localhost:25479', host)
          console.log('[论坛列表] 替换后videoUrl:', videoUrl)
        }
        // 如果是相对路径，拼接baseUrl
        else if (videoUrl.startsWith('/file/')) {
          videoUrl = app.globalData.baseUrl + videoUrl
          console.log('[论坛列表] 拼接后videoUrl:', videoUrl)
        }
      } else {
        console.log('[论坛列表] videoUrl为空或null，跳过处理')
      }
      
      // 处理图片URL
      let images = post.images
      if (images) {
        images = images.split(',').map(img => {
          console.log('[论坛列表] 处理图片URL前:', img)
          
          // 如果是localhost，替换为实际IP
          if (img.includes('localhost')) {
            const baseUrl = app.globalData.baseUrl
            const protocol = baseUrl.includes('https') ? 'https://' : 'http://'
            const host = baseUrl.replace(protocol, '')
            console.log('[论坛列表] 图片 protocol:', protocol, 'host:', host)
            img = img.replace('localhost:25479', host)
            console.log('[论坛列表] 替换后图片URL:', img)
          }
          // 如果是相对路径，拼接baseUrl
          else if (img.startsWith('/file/')) {
            img = app.globalData.baseUrl + img
            console.log('[论坛列表] 拼接后图片URL:', img)
          }
          return img
        }).join(',')
      }
      
      // 获取发帖人信息
      const userInfo = await this.getUserInfo(post.userId)
      let authorName = userInfo.nickname
      let authorAvatar = userInfo.avatar
      
      // 处理头像URL（如果是相对路径，拼接baseUrl）
      if (authorAvatar && authorAvatar.startsWith('/file/')) {
        authorAvatar = app.globalData.baseUrl + authorAvatar
        console.log('[论坛列表] 拼接头像URL:', authorAvatar)
      }
      
      console.log('[论坛列表] 处理后 - authorName:', authorName, 'authorAvatar:', authorAvatar)
      console.log('[论坛列表] 处理后 - videoUrl:', videoUrl)
      
      return {
        ...post,
        videoUrl,
        images,
        authorName,
        authorAvatar
      }
    }))
    
    return processedPosts
  },

  async loadPosts() {
    if (!this.data.hasMore || this.data.loading) return
    this.setData({ loading: true })
    const type = this.data.postType || undefined
    try {
      const res = await api.getPosts(type, this.data.page)
      const newPosts = res.data?.records || []
      const processedPosts = await this.processPosts(newPosts)
      this.setData({
        posts: [...this.data.posts, ...processedPosts],
        page: this.data.page + 1,
        hasMore: newPosts.length === 10
      })
    } catch {}
    this.setData({ loading: false })
  },

  loadMore() { this.loadPosts() },
  goDetail(e){ wx.navigateTo({ url: `/pages/forum/detail/index?id=${e.currentTarget.dataset.id}` }) }
})