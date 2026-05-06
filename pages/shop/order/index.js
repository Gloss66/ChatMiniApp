const api = require('../../../api/index')
Page({
  data: { role:'buyer', orders:[], isCheckout: false, productId:null, quantity:1, product:null, address:'', total:0, loading:false },
  onLoad(q) {
    // 如果带了 productId 参数，进入下单模式
    if (q.productId) {
      this.setData({ isCheckout:true, productId:q.productId, quantity:parseInt(q.quantity)||1 })
      wx.setNavigationBarTitle({ title:'确认订单' })
      this.loadProduct()
    } else {
      const role = q.role || 'buyer'
      this.setData({ role })
      this.loadOrders()
    }
  },
  onShow() { if (!this.data.isCheckout) this.loadOrders() },
  async loadProduct() {
    try {
      const r = await api.getProductDetail(this.data.productId)
      const p = r.data
      this.setData({ product:p, total:(p.price*this.data.quantity).toFixed(2) })
    } catch {}
  },
  onAddr(e) { this.setData({ address: e.detail.value }) },
  async submitOrder() {
    const { productId, quantity, address } = this.data
    if (!address) return wx.showToast({ title:'请填写地址', icon:'none' })
    this.setData({ loading:true })
    try {
      await api.createOrder(productId, quantity, address)
      wx.showToast({ title:'下单成功' })
      setTimeout(()=>wx.navigateBack({delta:2}), 1200)
    } catch {}
    this.setData({ loading:false })
  },
  setRole(e) { this.setData({ role:e.currentTarget.dataset.r }); this.loadOrders() },
  async loadOrders() {
    try { const r = await api.getMyOrders(this.data.role); this.setData({ orders:r.data||[] }) } catch {}
  },
  async pay(e) {
    try {
      await api.updateOrder(e.currentTarget.dataset.id, 1)
      wx.showToast({ title: '付款成功', icon: 'success' })
      this.loadOrders()
    } catch (err) {
      wx.showToast({ title: err.msg || '付款失败', icon: 'none' })
    }
  },
  async cancel(e) {
    try {
      await api.updateOrder(e.currentTarget.dataset.id, 4)
      wx.showToast({ title: '订单已取消', icon: 'success' })
      this.loadOrders()
    } catch (err) {
      wx.showToast({ title: err.msg || '取消失败', icon: 'none' })
    }
  },
  async ship(e) {
    try {
      await api.updateOrder(e.currentTarget.dataset.id, 2)
      wx.showToast({ title: '发货成功', icon: 'success' })
      this.loadOrders()
    } catch (err) {
      wx.showToast({ title: err.msg || '发货失败', icon: 'none' })
    }
  },
  async confirm(e) {
    try {
      await api.updateOrder(e.currentTarget.dataset.id, 3)
      wx.showToast({ title: '确认收货成功', icon: 'success' })
      this.loadOrders()
    } catch (err) {
      wx.showToast({ title: err.msg || '确认失败', icon: 'none' })
    }
  },

  // 删除订单（仅已完成订单可删除）
  deleteOrder(e) {
    const { id } = e.currentTarget.dataset
    wx.showModal({
      title: '确认删除',
      content: '确定要删除该订单吗？删除后无法恢复。',
      confirmText: '删除',
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.deleteOrder(id)
            wx.showToast({ title: '已删除' })
            this.loadOrders()
          } catch (err) {
            wx.showToast({ title: err.msg || '删除失败', icon: 'none' })
          }
        }
      }
    })
  }
})