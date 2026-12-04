const { MIN_DATE, MAX_DATE } = require('../../core/date')
const { templatePlan, newId } = require('../../core/defaults')
const { MAX_CYCLE } = require('../../core/data')
const { submit, errorMessage, invalidPage } = require('../../ui/forms')

Page({
  data: { minDate: MIN_DATE, maxDate: MAX_DATE, maxCycle: MAX_CYCLE, plan: null },

  onLoad(options) {
    const saved = options.id && getApp().store.get().plans.find(item => item.id === options.id)
    if (options.id && !saved) {
      invalidPage('排班方案已不存在')
      return
    }
    let plan = saved
    if (!plan) {
      plan = { ...templatePlan(), id: newId('plan') }
      if (options.template !== '1') {
        plan.name = ''
        plan.shifts = plan.shifts.filter(shift => shift.id === 'day' || shift.id === 'rest')
        plan.sequence = ['day', 'rest']
      }
    }
    this.setData({ isTemplate: !saved && options.template === '1', title: saved ? '编辑方案' : '新建方案' })
    this.setPlan({ ...plan, sequence: [...plan.sequence], shifts: [...plan.shifts] })
  },

  setPlan(plan) {
    const positions = plan.sequence.map((_, index) => `第 ${index + 1} 天`)
    const shiftIndexes = new Map(plan.shifts.map((shift, index) => [shift.id, index]))
    const cycle = plan.sequence.map((id, index) => {
      const shiftIndex = shiftIndexes.get(id)
      return { day: index + 1, shiftIndex, ...plan.shifts[shiftIndex] }
    })
    const shifts = plan.shifts.map(shift => ({
      ...shift, hours: shift.isRest ? '休息类型' : `${shift.start}–${shift.end < shift.start ? '次日 ' : ''}${shift.end}`
    }))
    this.setData({ plan, cycle, shifts, positions, lengthInput: String(plan.sequence.length) })
  },

  inputName(event) { this.setData({ 'plan.name': event.detail.value }) },
  pickDate(event) { this.setData({ 'plan.anchorDate': event.detail.value }) },
  pickAnchor(event) { this.setData({ 'plan.anchorPosition': Number(event.detail.value) + 1 }) },
  inputLength(event) { this.setData({ lengthInput: event.detail.value }) },

  setSequence(sequence) {
    const plan = this.data.plan
    this.setPlan({ ...plan, sequence, anchorPosition: Math.min(plan.anchorPosition, sequence.length) })
  },

  applyLength() {
    const { plan, lengthInput } = this.data
    const length = Number(lengthInput)
    if (!/^\d+$/.test(lengthInput) || length < 1 || length > MAX_CYCLE) {
      errorMessage(new Error(`周期天数应为 1 至 ${MAX_CYCLE} 的整数`))
      return false
    }
    const fillShift = plan.shifts.find(shift => shift.isRest) || plan.shifts[0]
    const sequence = Array.from({ length }, (_, index) => plan.sequence[index] || fillShift.id)
    this.setSequence(sequence)
    return true
  },

  pickCycleShift(event) {
    const index = event.currentTarget.dataset.index
    const shift = this.data.plan.shifts[Number(event.detail.value)]
    const sequence = [...this.data.plan.sequence]
    sequence[index] = shift.id
    this.setSequence(sequence)
  },

  moveDay(event) {
    const { index, direction } = event.currentTarget.dataset
    const target = Number(index) + Number(direction)
    const sequence = [...this.data.plan.sequence]
    if (target < 0 || target >= sequence.length) return
    const moved = sequence[index]
    sequence[index] = sequence[target]
    sequence[target] = moved
    this.setSequence(sequence)
  },

  editShift(event) {
    const id = event.currentTarget.dataset.id
    const shift = this.data.plan.shifts.find(item => item.id === id)
    if (!shift && this.data.plan.shifts.length >= MAX_CYCLE) {
      errorMessage(new Error(`最多支持 ${MAX_CYCLE} 种班次`))
      return
    }
    const inCycle = shift && this.data.plan.sequence.includes(id)
    wx.navigateTo({
      url: '/pages/shift-editor/index',
      events: {
        saveShift: item => {
          const plan = this.data.plan
          const shifts = id ? plan.shifts.map(current => current.id === id ? item : current) : [...plan.shifts, item]
          this.setPlan({ ...plan, shifts })
        },
        removeShift: () => {
          const plan = this.data.plan
          this.setPlan({ ...plan, shifts: plan.shifts.filter(item => item.id !== id) })
        }
      },
      success: result => result.eventChannel.emit('draft', { shift, inCycle })
    })
  },

  savePlan() {
    if (this.data.lengthInput !== String(this.data.plan.sequence.length) && !this.applyLength()) return
    submit(this, () => getApp().store.savePlan(this.data.plan))
  }
})
