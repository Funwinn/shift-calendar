const { clampDate, todayKey } = require('./date')

const COLORS = [
  { value: '#587E9E', name: '雾蓝' }, { value: '#74689C', name: '暮紫' },
  { value: '#537F74', name: '松绿' }, { value: '#888694', name: '云灰' },
  { value: '#9B695D', name: '陶棕' }, { value: '#8B7549', name: '麦金' },
  { value: '#976F85', name: '灰粉' }, { value: '#527F88', name: '湖青' }
]

function templatePlan(anchorDate = clampDate(todayKey())) {
  return {
    id: 'thermal-10',
    name: '火电厂 10 天循环',
    anchorDate,
    anchorPosition: 1,
    shifts: [
      { id: 'day', name: '白班', color: COLORS[0].value, isRest: false, start: '08:00', end: '16:00' },
      { id: 'early', name: '前夜班', color: COLORS[1].value, isRest: false, start: '16:00', end: '00:00' },
      { id: 'late', name: '后夜班', color: COLORS[2].value, isRest: false, start: '00:00', end: '08:00' },
      { id: 'rest', name: '休息', color: COLORS[3].value, isRest: true, start: '', end: '' }
    ],
    sequence: ['early', 'early', 'rest', 'day', 'day', 'late', 'late', 'rest', 'rest', 'rest']
  }
}

function createDefaultState(anchorDate) {
  const plan = templatePlan(anchorDate)
  return { version: 1, activePlanId: plan.id, plans: [plan], changes: [], events: [] }
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

module.exports = { COLORS, templatePlan, createDefaultState, newId }
