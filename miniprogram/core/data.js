const { isSupportedDate } = require('./date')
const { CHANGE_TYPES, timeMinutes } = require('./shift')

const MAX_CYCLE = 366
const MAX_OVERTIME_MINUTES = 1440

function requireValue(condition, message) {
  if (!condition) throw new Error(message)
}

function object(value, label) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value), `${label}格式无效`)
  return value
}

function list(value, label) {
  requireValue(Array.isArray(value), `${label}格式无效`)
  return value
}

function text(value, label, limit, required = true) {
  requireValue(typeof value === 'string', `${label}必须为文字`)
  const result = value.trim()
  requireValue(!required || result.length, `请填写${label}`)
  requireValue(result.length <= limit, `${label}最多 ${limit} 个字符`)
  return result
}

function id(value) {
  requireValue(typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(value), '记录编号无效')
  return value
}

function color(value) {
  requireValue(typeof value === 'string' && /^#[0-9A-F]{6}$/i.test(value), '颜色应为 # 加六位十六进制数字')
  return value.toUpperCase()
}

function integer(value, min, max, label) {
  requireValue(Number.isInteger(value) && value >= min && value <= max, `${label}应为 ${min} 至 ${max} 的整数`)
  return value
}

function date(value) {
  requireValue(isSupportedDate(value), '日期应在 1901 至 2100 年内')
  return value
}

function requireUnique(values, label) {
  requireValue(new Set(values).size === values.length, `${label}存在重复记录`)
}

function normalizeShift(raw) {
  const item = object(raw, '班次')
  requireValue(typeof item.isRest === 'boolean', '班次类型无效')
  if (!item.isRest) {
    timeMinutes(item.start)
    timeMinutes(item.end)
    requireValue(item.start !== item.end, '上下班时间不能相同')
  }
  return {
    id: id(item.id), name: text(item.name, '班次名称', 12), color: color(item.color),
    isRest: item.isRest, start: item.isRest ? '' : item.start, end: item.isRest ? '' : item.end
  }
}

function normalizePlan(raw) {
  const item = object(raw, '排班方案')
  const shifts = list(item.shifts, '班次').map(normalizeShift)
  const sequence = list(item.sequence, '周期顺序').map(id)
  const shiftIds = shifts.map(shift => shift.id)
  integer(shifts.length, 1, MAX_CYCLE, '班次种类数')
  integer(sequence.length, 1, MAX_CYCLE, '周期天数')
  requireUnique(shiftIds, '班次')
  requireValue(sequence.every(shiftId => shiftIds.includes(shiftId)), '周期引用了不存在的班次')
  return {
    id: id(item.id), name: text(item.name, '方案名称', 30), anchorDate: date(item.anchorDate),
    anchorPosition: integer(item.anchorPosition, 1, sequence.length, '基准日的周期位置'), shifts, sequence
  }
}

function normalizeChange(raw, plan) {
  const item = object(raw, '临时调整')
  requireValue(plan && item.planId === plan.id, '临时调整所属方案不存在')
  requireValue(CHANGE_TYPES.some(type => type.id === item.type), '调整类型无效')
  if (item.type === 'swap') {
    requireValue(plan.shifts.some(shift => shift.id === item.shiftId), '调班引用了不存在的班次')
  }
  return {
    planId: plan.id, date: date(item.date), type: item.type, shiftId: item.type === 'swap' ? item.shiftId : '',
    overtimeMinutes: integer(item.overtimeMinutes, 0, MAX_OVERTIME_MINUTES, '加班分钟数'),
    note: text(item.note, '调整备注', 400, false)
  }
}

function normalizeEvent(raw) {
  const item = object(raw, '个人日程')
  requireValue((item.start === '' && item.end === '') || item.start, '请先选择开始时间')
  if (item.start !== '') timeMinutes(item.start)
  if (item.end !== '') timeMinutes(item.end)
  requireValue(!item.end || item.start < item.end, '结束时间应晚于开始时间')
  return {
    id: id(item.id), date: date(item.date), title: text(item.title, '日程标题', 60),
    start: item.start, end: item.end, color: color(item.color), note: text(item.note, '日程备注', 400, false)
  }
}

function normalizeState(raw) {
  const item = object(raw, '备份')
  requireValue(item.version === 1, '此版本无法读取该备份格式')
  const plans = list(item.plans, '排班方案').map(normalizePlan)
  const planMap = new Map(plans.map(plan => [plan.id, plan]))
  requireUnique(plans.map(plan => plan.id), '排班方案')
  requireValue(planMap.has(item.activePlanId), '当前排班方案不存在')
  const changes = list(item.changes, '临时调整').map(rawChange => {
    const change = object(rawChange, '临时调整')
    return normalizeChange(change, planMap.get(change.planId))
  })
  const events = list(item.events, '个人日程').map(normalizeEvent)
  requireUnique(changes.map(change => `${change.planId}/${change.date}`), '临时调整')
  requireUnique(events.map(event => event.id), '个人日程')
  return { version: 1, activePlanId: item.activePlanId, plans, changes, events }
}

function activePlan(state) {
  return state.plans.find(plan => plan.id === state.activePlanId)
}

function changesForPlan(state, planId) {
  const byDate = Object.create(null)
  state.changes.forEach(change => {
    if (change.planId === planId) byDate[change.date] = change
  })
  return byDate
}

// Scheduling integrations can query existing personal events and submit new ones through the store.
function eventsInRange(state, firstDate, lastDate = firstDate) {
  return state.events.filter(event => event.date >= firstDate && event.date <= lastDate)
    .sort((left, right) => left.date.localeCompare(right.date) || left.start.localeCompare(right.start))
}

module.exports = {
  MAX_CYCLE, MAX_OVERTIME_MINUTES, normalizeShift, normalizePlan, normalizeChange, normalizeEvent,
  normalizeState, activePlan, changesForPlan, eventsInRange
}
