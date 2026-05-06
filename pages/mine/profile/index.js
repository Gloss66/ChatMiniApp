const api = require('../../../api/index')
const { setStorage } = require('../../../utils/storage')
const app = getApp()
Page({
  data: { form: { nickname:'', phone:'', email:'', avatar:'' }, pwd: { old:'', new:'' }, saving:false, pwdSaving:false },
  onLoad() {
    const u = app.globalData.userInfo || {}
    this.setData({ form: { nickname: u.nickname||'', phone: u.phone||'', email: u.email||'', avatar: u.avatar||'' } })
  },
  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.key}`]: e.detail.value }) },
  onPwd(e)   { this.setData({ [`pwd.${e.currentTarget.dataset.key}`]:  e.detail.value }) },

  changeAvatar() {
    wx.chooseMedia({ count:1, mediaType:['image'],
      success: async (res) => {
        wx.showLoading({ title:'上传中' })
        try {
          const r = await api.uploadAvatar(res.tempFiles[0].tempFilePath)
          this.setData({ 'form.avatar': r.data })
          app.globalData.userInfo.avatar = r.data
          setStorage('userInfo', app.globalData.userInfo)
          wx.showToast({ title:'头像已更新' })
        } catch {}
        wx.hideLoading()
      }
    })
  },

  async saveProfile() {
    this.setData({ saving: true })
    const { nickname, phone, email } = this.data.form
    try {
      await api.updateProfile({ nickname, phone, email })
      Object.assign(app.globalData.userInfo, { nickname, phone, email })
      setStorage('userInfo', app.globalData.userInfo)
      wx.showToast({ title: '已保存' })
    } catch {}
    this.setData({ saving: false })
  },

  async changePwd() {
    const { old: oldPwd, new: newPwd } = this.data.pwd
    if (!oldPwd || !newPwd) return wx.showToast({ title:'请填写密码', icon:'none' })
    if (newPwd.length < 6) return wx.showToast({ title:'新密码至少6位', icon:'none' })
    this.setData({ pwdSaving: true })
    try {
      // wx.showToast({ title:'修改成功,请重新登录',icon:'none' })
      wx.showModal({
        title:'密码修改',
        content:'修改后需要重新登录,是否修改？',
        confirmText:'修改',
        cancelText:'取消',
        async success(res){
          if(res.confirm){
            await api.changePassword(oldPwd, newPwd)
            setTimeout(() => wx.reLaunch({ url: '/pages/auth/login' }), 1500)
          }else{}
        }
      })
    } catch {}
    this.setData({ pwdSaving: false })
  }
})
