const app = getApp()

/**
 * @param {string}  url
 * @param {string}  method  GET/POST/PUT/DELETE
 * @param {object}  body    JSON body（POST/PUT 用）
 * @param {boolean} showErr 是否弹 toast
 * @param {object}  params  Query 参数（拼到 URL 后面）
 */
const request = (url, method = 'GET', body = null, showErr = true, params = null) => {
  // Token验证（登录和注册接口除外）
  const isAuthEndpoint = url.includes('/login') || url.includes('/register')
  if (!isAuthEndpoint) {
    const token = app.globalData.token
    if (!token || token.trim() === '') {
      console.warn('[Request] No token found, redirecting to login')
      wx.removeStorageSync('token')
      app.globalData.token = ''
      wx.reLaunch({ url: '/pages/auth/login' })
      return Promise.reject({ code: 401, msg: '未登录' })
    }
  }

  // 把 params 拼到 URL
  let fullUrl = app.globalData.baseUrl + url
  if (params) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v))
      .join('&')
    if (qs) fullUrl += '?' + qs
  }

  // GET 请求使用 params，POST/PUT 使用 body
  const data = method === 'GET' ? (params || {}) : (body || {})

  console.log('[Request]', method, url, { body, params, data, isAuthEndpoint, fullUrl })

  return new Promise((resolve, reject) => {
    wx.request({
      url: fullUrl,
      method,
      data: data,
      header: {
        'Content-Type': 'application/json',
        // 只在有token时添加Authorization header
        ...(app.globalData.token ? { 'Authorization': app.globalData.token } : {})
      },
      success(res) {
        const d = res.data
        if (d && d.code === 200) {
          resolve(d)
        } else if (d && d.code === 401) {
          wx.removeStorageSync('token')
          app.globalData.token = ''
          wx.reLaunch({ url: '/pages/auth/login' })
          reject(d)
        } else {
          const msg = d ? (d.msg || '请求失败') : '服务器无响应'
          if (showErr) wx.showToast({ title: msg, icon: 'none' })
          console.error('[API错误]', method, url, d)
          reject(d)
        }
      },
      fail(err) {
        console.error('[网络错误]', method, url, err)
        if (showErr) wx.showToast({ title: '网络错误，检查服务器是否启动', icon: 'none' })
        reject(err)
      }
    })
  })
}

const upload = (url, filePath, name = 'file', needToken = true) => {
  // Token验证（上传接口默认需要token，除非明确指定不需要）
  const isAuthEndpoint = !needToken
  if (!isAuthEndpoint) {
    const token = app.globalData.token
    if (!token || token.trim() === '') {
      console.warn('[Upload] No token found, redirecting to login')
      wx.removeStorageSync('token')
      app.globalData.token = ''
      wx.reLaunch({ url: '/pages/auth/login' })
      return Promise.reject({ code: 401, msg: '未登录' })
    }
  }

  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: app.globalData.baseUrl + url,
      filePath,
      name,
      header: {
        // 根据needToken参数决定是否发送token
        ...(needToken && app.globalData.token ? { 'Authorization': app.globalData.token } : {})
      },
      success(res) {
        try {
          const d = JSON.parse(res.data)
          if (d.code === 200) resolve(d)
          else if (d.code === 401) {
            wx.removeStorageSync('token')
            app.globalData.token = ''
            wx.reLaunch({ url: '/pages/auth/login' })
            reject(d)
          } else {
            wx.showToast({ title: d.msg || '上传失败', icon: 'none' })
            reject(d)
          }
        } catch(e) { reject(res) }
      },
      fail(err) {
        wx.showToast({ title: '上传失败', icon: 'none' })
        reject(err)
      }
    })
  })
}

module.exports = { request, upload }
