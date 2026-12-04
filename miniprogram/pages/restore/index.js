const { parseBackup } = require('../../core/store')
const { submit, errorMessage, confirmAction } = require('../../ui/forms')

Page({
  data: { source: '', fileName: '', hasText: false },

  inputBackup(event) {
    this.source = event.detail.value
    this.setData({ fileName: '', hasText: Boolean(this.source.trim()) })
  },

  chooseFile() {
    if (typeof wx.chooseMessageFile !== 'function') {
      errorMessage(new Error('当前微信版本无法选取聊天文件，可粘贴 JSON 文本'))
      return
    }
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['json'],
      success: result => {
        try {
          const file = result.tempFiles[0]
          if (file.size > 4 * 1024 * 1024) throw new Error('所选文件超过 4 MB')
          const source = wx.getFileSystemManager().readFileSync(file.path, 'utf8')
          parseBackup(source)
          this.source = source
          this.setData({ source: '', fileName: file.name, hasText: true })
        } catch (error) {
          errorMessage(error)
        }
      },
      fail: result => {
        if (!/cancel/i.test(result.errMsg || '')) errorMessage(new Error('无法读取聊天文件，可粘贴 JSON 文本'))
      }
    })
  },

  clearInput() {
    this.source = ''
    this.setData({ source: '', fileName: '', hasText: false })
  },

  restore() {
    const source = this.source || ''
    try {
      const { plans, events, changes } = parseBackup(source)
      confirmAction('覆盖本机数据', `备份包含 ${plans.length} 套方案、${changes.length} 条临时调整、${events.length} 条个人日程。恢复将覆盖本机现有数据。`, () => {
        submit(this, () => getApp().store.restoreBackup(source))
      })
    } catch (error) {
      errorMessage(error)
    }
  }
})
