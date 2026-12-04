const { MIN_DATE, MAX_DATE, isSupportedDate } = require('../../core/date')
const { COLORS, newId } = require('../../core/defaults')
const { submit, confirmAction, invalidPage } = require('../../ui/forms')

Page({
  data: { colors: COLORS, minDate: MIN_DATE, maxDate: MAX_DATE, draft: null, editing: false },

  onLoad(options) {
    const saved = options.id && getApp().store.get().events.find(item => item.id === options.id)
    if (!saved && (options.id || !isSupportedDate(options.date))) {
      invalidPage('该日程或日期已不存在')
      return
    }
    const draft = saved || { id: newId('event'), date: options.date, title: '', start: '', end: '', color: COLORS[2].value, note: '' }
    this.setData({ draft: { ...draft }, editing: Boolean(saved) })
  },

  inputTitle(event) { this.setData({ 'draft.title': event.detail.value }) },
  inputNote(event) { this.setData({ 'draft.note': event.detail.value }) },
  pickDate(event) { this.setData({ 'draft.date': event.detail.value }) },
  pickStart(event) { this.setData({ 'draft.start': event.detail.value }) },
  pickEnd(event) { this.setData({ 'draft.end': event.detail.value }) },
  pickColor(event) { this.setData({ 'draft.color': event.currentTarget.dataset.color }) },
  clearTimes() { this.setData({ 'draft.start': '', 'draft.end': '' }) },
  clearEnd() { this.setData({ 'draft.end': '' }) },

  saveEvent() {
    submit(this, () => {
      getApp().store.saveEvents([this.data.draft])
      this.getOpenerEventChannel().emit('savedEvent', this.data.draft.date)
    })
  },

  removeEvent() {
    confirmAction('删除个人日程', `将删除「${this.data.draft.title}」。`, () => {
      submit(this, () => getApp().store.removeEvent(this.data.draft.id))
    })
  }
})
