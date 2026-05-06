const api = require('../../../api/index')
const app = getApp()

Page({
  data: { post:null, comments:[], commentText:'', isFav:false, isMine:false, userCache:{}, isLiked:false },
  onLoad(q) { this.id = q.id; this.loadDetail(); this.loadComments(); this.checkFav(); this.checkLike() },
  onShow() { this.checkFav(); this.checkLike() },
  
  // 获取用户信息（带缓存）
  async getUserInfo(userId) {
    console.log('[论坛详情] getUserInfo 开始获取用户信息, userId:', userId, '类型:', typeof userId)
    
    // 检查缓存
    if (this.data.userCache[userId]) {
      console.log('[论坛详情] getUserInfo 从缓存获取:', this.data.userCache[userId])
      return this.data.userCache[userId]
    }
    
    try {
      // 尝试从通讯录中查找
      const contacts = app.globalData.contacts || []
      console.log('[论坛详情] getUserInfo 通讯录中的联系人:', contacts)
      console.log('[论坛详情] getUserInfo 通讯录联系人ID:', contacts.map(c => ({ id: c.id, type: typeof c.id })))
      const contact = contacts.find(c => c.id == userId)
      console.log('[论坛详情] getUserInfo 找到的联系人:', contact)
      
      if (contact) {
        const userInfo = {
          nickname: contact.nickname || contact.remark || contact.username,
          avatar: contact.avatar
        }
        console.log('[论坛详情] getUserInfo 从通讯录获取用户信息:', userInfo)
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
        console.log('[论坛详情] getUserInfo 从自己的信息获取:', userInfo)
        // 更新缓存
        this.setData({
          userCache: { ...this.data.userCache, [userId]: userInfo }
        })
        return userInfo
      }
      
      // 如果都没有，调用API获取用户信息
      console.log('[论坛详情] getUserInfo 通讯录中未找到，尝试通过API获取用户信息')
      try {
        const userRes = await api.getUserInfo(userId)
        console.log('[论坛详情] getUserInfo API返回结果:', userRes)
        
        if (userRes.data) {
          const userInfo = {
            nickname: userRes.data.nickname || userRes.data.username || userRes.data.name || ('用户' + userId),
            avatar: userRes.data.avatar || ''
          }
          console.log('[论坛详情] getUserInfo 从API获取用户信息:', userInfo)
          // 更新缓存
          this.setData({
            userCache: { ...this.data.userCache, [userId]: userInfo }
          })
          return userInfo
        }
      } catch (apiErr) {
        console.error('[论坛详情] getUserInfo 调用API失败:', apiErr)
      }
      
      // 如果都没有，返回默认值
      console.log('[论坛详情] getUserInfo 使用默认值')
      return {
        nickname: '用户' + userId,
        avatar: ''
      }
    } catch (e) {
      console.error('[论坛详情] getUserInfo 获取用户信息失败]', e)
      return {
        nickname: '用户' + userId,
        avatar: ''
      }
    }
  },
  
  async loadDetail() {
    try {
      const res = await api.getPostDetail(this.id)
      let post = res.data
      console.log('[论坛详情] 原始帖子数据:', JSON.stringify(post))
      
      // 处理视频URL
      if (post.videoUrl) {
        // 如果是localhost，替换为实际IP
        if (post.videoUrl.includes('localhost')) {
          const baseUrl = app.globalData.baseUrl
          const protocol = baseUrl.includes('https') ? 'https://' : 'http://'
          const host = baseUrl.replace(protocol, '')
          post.videoUrl = post.videoUrl.replace('localhost:25479', host)
        }
        // 如果是相对路径，拼接baseUrl
        else if (post.videoUrl.startsWith('/file/')) {
          post.videoUrl = app.globalData.baseUrl + post.videoUrl
        }
      }
      
      // 处理图片URL
      if (post.images) {
        const images = post.images.split(',').map(img => {
          // 如果是localhost，替换为实际IP
          if (img.includes('localhost')) {
            const baseUrl = app.globalData.baseUrl
            const protocol = baseUrl.includes('https') ? 'https://' : 'http://'
            const host = baseUrl.replace(protocol, '')
            img = img.replace('localhost:25479', host)
          }
          // 如果是相对路径，拼接baseUrl
          else if (img.startsWith('/file/')) {
            img = app.globalData.baseUrl + img
          }
          return img
        })
        post = { ...post, images }
      }
      
      // 获取发帖人信息
      const userInfo = await this.getUserInfo(post.userId)
      let authorName = userInfo.nickname
      let authorAvatar = userInfo.avatar
      
      // 处理头像URL（如果是相对路径，拼接baseUrl）
      if (authorAvatar && authorAvatar.startsWith('/file/')) {
        authorAvatar = app.globalData.baseUrl + authorAvatar
        console.log('[论坛详情] 拼接头像URL:', authorAvatar)
      }
      
      console.log('[论坛详情] 处理后 - authorName:', authorName, 'authorAvatar:', authorAvatar)
      console.log('[论坛详情] 处理后 - videoUrl:', post.videoUrl)
      
      post = {
        ...post,
        authorName,
        authorAvatar
      }
      
      const isMine = post.userId === app.globalData.userInfo?.id
      this.setData({ post, isMine })
    } catch (e) {
      console.error('[加载帖子详情失败]', e)
    }
  },
  async checkFav() {
    try {
      const res = await api.getFavorites(3)
      const list = res.data || []
      this.setData({ isFav: list.some(f => f.targetId === parseInt(this.id)) })
    } catch {}
  },
  async checkLike() {
    try {
      const res = await api.checkLike(parseInt(this.id))
      this.setData({ isLiked: res.data })
    } catch (e) {
      console.error('[论坛详情] 检查点赞状态失败', e)
    }
  },
  async loadComments() {
    try {
      const r = await api.getComments(this.id)
      let comments = r.data || []
      console.log('[论坛详情] 原始评论数据:', JSON.stringify(comments))
      
      // 为每个评论添加用户信息
      const processedComments = await Promise.all(comments.map(async comment => {
        console.log('[论坛详情] 处理评论, commentId:', comment.id, 'userId:', comment.userId)
        
        // 获取评论者的信息
        const userInfo = await this.getUserInfo(comment.userId)
        let nickname = userInfo.nickname
        let avatar = userInfo.avatar
        
        // 处理头像URL（如果是相对路径，拼接baseUrl）
        if (avatar && avatar.startsWith('/file/')) {
          avatar = app.globalData.baseUrl + avatar
          console.log('[论坛详情] 拼接评论者头像URL:', avatar)
        }
        
        console.log('[论坛详情] 评论处理后 - nickname:', nickname, 'avatar:', avatar)
        
        return {
          ...comment,
          nickname,
          avatar
        }
      }))
      
      console.log('[论坛详情] 处理后的评论列表:', processedComments)
      this.setData({ comments: processedComments })
    } catch (e) {
      console.error('[论坛详情] 加载评论失败]', e)
    }
  },
  previewImg(e) {
    const all = this.data.post.images
    wx.previewImage({ urls: all, current: e.currentTarget.dataset.url })
  },
  async collectPost() {
    if (this.data.isFav) {
      // 取消收藏
      try {
        const res = await api.getFavorites(3)
        const list = res.data || []
        const favItem = list.find(f => f.targetId === parseInt(this.id))
        if (favItem) {
          await api.removeFavorite(favItem.id)
        }
        this.setData({ isFav: false })
        wx.showToast({ title: '已取消收藏' })
      } catch (e) {
        console.error('[论坛详情] 取消收藏失败', e)
        wx.showToast({ title: '操作失败', icon: 'none' })
      }
    } else {
      // 添加收藏
      try {
        await api.addFavorite(3, parseInt(this.id))
        this.setData({ isFav: true })
        wx.showToast({ title: '已收藏' })
      } catch (e) {
        console.error('[论坛详情] 收藏失败', e)
        wx.showToast({ title: '操作失败', icon: 'none' })
      }
    }
  },
  async likePost() {
    if (this.data.isLiked) {
      // 取消点赞
      try {
        await api.unlikePost(parseInt(this.id))
        const count = Math.max(0, (this.data.post.likeCount || 0) - 1)
        this.setData({ isLiked: false, 'post.likeCount': count })
        wx.showToast({ title: '已取消点赞' })
      } catch (e) {
        console.error('[论坛详情] 取消点赞失败', e)
        wx.showToast({ title: '操作失败', icon: 'none' })
      }
    } else {
      // 点赞
      try {
        await api.likePost(parseInt(this.id))
        const count = (this.data.post.likeCount || 0) + 1
        this.setData({ isLiked: true, 'post.likeCount': count })
        wx.showToast({ title: '已点赞' })
      } catch (e) {
        console.error('[论坛详情] 点赞失败', e)
        wx.showToast({ title: '操作失败', icon: 'none' })
      }
    }
  },
  async deletePost() {
    wx.showModal({ title:'确认删除', content:'删除后无法恢复',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.deletePost(this.id)
            wx.showToast({ title: '已删除' })
            setTimeout(() => wx.switchTab({ url: '/pages/forum/index' }), 800)
          } catch {}
        }
      }
    })
  },
  onComment(e) { this.setData({ commentText: e.detail.value }) },
  async submitComment() {
    const text = this.data.commentText.trim()
    if (!text) return
    try {
      await api.addComment(this.id, null, text)
      this.setData({ commentText: '' })
      this.loadComments()
    } catch {}
  }
})