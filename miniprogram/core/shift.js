const { addDays, dayNumber, monthLength } = require('./date')

const CHANGE_TYPES = [
  { id: 'none', label: '按原排班' },
  { id: 'swap', label: '临时调班' },
  { id: 'annual', label: '年休假' },
  { id: 'leave', label: '请假' }
]

function timeMinutes(time) {
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error('时间格式应为 HH:mm')
  }
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function shiftInterval(date, shift) {
  if (shift.isRest) return null
  const start = timeMinutes(shift.start)
  const end = timeMinutes(shift.end)
  if (start === end) throw new Error('上下班时间不能相同')
  const overnight = end < start
  return {
    startDate: date,
    endDate: overnight ? addDays(date, 1) : date,
    start: shift.start,
    end: shift.end,
    overnight,
    minutes: end - start + (overnight ? 1440 : 0)
  }
}

function cyclePosition(plan, date) {
  const offset = dayNumber(date) - dayNumber(plan.anchorDate)
  const size = plan.sequence.length
  const index = (offset + plan.anchorPosition - 1) % size
  return (index + size) % size + 1
}

function resolveDay(plan, date, change) {
  const position = cyclePosition(plan, date)
  const scheduled = plan.shifts.find(item => item.id === plan.sequence[position - 1])
  let effective = scheduled
  if (change && change.type === 'swap') {
    effective = plan.shifts.find(item => item.id === change.shiftId)
  }
  if (change && (change.type === 'annual' || change.type === 'leave')) {
    const label = CHANGE_TYPES.find(item => item.id === change.type).label
    effective = { name: label, color: '#888694', isRest: true }
  }
  const interval = shiftInterval(date, effective)
  const overtimeMinutes = change ? change.overtimeMinutes : 0
  return {
    position, scheduled, effective, interval, overtimeMinutes,
    isWorkingDay: !effective.isRest || overtimeMinutes > 0,
    minutes: (interval ? interval.minutes : 0) + overtimeMinutes
  }
}

function monthSummary(plan, month, changes) {
  let workDays = 0
  let restDays = 0
  let minutes = 0
  const days = monthLength(month)
  for (let day = 1; day <= days; day += 1) {
    const date = `${month}-${String(day).padStart(2, '0')}`
    const shift = resolveDay(plan, date, changes[date])
    if (shift.isWorkingDay) workDays += 1
    else restDays += 1
    minutes += shift.minutes
  }
  return { workDays, restDays, minutes }
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (!remainder) return `${hours}小时`
  return hours ? `${hours}小时${remainder}分` : `${remainder}分`
}

module.exports = { CHANGE_TYPES, timeMinutes, shiftInterval, cyclePosition, resolveDay, monthSummary, formatDuration }
