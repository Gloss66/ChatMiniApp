/**
 * 统一错误处理工具
 * 用于记录和处理小程序中的各种错误
 */
const ErrorHandler = {
  /**
   * 记录错误到控制台
   * @param {string} context - 错误发生的上下文（如：功能名称、方法名）
   * @param {Error} error - 错误对象
   */
  logError(context, error) {
    console.error(`[${context}]`, error)

    // 开发环境显示详细错误
    try {
      const systemInfo = wx.getSystemInfoSync()
      if (systemInfo.platform === 'devtools') {
        wx.showToast({
          title: `${context}: ${error.message || error}`,
          icon: 'none',
          duration: 3000
        })
      }
    } catch (e) {
      // 如果获取系统信息失败，只记录到控制台
      console.error('[ErrorHandler] Failed to get system info', e)
    }
  },

  /**
   * 处理API错误
   * @param {Error} error - 错误对象
   * @param {string} context - 错误上下文，默认为'API'
   * @returns {string} 用户友好的错误消息
   */
  handleApiError(error, context = 'API') {
    this.logError(context, error)

    // 生成用户友好的错误提示
    let userMessage = '操作失败，请稍后重试'

    if (error && error.message) {
      userMessage = error.message
    } else if (error && typeof error === 'string') {
      userMessage = error
    }

    return userMessage
  },

  /**
   * 处理WebSocket错误
   * @param {Error} error - 错误对象
   */
  handleWebSocketError(error) {
    this.logError('WebSocket', error)
    wx.showToast({
      title: '连接异常，请检查网络',
      icon: 'none',
      duration: 2000
    })
  },

  /**
   * 处理文件上传错误
   * @param {Error} error - 错误对象
   */
  handleUploadError(error) {
    this.logError('文件上传', error)
    wx.showToast({
      title: '上传失败，请重试',
      icon: 'none',
      duration: 2000
    })
  }
}

module.exports = ErrorHandler
