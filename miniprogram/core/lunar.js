const { MIN_DATE, dayNumber, isSupportedDate } = require('./date')
const { months, solarTerms, termNames } = require('./lunar-data')

const monthNames = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊']
const digits = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const solarFestivals = { '01-01': '元旦', '05-01': '劳动节', '10-01': '国庆节' }
const lunarFestivals = {
  '1-1': '春节', '1-15': '元宵节', '5-5': '端午节', '7-7': '七夕', '8-15': '中秋节',
  '9-9': '重阳节', '12-8': '腊八节'
}

function lunarDayName(day) {
  if (day <= 10) return `初${digits[day - 1]}`
  if (day < 20) return `十${digits[day - 11]}`
  if (day === 20) return '二十'
  if (day === 30) return '三十'
  return `廿${digits[day - 21]}`
}

function monthIndex(number) {
  let start = 0
  let end = months.length - 1
  while (start < end) {
    const middle = Math.ceil((start + end) / 2)
    if (months[middle][0] <= number) start = middle
    else end = middle - 1
  }
  return start
}

function lunarInfo(date) {
  if (!isSupportedDate(date)) return null
  const number = dayNumber(date)
  const index = monthIndex(number)
  const [monthStart, month] = months[index]
  const day = number - monthStart + 1
  const monthName = `${month < 0 ? '闰' : ''}${monthNames[Math.abs(month) - 1]}月`
  const dayName = lunarDayName(day)
  const terms = solarTerms[Number(date.slice(0, 4)) - Number(MIN_DATE.slice(0, 4))]
  const monthTerm = (Number(date.slice(5, 7)) - 1) * 2
  const solarDay = date.slice(8)
  const termIndex = [monthTerm, monthTerm + 1].find(item => terms.slice(item * 2, item * 2 + 2) === solarDay)
  const solarTerm = termNames[termIndex] || ''
  const isEve = months[index + 1][1] === 1 && months[index + 1][0] === number + 1
  const festivals = [
    solarFestivals[date.slice(5)], isEve ? '除夕' : lunarFestivals[`${month}-${day}`],
    solarTerm === '清明' ? '清明节' : ''
  ].filter(Boolean)
  return {
    month, day, monthName, dayName, solarTerm, festivals,
    label: festivals[0] || solarTerm || (day === 1 ? monthName : dayName)
  }
}

module.exports = { lunarInfo }
