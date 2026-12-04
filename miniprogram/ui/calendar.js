const { addDays, isSupportedDate, monthLength, weekDay } = require('../core/date')
const { lunarInfo } = require('../core/lunar')
const { resolveDay, monthSummary, formatDuration } = require('../core/shift')
const { activePlan, changesForPlan, eventsInRange } = require('../core/data')

const weekdays = ['一', '二', '三', '四', '五', '六', '日']

function calendarView(state, month, selectedDate, today) {
  const plan = activePlan(state)
  const changes = changesForPlan(state, plan.id)
  const firstOfMonth = `${month}-01`
  const leading = (weekDay(firstOfMonth) + 6) % 7
  const length = monthLength(month)
  const firstCell = addDays(firstOfMonth, -leading)
  const cellCount = Math.ceil((leading + length) / 7) * 7
  const lastCell = addDays(firstCell, cellCount - 1)
  const eventDays = new Set(eventsInRange(state, firstCell, lastCell).map(event => event.date))

  const cells = Array.from({ length: cellCount }, (_, index) => {
    const date = addDays(firstCell, index)
    const day = Number(date.slice(8))
    if (!isSupportedDate(date)) return { date, disabled: true }
    const lunar = lunarInfo(date)
    const shift = resolveDay(plan, date, changes[date])
    const hasEvent = eventDays.has(date)
    const hasOvertime = shift.overtimeMinutes > 0
    return {
      date, day, today: date === today, selected: date === selectedDate, outside: date.slice(0, 7) !== month,
      lunar: lunar.label, festival: lunar.festivals.length > 0, shiftName: shift.effective.name,
      color: shift.effective.color, hasEvent, hasOvertime,
      ariaLabel: `${date} ${lunar.label} ${shift.effective.name}${hasOvertime ? ' 加班' : ''}${hasEvent ? ' 有个人日程' : ''}`
    }
  })

  const selection = resolveDay(plan, selectedDate, changes[selectedDate])
  const lunar = lunarInfo(selectedDate)
  const [, monthNumber, day] = selectedDate.split('-').map(Number)
  const interval = selection.interval
  const change = changes[selectedDate]
  const events = eventsInRange(state, selectedDate).map(event => ({
    ...event, timeLabel: event.start ? `${event.start}${event.end ? ` – ${event.end}` : ''}` : '全天'
  }))
  const stats = monthSummary(plan, month, changes)

  return {
    cells, events, planId: plan.id, planName: plan.name,
    summary: { ...stats, hours: Number((stats.minutes / 60).toFixed(2)) },
    detail: {
      title: `${monthNumber}月${day}日 · 星期${weekdays[(weekDay(selectedDate) + 6) % 7]}`,
      lunarLabel: [`农历${lunar.monthName}${lunar.dayName}`, ...lunar.festivals,
        lunar.solarTerm === '清明' ? '' : lunar.solarTerm].filter(Boolean).join(' · '),
      position: selection.position,
      shiftName: selection.effective.name, color: selection.effective.color,
      original: change && change.type !== 'none' ? selection.scheduled.name : '',
      adjusted: Boolean(change),
      timeLabel: interval ? `${interval.start}–${interval.overnight ? '次日 ' : ''}${interval.end}` : '',
      overtime: selection.overtimeMinutes ? formatDuration(selection.overtimeMinutes) : '',
      note: change ? change.note : ''
    }
  }
}

module.exports = { calendarView, weekdays }
