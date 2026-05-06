const api = require('../../../api/index')
const app = getApp()
const ErrorHandler = require('../../../utils/errorHandler')
const Validators = require('../../../utils/validators')

Page({
  data: { cartItems: [] },
  onShow() { this.loadCart() },
  async loadCart() {
    try {
      wx.showLoading({ title: '加载中' })
      const r = await api.getCart()
      const cartItems = r.data || []
      console.log('[购物车] 原始购物车数据:', cartItems)
      
      // 为每个购物车项加载商品详细信息
      const itemsWithDetails = await Promise.all(
        cartItems.map(async (item) => {
          console.log('[购物车] 开始加载商品详情, productId:', item.productId)
          try {
            const productRes = await api.getProductDetail(item.productId)
            console.log('[购物车] 商品详情API返回:', productRes)
            const product = productRes.data
            console.log('[购物车] 商品详情数据:', product)
            
            // 处理图片路径
            const images = product.images
              ? product.images.split(',').map(url => url.startsWith('http') ? url : app.globalData.baseUrl + url)
              : ['/assets/default_product.png']
            
            const result = {
              ...item,
              productName: product.title || product.name || '未知商品',
              productImage: images[0] || '/assets/default_product.png',
              price: product.price || 0
            }
            console.log('[购物车] 处理后的商品项:', result)
            return result
          } catch (e) {
            console.error('[购物车] 加载商品详情失败, productId:', item.productId, '错误:', e)
            return {
              ...item,
              productName: '未知商品',
              productImage: '/assets/default_product.png',
              price: 0
            }
          }
        })
      )
      
      console.log('[购物车] 最终购物车列表:', itemsWithDetails)
      this.setData({ cartItems: itemsWithDetails })
    } catch(e) {
      console.error('[购物车] 加载购物车失败:', e)
      ErrorHandler.logError('加载购物车', e)
    } finally {
      wx.hideLoading()
    }
  },
  // 点击商品进入详情页
  goToProductDetail(e) {
    const productId = e.currentTarget.dataset.productId
    wx.navigateTo({ url: '/pages/shop/detail/index?id=' + productId })
  },
  buyItem(e) {
    const { productId, quantity } = e.currentTarget.dataset
    const validProductId = Validators.validateId(productId, '商品ID')
    const validQuantity = Validators.safeInt(quantity, 1)
    wx.navigateTo({ url: '/pages/shop/order/index?productId=' + validProductId + '&quantity=' + validQuantity })
  },
  async removeItem(e) {
    try {
      await api.removeCart(Validators.validateId(e.currentTarget.dataset.id, '购物车项ID'))
      wx.showToast({ title: '已删除' })
      this.loadCart()
    } catch(e) {
      ErrorHandler.handleApiError(e, '删除购物车项')
    }
  }
})