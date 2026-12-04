function errorMessage(error) {
  wx.showModal({ title: '操作未完成', content: error.message, showCancel: false, confirmText: '知道了' })
}

function submit(page, save) {
  if (page.submitting) return
  page.submitting = true
  try {
    save()
    wx.navigateBack({ fail: () => { page.submitting = false } })
  } catch (error) {
    page.submitting = false
    errorMessage(error)
  }
}

function confirmAction(title, content, action) {
  wx.showModal({
    title, content, confirmText: '确认',
    success(result) {
      if (result.confirm) action()
    }
  })
}

function invalidPage(message) {
  wx.showModal({
    title: '无法打开', content: message, showCancel: false,
    complete: () => wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/calendar/index' }) })
  })
}

module.exports = { errorMessage, submit, confirmAction, invalidPage }
