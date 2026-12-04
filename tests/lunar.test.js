const test = require('node:test')
const assert = require('node:assert/strict')
const { lunarInfo } = require('../miniprogram/core/lunar')

test('农历支持范围两端、跨年与闰月', () => {
  assert.equal(lunarInfo('1901-01-01').dayName, '十一')
  assert.equal(lunarInfo('2100-12-31').dayName, '初一')
  assert.equal(lunarInfo('2101-01-01'), null)
  assert.equal(lunarInfo('2025-07-25').monthName, '闰六月')
  assert.equal(lunarInfo('2033-12-22').monthName, '闰冬月')
})

test('显示固定节日、农历节日、清明和大小月除夕', () => {
  const dates = {
    '2024-02-09': '除夕', '2025-01-28': '除夕', '2026-02-17': '春节',
    '2026-04-05': '清明节', '2026-06-19': '端午节', '2026-09-25': '中秋节', '2026-10-01': '国庆节'
  }
  for (const [date, name] of Object.entries(dates)) assert.equal(lunarInfo(date).label, name)
  assert.equal(lunarInfo('2026-01-05').solarTerm, '小寒')
})
