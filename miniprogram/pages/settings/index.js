const { errorMessage } = require('../../ui/forms')

Page({
  data: { readIssue: '', planCount: 0, eventCount: 0, changeCount: 0 },

  onShow() {
    const store = getApp().store
    const state = store.get()
    this.setData({
      readIssue: store.readIssue(), planCount: state.plans.length,
      eventCount: state.events.length, changeCount: state.changes.length
    })
  },

  copyBackup() {
    try {
      const data = getApp().store.exportBackup()
      wx.setClipboardData({ data, fail: () => errorMessage(new Error('复制失败，请试用 JSON 文件导出')) })
    } catch (error) {
      errorMessage(error)
    }
  },

  shareBackup() {
    if (this.sharing) return
    try {
      if (typeof wx.shareFileMessage !== 'function') throw new Error('当前微信版本无法发送文件，可使用复制 JSON')
      const data = getApp().store.exportBackup()
      const fileName = '倒班日历-备份.json'
      const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`
      wx.getFileSystemManager().writeFileSync(filePath, data, 'utf8')
      this.sharing = true
      wx.shareFileMessage({
        filePath, fileName,
        fail: result => {
          if (!/cancel/i.test(result.errMsg || '')) errorMessage(new Error('未能发送文件，可使用复制 JSON'))
        },
        complete: () => { this.sharing = false }
      })
    } catch (error) {
      this.sharing = false
      errorMessage(error)
    }
  },

  openRestore() { wx.navigateTo({ url: '/pages/restore/index' }) }
})
