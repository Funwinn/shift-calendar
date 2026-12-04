const DAY_MS = 86400000
const MIN_DATE = '1901-01-01'
const MAX_DATE = '2100-12-31'

function dateKey(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function dayNumber(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    throw new Error('日期格式应为 YYYY-MM-DD')
  }
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  if (dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()) !== key) {
    throw new Error('日期无效')
  }
  return date.getTime() / DAY_MS
}

function fromDayNumber(number) {
  const date = new Date(number * DAY_MS)
  return dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

function addDays(key, count) {
  return fromDayNumber(dayNumber(key) + count)
}

function isSupportedDate(key) {
  if (typeof key !== 'string' || key < MIN_DATE || key > MAX_DATE) return false
  try {
    dayNumber(key)
    return true
  } catch (error) {
    return false
  }
}

function todayKey(date = new Date()) {
  return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

function clampDate(key) {
  return key < MIN_DATE ? MIN_DATE : key > MAX_DATE ? MAX_DATE : key
}

function monthLength(monthKey) {
  dayNumber(`${monthKey}-01`)
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month, 0)
  return date.getUTCDate()
}

function offsetMonth(monthKey, count) {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1 + count, 1)
  return dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, 1).slice(0, 7)
}

function weekDay(key) {
  return new Date(dayNumber(key) * DAY_MS).getUTCDay()
}

module.exports = {
  MIN_DATE, MAX_DATE, dateKey, dayNumber, fromDayNumber, addDays,
  isSupportedDate, todayKey, clampDate, monthLength, offsetMonth, weekDay
}
