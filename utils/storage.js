const getStorage = (key) => {
  try { return wx.getStorageSync(key) || null } catch { return null }
}
const setStorage = (key, val) => {
  try { wx.setStorageSync(key, val) } catch {}
}
const removeStorage = (key) => {
  try { wx.removeStorageSync(key) } catch {}
}
module.exports = { getStorage, setStorage, removeStorage }
