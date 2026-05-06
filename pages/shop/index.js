const api = require('../../api/index')
const ErrorHandler = require('../../utils/errorHandler')
const Validators = require('../../utils/validators')
const app = getApp()

Page({
  data: {
    products: [],
    categories: ['数码','服装','食品','家居','其他'],
    category: '数码', keyword: '', cartCount: 0, loading: false, searchFocus: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 })
    }
    if (!this.data._loaded) {
      this.loadProducts(); this.loadCartCount()
      this.setData({ _loaded: true })
    }
  },
  onPullDownRefresh() { this.setData({ _loaded: false }); this.onShow(); wx.stopPullDownRefresh() },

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

  async loadProducts() {
    this.setData({ loading: true })
    const kw  = this.data.keyword.trim()
    const cat = this.data.category
    try {
      const res = await api.searchProducts(kw, cat)
      const products = this.processImageUrls(res.data?.records || [])
      this.setData({ products })
    } catch(e) {
      ErrorHandler.logError('加载商品', e)
    }
    this.setData({ loading: false })
  },
  async loadCartCount() {
    try {
      const r = await api.getCart()
      this.setData({ cartCount: (r.data || []).length })
    } catch(e) {
      ErrorHandler.logError('加载购物车数量', e)
    }
  },

  setCategory(e) { this.setData({ category: e.currentTarget.dataset.val }); this.loadProducts() },
  onKw(e)        { this.setData({ keyword: e.detail.value }) },
  doSearch()     { this.loadProducts() },
  focusSearch()  { this.setData({ searchFocus: true }) },
  goDetail(e)    { wx.navigateTo({ url: '/pages/shop/detail/index?id=' + e.currentTarget.dataset.id }) },
  goCart()       { wx.navigateTo({ url: '/pages/shop/cart/index' }) }
})