const { COLORS, newId } = require('../../core/defaults')
const { normalizeShift } = require('../../core/data')
const { submit, confirmAction } = require('../../ui/forms')

Page({
  data: { colors: COLORS, draft: null, canRemove: false, inCycle: false },

  onLoad() {
    this.channel = this.getOpenerEventChannel()
    this.channel.on('draft', ({ shift, inCycle }) => {
      const draft = shift || { id: newId('shift'), name: '', color: COLORS[0].value, isRest: false, start: '08:00', end: '16:00' }
      this.setData({ draft: { ...draft }, canRemove: Boolean(shift), inCycle: Boolean(inCycle) })
    })
  },

  inputName(event) { this.setData({ 'draft.name': event.detail.value }) },
  inputColor(event) { this.setData({ 'draft.color': event.detail.value.toUpperCase() }) },
  pickColor(event) { this.setData({ 'draft.color': event.currentTarget.dataset.color }) },
  setRest(event) {
    const draft = this.data.draft
    this.setData({ draft: { ...draft, isRest: event.detail.value, start: draft.start || '08:00', end: draft.end || '16:00' } })
  },
  pickStart(event) { this.setData({ 'draft.start': event.detail.value }) },
  pickEnd(event) { this.setData({ 'draft.end': event.detail.value }) },

  saveShift() {
    submit(this, () => this.channel.emit('saveShift', normalizeShift(this.data.draft)))
  },

  removeShift() {
    if (this.data.inCycle) return
    confirmAction('删除班次', `将从方案草稿中删除「${this.data.draft.name}」。`, () => {
      submit(this, () => this.channel.emit('removeShift'))
    })
  }
})
