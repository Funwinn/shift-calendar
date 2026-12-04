const { isSupportedDate } = require('../../core/date')
const { changesForPlan } = require('../../core/data')
const { CHANGE_TYPES, resolveDay } = require('../../core/shift')
const { submit, confirmAction, invalidPage } = require('../../ui/forms')

Page({
  data: { types: CHANGE_TYPES, ready: false },

  onLoad(options) {
    const state = getApp().store.get()
    const plan = state.plans.find(item => item.id === options.planId)
    const date = options.date
    if (!plan || !isSupportedDate(date)) {
      invalidPage('该日期或排班方案已不存在')
      return
    }
    const original = resolveDay(plan, date)
    const change = changesForPlan(state, plan.id)[date]
    const typeIndex = change ? CHANGE_TYPES.findIndex(type => type.id === change.type) : 0
    const shiftIndex = plan.shifts.findIndex(shift => shift.id === (change && change.shiftId || original.scheduled.id))
    this.setData({
      ready: true, date, planId: plan.id, planName: plan.name, shifts: plan.shifts,
      originalName: original.scheduled.name, typeIndex, shiftIndex,
      overtime: change && change.overtimeMinutes ? String(change.overtimeMinutes) : '',
      note: change ? change.note : '', hasChange: Boolean(change)
    })
  },

  pickType(event) { this.setData({ typeIndex: Number(event.detail.value) }) },
  pickShift(event) { this.setData({ shiftIndex: Number(event.detail.value) }) },
  inputOvertime(event) { this.setData({ overtime: event.detail.value }) },
  inputNote(event) { this.setData({ note: event.detail.value }) },

  saveChange() {
    const { date, planId, typeIndex, shifts, shiftIndex, overtime, note } = this.data
    submit(this, () => getApp().store.saveChange({
      date, planId, type: CHANGE_TYPES[typeIndex].id, shiftId: shifts[shiftIndex].id,
      overtimeMinutes: /^\d*$/.test(overtime) ? Number(overtime) : NaN, note
    }))
  },

  clearChange() {
    const { planId, date } = this.data
    confirmAction('清除当日调整', '该日将恢复原排班，并移除加班记录和调整备注。', () => {
      submit(this, () => getApp().store.removeChange(planId, date))
    })
  }
})
