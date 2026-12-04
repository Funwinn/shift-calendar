const { MIN_DATE, MAX_DATE, todayKey, clampDate, offsetMonth, monthLength } = require('../../core/date')
const { calendarView, weekdays } = require('../../ui/calendar')

Page({
  data: { weekdays, minDate: MIN_DATE, maxDate: MAX_DATE, cells: [], events: [], detail: null },

  onShareAppMessage() {
    return {
      title: '颠倒日历',
      path: '/pages/calendar/index',
      imageUrl: '/assets/share-card.png'
    }
  },

  onShow() {
    this.today = clampDate(todayKey())
    this.renderDate(this.data.selectedDate || this.today)
  },

  renderDate(selectedDate) {
    const month = selectedDate.slice(0, 7)
    const [year, monthNumber] = month.split('-').map(Number)
    const store = getApp().store
    const state = store.get()
    this.setData({
      month, selectedDate, year, monthNumber, readIssue: store.readIssue(),
      atStart: month === MIN_DATE.slice(0, 7), atEnd: month === MAX_DATE.slice(0, 7),
      ...calendarView(state, month, selectedDate, this.today)
    })
  },

  moveMonth(direction) {
    const month = offsetMonth(this.data.month, direction)
    if (month < MIN_DATE.slice(0, 7) || month > MAX_DATE.slice(0, 7)) return
    const day = Math.min(Number(this.data.selectedDate.slice(8)), monthLength(month))
    this.renderDate(`${month}-${String(day).padStart(2, '0')}`)
  },

  previousMonth() { this.moveMonth(-1) },
  nextMonth() { this.moveMonth(1) },
  goToday() {
    this.today = clampDate(todayKey())
    this.renderDate(this.today)
  },

  pickMonth(event) {
    const month = event.detail.value.slice(0, 7)
    this.renderDate(month === this.today.slice(0, 7) ? this.today : `${month}-01`)
  },

  selectDate(event) {
    if (Date.now() - (this.lastSwipe || 0) < 240) return
    this.renderDate(event.currentTarget.dataset.date)
  },

  startSwipe(event) {
    this.touchStart = event.touches.length === 1 ? event.touches[0] : null
  },

  endSwipe(event) {
    const start = this.touchStart
    this.touchStart = null
    if (!start || !event.changedTouches.length) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - start.clientX
    const dy = touch.clientY - start.clientY
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      this.lastSwipe = Date.now()
      this.moveMonth(dx < 0 ? 1 : -1)
    }
  },

  cancelSwipe() { this.touchStart = null },

  openPlans() { wx.switchTab({ url: '/pages/plans/index' }) },

  editChange() {
    const { selectedDate, planId } = this.data
    wx.navigateTo({ url: `/pages/change-editor/index?date=${selectedDate}&planId=${planId}` })
  },

  openEvent(event) {
    const eventId = event.currentTarget.dataset.id
    const query = eventId ? `id=${eventId}` : `date=${this.data.selectedDate}`
    wx.navigateTo({
      url: `/pages/event-editor/index?${query}`,
      events: { savedEvent: date => this.renderDate(date) }
    })
  }
})
