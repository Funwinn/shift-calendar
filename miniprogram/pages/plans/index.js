const { errorMessage, confirmAction } = require('../../ui/forms')

Page({
  data: { plans: [], activePlanId: '', readIssue: '' },

  onShow() {
    const store = getApp().store
    const { plans, activePlanId } = store.get()
    this.setData({ plans, activePlanId, readIssue: store.readIssue() })
  },

  newPlan() { wx.navigateTo({ url: '/pages/plan-editor/index' }) },
  useTemplate() { wx.navigateTo({ url: '/pages/plan-editor/index?template=1' }) },

  editPlan(event) {
    wx.navigateTo({ url: `/pages/plan-editor/index?id=${event.currentTarget.dataset.id}` })
  },

  activatePlan(event) {
    const id = event.currentTarget.dataset.id
    try {
      getApp().store.setActivePlan(id)
      this.setData({ activePlanId: id })
    } catch (error) {
      errorMessage(error)
    }
  },

  deletePlan(event) {
    const id = event.currentTarget.dataset.id
    const plan = this.data.plans.find(item => item.id === id)
    confirmAction('删除方案', `将删除「${plan.name}」及其临时调整。`, () => {
      try {
        getApp().store.removePlan(id)
        this.onShow()
      } catch (error) {
        errorMessage(error)
      }
    })
  }
})
