const api = require('../../../api/index')
const app = getApp()

Page({
  data: { form: { title:'', price:'', stock:'', category:'', description:'' }, images:[], loading:false },
  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.key}`]: e.detail.value }) },
  chooseImages() {
    wx.chooseMedia({ count: 5 - this.data.images.length, mediaType:['image'],
      success: async (res) => {
        wx.showLoading({ title:'上传中' })
        for (const f of res.tempFiles) {
          try {
            const r = await api.uploadProductImg(f.tempFilePath)
            // 拼接完整的图片URL
            const fullUrl = app.globalData.baseUrl + r.data
            this.setData({ images: [...this.data.images, fullUrl] })
          } catch {}
        }
        wx.hideLoading()
      }
    })
  },
  async publish() {
    const { form, images } = this.data
    if (!form.title || !form.price || !form.stock) return wx.showToast({ title:'请填写必填项', icon:'none' })
    this.setData({ loading: true })
    try {
      await api.publishProduct({ ...form, price: parseFloat(form.price), stock: parseInt(form.stock),
                                  images: images.join(',') })
      wx.showModal({
        title: '发布成功',
        content: '商品已发布，等待管理员审核',
        showCancel: false,
        success: () => {
          wx.navigateBack()
        }
      })
    } catch(e) {
      console.error('发布商品失败:', e)
    }
    this.setData({ loading: false })
  }
})