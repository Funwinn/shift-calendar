const test = require('node:test')
const assert = require('node:assert/strict')
const { dayNumber, addDays, monthLength, offsetMonth } = require('../miniprogram/core/date')
const { templatePlan } = require('../miniprogram/core/defaults')
const { cyclePosition, shiftInterval, resolveDay, monthSummary } = require('../miniprogram/core/shift')

test('默认十天班制完整循环，基准日前同样循环', () => {
  const plan = templatePlan('2026-12-04')
  const shifts = Array.from({ length: 11 }, (_, index) => resolveDay(plan, addDays(plan.anchorDate, index)).effective.name)
  assert.deepEqual(shifts, ['前夜班', '前夜班', '休息', '白班', '白班', '后夜班', '后夜班', '休息', '休息', '休息', '前夜班'])
  assert.equal(cyclePosition(plan, '2026-12-03'), 10)
  assert.equal(cyclePosition(plan, '2026-11-14'), 1)
})

test('任意基准位置和自定义周期可跨年及闰日', () => {
  const plan = { ...templatePlan('2024-03-01'), sequence: ['day', 'late', 'rest'], anchorPosition: 2 }
  assert.equal(resolveDay(plan, '2024-02-29').position, 1)
  assert.equal(resolveDay(plan, '2024-02-28').position, 3)
  assert.equal(resolveDay(plan, '2024-03-02').position, 3)
  plan.anchorDate = '2025-01-01'
  assert.equal(resolveDay(plan, '2024-12-31').position, 1)
  assert.equal(resolveDay(plan, '2024-12-30').position, 3)
  plan.sequence = ['rest']
  plan.anchorPosition = 1
  assert.equal(resolveDay(plan, '1901-01-01').position, 1)
  assert.equal(resolveDay(plan, '2100-12-31').position, 1)
})

test('公历运算支持世纪闰年且拒绝自动进位的无效日期', () => {
  assert.equal(monthLength('2000-02'), 29)
  assert.equal(monthLength('2100-02'), 28)
  assert.equal(offsetMonth('2026-12', 1), '2027-01')
  assert.equal(offsetMonth('2027-01', -1), '2026-12')
  assert.equal(addDays('2024-02-28', 2), '2024-03-01')
  assert.throws(() => dayNumber('2023-02-29'), /无效/)
  assert.throws(() => dayNumber('2024-1-01'), /格式/)
})

test('跨夜到次月或次年，按分钟精确累计', () => {
  const shift = { start: '22:45', end: '07:15', isRest: false }
  assert.deepEqual(shiftInterval('2026-12-31', shift), {
    startDate: '2026-12-31', endDate: '2027-01-01', start: '22:45', end: '07:15', overnight: true, minutes: 510
  })
  assert.equal(shiftInterval('2024-02-29', shift).endDate, '2024-03-01')
  assert.equal(shiftInterval('2026-12-31', { ...shift, start: '00:00' }).overnight, false)
  assert.throws(() => shiftInterval('2026-12-31', { ...shift, end: shift.start }), /相同/)
})

test('调班、年休、请假和加班改变当日与汇总，原循环位置保持连续', () => {
  const plan = templatePlan('2024-02-01')
  const changes = {
    '2024-02-01': { type: 'annual', overtimeMinutes: 0 },
    '2024-02-02': { type: 'leave', overtimeMinutes: 0 },
    '2024-02-03': { type: 'none', overtimeMinutes: 90 },
    '2024-02-08': { type: 'swap', shiftId: 'day', overtimeMinutes: 15 }
  }
  assert.equal(resolveDay(plan, '2024-02-01', changes['2024-02-01']).scheduled.name, '前夜班')
  assert.equal(resolveDay(plan, '2024-02-02', changes['2024-02-02']).effective.name, '请假')
  assert.equal(resolveDay(plan, '2024-02-03', changes['2024-02-03']).minutes, 90)
  assert.equal(resolveDay(plan, '2024-02-04').position, 4)
  assert.deepEqual(monthSummary(plan, '2024-02', changes), { workDays: 18, restDays: 11, minutes: 8265 })
})
