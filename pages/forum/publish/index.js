const api = require('../../../api/index')
Page({
  data: { postType:1, title:'', content:'', images:[], videoUrl:'', loading:false },
  setPostType(e) { this.setData({ postType: parseInt(e.currentTarget.dataset.t) }) },
  onTitle(e)   { this.setData({ title:   e.detail.value }) },
  onContent(e) { this.setData({ content: e.detail.value }) },

  chooseImages() {
    const remain = 9 - this.data.images.length
    wx.chooseMedia({ count: remain, mediaType:['image'],
      success: async (res) => {
        wx.showLoading({ title:'上传中' })
        for (const f of res.tempFiles) {
          try {
            const r = await api.uploadImage(f.tempFilePath)
            let imgUrl = r.data
            // 如果返回的是相对路径，拼接完整 URL
            if (imgUrl && imgUrl.startsWith('/file/')) {
              const app = getApp()
              imgUrl = app.globalData.baseUrl + imgUrl
            }
            this.setData({ images:[...this.data.images, imgUrl] })
          } catch (e) {
            console.error('[上传图片失败]', e)
          }
        }
        wx.hideLoading()
      }
    })
  },

  chooseVideo() {
    wx.chooseMedia({ count:1, mediaType:['video'],
      success: async (res) => {
        wx.showLoading({ title:'上传中' })
        try {
          const r = await api.uploadPostVideo(res.tempFiles[0].tempFilePath)
          // 如果返回的是相对路径，拼接完整 URL
          let videoUrl = r.data
          if (videoUrl && videoUrl.startsWith('/file/')) {
            const app = getApp()
            videoUrl = app.globalData.baseUrl + videoUrl
          }
          console.log('[上传视频] URL:', videoUrl)
          this.setData({ videoUrl })
        } catch (e) {
          console.error('[上传视频失败]', e)
        }
        wx.hideLoading()
      }
    })
  },

  async publish() {
    const { postType, title, content, images, videoUrl } = this.data
    if (!title.trim()) return wx.showToast({ title:'请填写标题', icon:'none' })
    if (postType === 2 && !videoUrl) return wx.showToast({ title:'请上传视频', icon:'none' })
    this.setData({ loading: true })
    try {
      const data = { title, content, type: postType, images: images.join(','), videoUrl: videoUrl || undefined }
      if (postType === 2) {
        await api.publishPost(data)
      } else {
        await api.publishPost(data)
      }
      // wx.showToast({ title:'发布成功，等待审核' })
      wx.showModal({
        title: '发布成功',
        content: '帖子已发布，等待管理员审核',
        showCancel: false,
        success: () => {
          wx.navigateBack()
        }
      })
      // setTimeout(() => wx.navigateBack(), 1400)
    } catch {}
    this.setData({ loading: false })
  }
})
