const { request, upload } = require('../utils/request')

// ── 用户 ──────────────────────────────────────────────
const login      = (username, password) => request('/user/login',    'POST', { username, password })
const register   = (data)               => request('/user/register', 'POST', data)
const getMe      = ()                   => request('/user/me')
const getUserInfo = (userId)            => request('/user/info/' + userId)
const updateProfile  = (data)           => request('/user/profile',  'PUT', data)
const changePassword = (oldPassword, newPassword) =>
  request('/user/password', 'PUT', { oldPassword, newPassword })
const searchUser  = (keyword)  => request('/user/search', 'GET', null, true, { keyword })
const uploadAvatar = (filePath) => upload('/user/avatar', filePath, 'file', true)

// ── 好友 ──────────────────────────────────────────────
const getContacts  = ()                 => request('/friend/contacts')
const getPending   = ()                 => request('/friend/pending')
const applyFriend  = (targetId)         => request('/friend/apply',  'POST', { targetId })
const handleApply  = (applyId, action)  => request('/friend/handle', 'PUT', { applyId, action })
const updateRemark = (friendId, remark) => request('/friend/remark', 'PUT', { friendId, remark })
const deleteFriend = (friendId)         => request('/friend/' + friendId, 'DELETE')
const checkFriend  = (friendId)         => request('/friend/check',  'GET', null, true, { friendId })

// ── 群组 ──────────────────────────────────────────────
const getMyGroups     = ()                 => request('/group/my')
const createGroup     = (name, memberIds)  =>
  request('/group/create?name='+name, 'POST', { memberIds: memberIds || [] })
const getGroupMembers = (groupId)          => request('/group/members', 'GET', null, true, { groupId })
const inviteGroup     = (groupId, userIds) =>
  request('/group/invite', 'POST', { groupId, userIds: userIds || [] })
const quitGroup       = (groupId)          => request('/group/quit',   'DELETE', null, true, { groupId })
const updateNotice    = (groupId, notice)  => request('/group/notice', 'PUT', { groupId, notice })

// ── 消息 ──────────────────────────────────────────────
const getPrivateHistory = (otherId, page=1, size=20) => request('/message/private', 'GET', null, true, { otherId, page, size })
const getGroupHistory   = (groupId, page=1, size=20) => request('/message/group',   'GET', null, true, { groupId, page, size })
const markRead    = (fromId) => request('/message/read', 'PUT', { fromId })
const syncMessages = (msgs)  => request('/message/sync', 'POST', msgs)
const pullMessages = ()      => request('/message/pull')

// ── 收藏 ──────────────────────────────────────────────
const addFavorite    = (targetType, targetId, note='') =>
  request('/favorite/add', 'POST', { targetType, targetId, note })
const addFavoriteWithDetail = (favData) =>
  request('/favorite/add', 'POST', favData)
const removeFavorite = (favId)      => request('/favorite/' + favId, 'DELETE')
const removeFavoriteByTarget = (targetType, targetId) =>
  request('/favorite/remove', 'DELETE', { targetType, targetId })
const getFavorites   = (targetType) => request('/favorite/list', 'GET', null, true, targetType ? { targetType } : {})
const getMessageFavorites = () =>
  request('/favorite/messages', 'GET')
const getFavoritedMessageIds = () =>
  request('/favorite/message/ids', 'GET')
const checkFavorited = (targetType, targetId) =>
  request('/favorite/status', 'GET', null, true, { targetType, targetId })

// ── 商品 ──────────────────────────────────────────────
const searchProducts   = (keyword='', category='', page=1, size=10) =>
  request('/product/search', 'GET', null, true, { keyword, category, page, size })
const getProductDetail = (id)        => request('/product/detail/' + id)
const getMyProducts    = ()          => request('/product/my')
const publishProduct   = (data)      => request('/product/publish', 'POST', data)
const deleteProduct    = (productId)  => request('/product/' + productId, 'DELETE')
const toggleShelf = (productId, status) =>
  request('/product/shelf', 'PUT', { productId, status })
const uploadProductImg = (filePath)  => upload('/product/images', filePath, 'files', true)

// ── 购物车 ────────────────────────────────────────────
const getCart    = ()                      => request('/cart/list')
const addToCart  = (productId, quantity=1) => request('/cart/add', 'POST', { productId, quantity })
const removeCart = (cartId)                => request('/cart/' + cartId, 'DELETE')

// ── 订单 ──────────────────────────────────────────────
const createOrder = (productId, quantity, address) =>
  request('/order/create', 'POST', { productId, quantity, address })
const getMyOrders = (role='buyer') => request('/order/list', 'GET', null, true, { role })
const updateOrder = (orderId, status) =>
  request('/order/status', 'PUT', { orderId, status })
const deleteOrder = (orderId) =>
  request('/order/' + orderId, 'DELETE')

// ── 论坛 ──────────────────────────────────────────────
const getPosts      = (type, page=1, size=10) => {
  // 只在 type 有值时才添加到参数中
  const params = type !== undefined ? { type, page, size } : { page, size }
  return request('/forum/list', 'GET', null, true, params)
}
const getPostDetail = (id)                    => request('/forum/detail/' + id)
const publishPost   = (data)                  => request('/forum/publish', 'POST', data)
const deletePost    = (id)                    => request('/forum/' + id, 'DELETE')
const addComment    = (postId, parentId, content) =>
  request('/forum/comment', 'POST', { postId, parentId, content })
const getComments   = (postId) => request('/forum/comments', 'GET', null, true, { postId })
const likePost      = (postId) => request('/forum/like/' + postId, 'POST')
const unlikePost    = (postId) => request('/forum/unlike/' + postId, 'DELETE')
const checkLike     = (postId) => request('/forum/like/status', 'GET', null, true, { postId })
const uploadPostVideo = (filePath) => upload('/file/video', filePath, 'file', false)
const uploadImage     = (filePath) => upload('/file/image', filePath, 'file', false)

module.exports = {
  login, register, getMe, getUserInfo, updateProfile, changePassword, searchUser, uploadAvatar,
  getContacts, getPending, applyFriend, handleApply, updateRemark, deleteFriend, checkFriend,
  getMyGroups, createGroup, getGroupMembers, inviteGroup, quitGroup, updateNotice,
  getPrivateHistory, getGroupHistory, markRead, syncMessages, pullMessages,
  addFavorite, addFavoriteWithDetail, removeFavorite, removeFavoriteByTarget, getFavorites, getMessageFavorites, getFavoritedMessageIds, checkFavorited,
  searchProducts, getProductDetail, getMyProducts, publishProduct, deleteProduct, toggleShelf, uploadProductImg,
  getCart, addToCart, removeCart,
  createOrder, getMyOrders, updateOrder, deleteOrder,
  getPosts, getPostDetail, publishPost, deletePost, addComment, getComments, likePost, unlikePost, checkLike,
  uploadPostVideo, uploadImage
}