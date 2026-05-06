const api = require('../../../api/index')
const app = getApp()

Page({
  data: { product: null, images: [], isFav: false, qty: 1 },
  onLoad(q) { this.id = q.id; this.loadProduct() },
  onShow() { this.checkFav() },
  async loadProduct() {
    try {
      const res = await api.getProductDetail(this.id)
      const p = res.data
      // 处理图片路径，拼接完整URL
      const images = p.images
        ? p.images.split(',').map(url => url.startsWith('http') ? url : app.globalData.baseUrl + url)
        : ['/assets/default_product.png']
      this.setData({ product: p, images })
      // 检查收藏状态
      this.checkFav()
    } catch {}
  },
  
  async checkFav() {
    try {
      const res = await api.checkFavorited(2, parseInt(this.id))
      this.setData({ isFav: res.data })
    } catch (e) {
      console.error('[商品详情] 检查收藏状态失败', e)
    }
  },
  
  previewImg(e) { wx.previewImage({ urls: this.data.images, current: e.currentTarget.dataset.url }) },
  async addToCart() {
    try { await api.addToCart(this.id); wx.showToast({ title: '已加入购物车' }) } catch {}
  },
  buyNow() {
    wx.navigateTo({ url: `/pages/shop/order/index?productId=${this.id}&quantity=1` })
  },
  async toggleFav() {
    if (this.data.isFav) {
      // 取消收藏
      try {
        const res = await api.getFavorites(2)
        const list = res.data || []
        const favItem = list.find(f => f.targetId === parseInt(this.id))
        if (favItem) {
          await api.removeFavorite(favItem.id)
        }
        this.setData({ isFav: false })
        wx.showToast({ title: '已取消收藏' })
      } catch (e) {
        console.error('[商品详情] 取消收藏失败', e)
        wx.showToast({ title: '操作失败', icon: 'none' })
      }
    } else {
      // 添加收藏
      try {
        await api.addFavorite(2, parseInt(this.id))
        this.setData({ isFav: true })
        wx.showToast({ title: '已收藏' })
      } catch (e) {
        console.error('[商品详情] 收藏失败', e)
        wx.showToast({ title: '操作失败', icon: 'none' })
      }
    }
  }
})