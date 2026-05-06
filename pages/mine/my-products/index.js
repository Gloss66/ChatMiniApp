const api = require('../../../api/index')
const ErrorHandler = require('../../../utils/errorHandler')
const Validators = require('../../../utils/validators')
const app = getApp()

Page({
  data: {
    products: [],
    loading: false
  },

  onLoad() {
    this.loadMyProducts()
  },

  onPullDownRefresh() {
    this.loadMyProducts()
    wx.stopPullDownRefresh()
  },

  // 处理图片URL的辅助方法
  processImageUrls(products) {
    return products.map(p => ({
      ...p,
      firstImage: p.images
        ? (p.images.split(',')[0].startsWith('http')
            ? p.images.split(',')[0]
            : app.globalData.baseUrl + p.images.split(',')[0])
        : '/assets/default_product.png'
    }))
  },

  async loadMyProducts() {
    console.log('[我发布的商品] 开始加载商品')
    this.setData({ loading: true })
    try {
      const r = await api.getMyProducts()
      console.log('[我发布的商品] API返回结果:', r)
      const products = this.processImageUrls(r.data || [])
      console.log('[我发布的商品] 处理后的商品列表:', products)
      this.setData({ products })
    } catch(e) {
      console.error('[我发布的商品] 加载失败:', e)
      ErrorHandler.logError('加载我的商品', e)
    }
    this.setData({ loading: false })
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/shop/detail/index?id=' + e.currentTarget.dataset.id })
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/shop/publish/index' })
  },

  async toggleShelf(e) {
    const { id, status } = e.currentTarget.dataset
    try {
      await api.toggleShelf(Validators.validateId(id, '商品ID'), Validators.safeInt(status))
      wx.showToast({ title: status == 1 ? '已上架' : '已下架' })
      this.loadMyProducts()
    } catch(e) {
      ErrorHandler.handleApiError(e, '上下架商品')
    }
  },

  deleteProduct(e) {
    const { id } = e.currentTarget.dataset
    wx.showModal({
      title: '确认删除',
      content: '确定要删除该商品吗？删除后无法恢复。',
      confirmText: '删除',
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.deleteProduct(Validators.validateId(id, '商品ID'))
            wx.showToast({ title: '已删除' })
            this.loadMyProducts()
          } catch(e) {
            ErrorHandler.handleApiError(e, '删除商品')
          }
        }
      }
    })
  }
})