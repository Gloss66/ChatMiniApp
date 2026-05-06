/**
 * 全局常量定义
 * 统一管理应用中的各种常量，避免魔法数字
 */

module.exports = {
  // ==================== 消息类型 ====================
  MESSAGE_TYPE: {
    TEXT: 1,      // 文本消息
    IMAGE: 2,     // 图片消息
    VIDEO: 3      // 视频消息
  },

  // ==================== 帖子类型 ====================
  POST_TYPE: {
    NORMAL: 1,    // 普通帖子
    VIDEO: 2      // 视频帖子
  },

  // ==================== 收藏类型 ====================
  FAVORITE_TYPE: {
    MESSAGE: 1,   // 消息
    PRODUCT: 2,   // 商品
    POST: 3       // 帖子
  },

  // ==================== 用户角色 ====================
  USER_ROLE: {
    USER: 0,      // 普通用户
    ADMIN: 1      // 管理员
  },

  // ==================== WebSocket配置 ====================
  WEBSOCKET: {
    HEARTBEAT_INTERVAL: 10000,        // 心跳间隔（毫秒）
    MAX_MISSED_HEARTBEATS: 3,         // 最大允许丢失的心跳数
    RECONNECT_BASE_DELAY: 3000,       // 基础重连延迟（毫秒）
    MAX_RECONNECT_DELAY: 30000,       // 最大重连延迟（毫秒）
    MAX_RECONNECT_ATTEMPTS: 5         // 最大重连次数
  },

  // ==================== 分页配置 ====================
  PAGINATION: {
    DEFAULT_PAGE_SIZE: 10,            // 默认每页数量
    MAX_PAGE_SIZE: 50                 // 最大每页数量
  },

  // ==================== 文件上传配置 ====================
  UPLOAD: {
    MAX_IMAGE_SIZE: 5 * 1024 * 1024,  // 最大图片大小（5MB）
    MAX_VIDEO_SIZE: 100 * 1024 * 1024,// 最大视频大小（100MB）
    ALLOWED_IMAGE_FORMATS: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    ALLOWED_VIDEO_FORMATS: ['mp4', 'mov']
  },

  // ==================== 缓存配置 ====================
  STORAGE: {
    TOKEN_KEY: 'token',               // Token存储键
    USER_INFO_KEY: 'userInfo',        // 用户信息存储键
    MAX_CACHE_SIZE: 10 * 1024 * 1024  // 最大缓存大小（10MB）
  },

  // ==================== API配置 ====================
  API: {
    BASE_URL_KEY: 'baseUrl',          // 基础URL配置键
    TIMEOUT: 10000                    // 请求超时时间（毫秒）
  },

  // ==================== UI配置 ====================
  UI: {
    TOAST_DURATION_SHORT: 1500,       // 短Toast显示时间
    TOAST_DURATION_NORMAL: 2000,      // 普通Toast显示时间
    TOAST_DURATION_LONG: 3000,        // 长Toast显示时间
    DEBOUNCE_DELAY: 300               // 防抖延迟（毫秒）
  }
}
