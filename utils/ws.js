/**
 * 改进的 STOMP 客户端（不依赖第三方库）
 * 小程序不支持 SockJS，直接用原生 wx.connectSocket
 *
 * 改进点：
 * - 添加连接状态管理（防止重复连接）
 * - 改进心跳机制（检测响应，超时断开）
 * - 指数退避重连策略（避免频繁重连）
 * - 防止连接泄漏和内存泄漏
 * - 修复换行符和空字符处理
 */
const app = getApp()
const Constants = require('./constants')
const ErrorHandler = require('./errorHandler')

let socket = null
let connected = false
let subscriptions = {}   // destination -> [callback]
let pendingMsg = []
let heartbeatTimer = null
let reconnectTimer = null

// 新增：连接状态管理
let _state = 'disconnected'  // 'disconnected', 'connecting', 'connected'
let _heartbeatMissed = 0     // 丢失的心跳计数
let _reconnectAttempts = 0   // 重连尝试次数

// STOMP命令（使用标准换行符和空字符终止符）
// 注意：必须使用LF(\n)，不能使用CRLF(\r\n)
const STOMP_CONNECT = (token) => {
  return ['CONNECT',
          'accept-version:1.2',
          `Authorization:${token}`,
          '',
          ''].join('\n') + '\x00'
}

const STOMP_SUBSCRIBE = (id, dest) => {
  return ['SUBSCRIBE',
          `id:${id}`,
          `destination:${dest}`,
          '',
          ''].join('\n') + '\x00'
}

const STOMP_SEND = (dest, body) => {
  const bodyStr = JSON.stringify(body)
  const frame = ['SEND',
                  `destination:${dest}`,
                  'content-type:application/json',
                  `Authorization:${app.globalData.token}`,
                  '',
                  bodyStr]
  return frame.join('\n') + '\x00'
}

const STOMP_DISCONNECT = () => {
  return ['DISCONNECT',
          '',
          ''].join('\n') + '\x00'
}

// STOMP帧解析
function parseFrame(raw) {
  const idx = raw.indexOf('\n\n')
  if (idx < 0) return null
  const headerStr = raw.substring(0, idx)
  const body = raw.substring(idx + 2).replace(/\x00$/, '')
  const lines = headerStr.split('\n')
  const command = lines[0]
  const headers = {}
  for (let i = 1; i < lines.length; i++) {
    const p = lines[i].indexOf(':')
    if (p > 0) headers[lines[i].substring(0, p).trim()] = lines[i].substring(p + 1).trim()
  }
  return { command, headers, body }
}

const ws = {
  /**
   * 获取当前连接状态
   */
  getState() {
    return _state
  },

  /**
   * 连接WebSocket
   */
  connect() {
    console.log('[WebSocket] ========== connect() 被调用 ==========')
    console.log('[WebSocket] 当前状态:', _state)

    const token = app.globalData.token
    console.log('[WebSocket] Token:', token ? token.substring(0, 20) + '...' : 'null')

    if (!token || token.trim() === '') {
      console.warn('[WebSocket] No token, cannot connect')
      return
    }

    // 如果状态卡在 connecting，强制重置
    if (_state === 'connecting') {
      console.warn('[WebSocket] 状态卡在 connecting，强制重置为 disconnected')
      _state = 'disconnected'
    }

    // 防止重复连接
    if (_state === 'connected') {
      console.log('[WebSocket] Already connected, skip')
      return
    }

    _state = 'connecting'
    const url = app.globalData.baseUrl.replace('http', 'ws') + '/ws/chat'
    console.log('[WebSocket] 准备连接到:', url)

    // 清理旧连接
    if (socket) {
      try {
        socket.close()
        console.log('[WebSocket] 已关闭旧连接')
      } catch (e) {
        ErrorHandler.logError('WebSocket cleanup', e)
      }
      socket = null
    }

    console.log('[WebSocket] 开始调用 wx.connectSocket')
    socket = wx.connectSocket({
      url,
      header: { Authorization: token },
      complete() {
        console.log('[WebSocket] wx.connectSocket complete 回调被调用')
      }
    })
    console.log('[WebSocket] wx.connectSocket 调用完成')

    socket.onOpen(() => {
      console.log('[WebSocket] TCP连接已建立')
      console.log('[WebSocket] 准备发送STOMP CONNECT帧')
      const connectFrame = STOMP_CONNECT(token)
      console.log('[WebSocket] CONNECT帧内容:', connectFrame)
      socket.send({ data: connectFrame })
      console.log('[WebSocket] STOMP CONNECT帧已发送')
    })

    socket.onMessage(({ data }) => {
      console.log('[WebSocket] ========== 收到原始数据 ==========')
      console.log('[WebSocket] 收到消息:', data)

      // 收到任何消息都重置心跳计数
      if (_state === 'connected') {
        _heartbeatMissed = 0
      }

      const frame = parseFrame(data)
      if (!frame) {
        console.warn('[WebSocket] Failed to parse frame:', data)
        return
      }

      console.log('[WebSocket] 解析后的帧: command=' + frame.command + ', headers=', frame.headers)

      if (frame.command === 'CONNECTED') {
        console.log('[WebSocket] ✓ STOMP连接成功！')
        _state = 'connected'
        connected = true
        _reconnectAttempts = 0
        _heartbeatMissed = 0

        // 发送待发送的消息
        console.log('[WebSocket] 发送待发送消息, 数量:', pendingMsg.length)
        pendingMsg.forEach(m => {
          try {
            socket.send({ data: m })
            console.log('[WebSocket] 发送待发送消息成功')
          } catch (e) {
            console.error('[WebSocket] 发送待发送消息失败:', e)
            ErrorHandler.logError('Send pending message', e)
          }
        })
        pendingMsg = []

        // 启动心跳
        console.log('[WebSocket] 启动心跳')
        this.startHeartbeat()
      } else if (frame.command === 'MESSAGE') {
        console.log('[WebSocket] ========== 收到MESSAGE帧 ==========')
        const dest = frame.headers.destination || ''
        console.log('[WebSocket] 消息destination:', dest)
        console.log('[WebSocket] 当前所有订阅:', Object.keys(subscriptions))
        console.log('[WebSocket] 原始destination包含的订阅:')
        Object.keys(subscriptions).forEach(key => {
          console.log('  - 订阅:', key, '是否匹配:', dest.includes(key) || dest === key)
        })
        
        try {
          const payload = JSON.parse(frame.body)
          console.log('[WebSocket] 消息payload:', payload)
          
          let matched = false
          Object.keys(subscriptions).forEach(key => {
            if (dest.includes(key) || dest === key) {
              console.log('[WebSocket] 匹配订阅:', key)
              matched = true
              subscriptions[key].forEach(cb => {
                try {
                  cb(payload)
                } catch (e) {
                  console.error('[WebSocket] 订阅回调执行失败:', e)
                  ErrorHandler.logError('Subscription callback', e)
                }
              })
            }
          })
          
          if (!matched) {
            console.warn('[WebSocket] 消息destination没有匹配任何订阅:', dest)
          }
        } catch (e) {
          console.error('[WebSocket] 解析消息body失败:', e)
          ErrorHandler.logError('Parse message body', e)
        }
      } else if (frame.command === 'ERROR') {
        console.error('[WebSocket] ✗ STOMP错误:', frame.body)
        console.error('[WebSocket] 错误headers:', frame.headers)
        ErrorHandler.handleWebSocketError(new Error(frame.body))
      } else if (frame.command === 'RECEIPT') {
        console.log('[WebSocket] 收到RECEIPT回执')
      } else {
        console.log('[WebSocket] 收到其他命令:', frame.command)
      }
    })

    socket.onClose(() => {
      console.log('[WebSocket] ========== 连接关闭 ==========')
      _state = 'disconnected'
      connected = false
      this.stopHeartbeat()
      this.handleConnectionError()
    })

    socket.onError((err) => {
      console.error('[WebSocket] ========== 连接错误 ==========')
      console.error('[WebSocket] 错误:', err)
      ErrorHandler.handleWebSocketError(err)
    })

    socket.onError((error) => {
      console.error('[WebSocket] Socket error:', error)
      console.error('[WebSocket] Error details:', JSON.stringify(error))
      this.handleConnectionError()
    })

    socket.onClose((res) => {
      console.log('[WebSocket] ========== 连接关闭 ==========')
      console.log('[WebSocket] Close code:', res.code, 'reason:', res.reason)
      console.log('[WebSocket] 当前状态:', _state)
      
      _state = 'disconnected'
      connected = false
      this.stopHeartbeat()
      
      if (_state === 'connected') {
        // 意外断开，需要重连
        this.handleUnexpectedClose()
      } else {
        // 正常关闭或连接失败
        console.error('[WebSocket] 连接失败，未成功建立连接')
        _state = 'disconnected'
        connected = false
      }
    })
  },

  /**
   * 启动心跳
   */
  startHeartbeat() {
    this.stopHeartbeat()
    heartbeatTimer = setInterval(() => {
      if (socket && _state === 'connected') {
        try {
          socket.send({ data: '\n' })
          _heartbeatMissed++

          // 检查心跳超时
          if (_heartbeatMissed > Constants.WEBSOCKET.MAX_MISSED_HEARTBEATS) {
            console.warn('[WebSocket] Heartbeat timeout, reconnecting...')
            this.handleConnectionError()
          }
        } catch (e) {
          ErrorHandler.logError('Heartbeat send', e)
          this.handleConnectionError()
        }
      }
    }, Constants.WEBSOCKET.HEARTBEAT_INTERVAL)
  },

  /**
   * 停止心跳
   */
  stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  },

  /**
   * 处理连接错误
   */
  handleConnectionError() {
    _state = 'disconnected'
    connected = false
    this.stopHeartbeat()

    // 清理socket
    if (socket) {
      try {
        socket.close()
      } catch (e) {}
      socket = null
    }

    // 尝试重连
    if (_reconnectAttempts < Constants.WEBSOCKET.MAX_RECONNECT_ATTEMPTS) {
      _reconnectAttempts++
      // 指数退避
      const delay = Math.min(
        Constants.WEBSOCKET.RECONNECT_BASE_DELAY * Math.pow(2, _reconnectAttempts),
        Constants.WEBSOCKET.MAX_RECONNECT_DELAY
      )

      console.log(`[WebSocket] Reconnecting... attempt ${_reconnectAttempts}, delay ${delay}ms`)
      reconnectTimer = setTimeout(() => this.connect(), delay)
    } else {
      console.error('[WebSocket] Max reconnection attempts reached')
      wx.showToast({
        title: '连接失败，请刷新页面',
        icon: 'none',
        duration: 3000
      })
    }
  },

  /**
   * 处理意外关闭
   */
  handleUnexpectedClose() {
    this.handleConnectionError()
  },

  /**
   * 订阅目的地
   */
  subscribe(destination, callback) {
    console.log('[WebSocket] ========== subscribe() 被调用 ==========')
    console.log('[WebSocket] 订阅destination:', destination)
    console.log('[WebSocket] 当前所有订阅:', Object.keys(subscriptions))
    console.log('[WebSocket] 连接状态:', _state, 'connected:', connected)
    
    if (!subscriptions[destination]) {
      subscriptions[destination] = []
    }
    subscriptions[destination].push(callback)

    const id = 'sub-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9)
    const frame = STOMP_SUBSCRIBE(id, destination)
    
    console.log('[WebSocket] 订阅ID:', id)
    console.log('[WebSocket] STOMP帧:', frame)
    console.log('[WebSocket] 连接状态:', _state, 'connected:', connected)

    if (connected && socket) {
      try {
        socket.send({ data: frame })
        console.log('[WebSocket] 订阅帧已发送')
      } catch (e) {
        ErrorHandler.logError('Subscribe send', e)
        pendingMsg.push(frame)
        console.log('[WebSocket] 订阅帧加入待发送队列')
      }
    } else {
      pendingMsg.push(frame)
      console.log('[WebSocket] 未连接，订阅帧加入待发送队列')
    }

    return id
  },

  /**
   * 取消订阅
   */
  unsubscribe(destination, callback) {
    if (subscriptions[destination]) {
      subscriptions[destination] = subscriptions[destination].filter(cb => cb !== callback)

      // 如果没有订阅者了，可以清理
      if (subscriptions[destination].length === 0) {
        delete subscriptions[destination]
      }
    }
  },

  /**
   * 发送群组消息
   */
  sendGroup(groupId, msg) {
    console.log('[WebSocket] 发送群组消息, groupId:', groupId, 'msg:', msg)
    console.log('[WebSocket] 连接状态:', _state, 'connected:', connected)

    const frame = STOMP_SEND('/app/chat/group', { ...msg, groupId })
    console.log('[WebSocket] STOMP帧:', frame)

    if (connected && socket) {
      try {
        socket.send({ data: frame })
        console.log('[WebSocket] 群组消息已发送')
      } catch (e) {
        console.error('[WebSocket] 发送群组消息失败:', e)
        ErrorHandler.logError('Send group message', e)
      }
    } else {
      console.warn('[WebSocket] 未连接，消息加入待发送队列')
      pendingMsg.push(frame)
    }
  },

  /**
   * 发送私聊消息
   */
  sendPrivate(toUserId, msg) {
    console.log('[WebSocket] ========== sendPrivate() 被调用 ==========')
    console.log('[WebSocket] 发送私聊消息, toUserId:', toUserId, 'msg:', msg)
    console.log('[WebSocket] 连接状态:', _state, 'connected:', connected)

    const frame = STOMP_SEND('/app/chat/private', { ...msg, toUserId })
    console.log('[WebSocket] STOMP帧:', frame)

    if (connected && socket) {
      try {
        socket.send({ data: frame })
        console.log('[WebSocket] 私聊消息已发送')
      } catch (e) {
        console.error('[WebSocket] 发送私聊消息失败:', e)
        ErrorHandler.logError('Send private message', e)
      }
    } else {
      console.warn('[WebSocket] 未连接，消息加入待发送队列')
      pendingMsg.push(frame)
    }
  },

  /**
   * 断开连接
   */
  disconnect() {
    console.log('[WebSocket] Disconnecting...')

    _state = 'disconnected'
    connected = false
    _reconnectAttempts = 0
    _heartbeatMissed = 0

    this.stopHeartbeat()
    clearTimeout(reconnectTimer)

    if (socket) {
      try {
        socket.send({ data: STOMP_DISCONNECT() })
        socket.close()
      } catch (e) {}
      socket = null
    }

    subscriptions = {}
    pendingMsg = []
  }
}

module.exports = ws