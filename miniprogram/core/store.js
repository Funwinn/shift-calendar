const { createDefaultState } = require('./defaults')
const { normalizeState, normalizePlan, normalizeChange, normalizeEvent } = require('./data')

const STORAGE_KEY = 'shift-calendar-v1'

function parseBackup(source) {
  let data
  try {
    data = JSON.parse(source.trim().replace(/^\uFEFF/, ''))
  } catch (error) {
    throw new Error('无法解析 JSON，请检查备份内容是否完整')
  }
  return normalizeState(data)
}

function createStore(storage, makeDefault = createDefaultState) {
  let state
  let readIssue = ''

  function write(next) {
    try {
      storage.setStorageSync(STORAGE_KEY, next)
    } catch (error) {
      throw new Error('无法保存，请检查微信存储空间后重试')
    }
    state = next
    readIssue = ''
    return state
  }

  function get() {
    if (state) return state
    try {
      const raw = storage.getStorageSync(STORAGE_KEY)
      if (raw !== '' && raw !== undefined) {
        state = normalizeState(raw)
        return state
      }
    } catch (error) {
      readIssue = '本地数据读取失败。可尝试重新打开小程序，或在设置中恢复 JSON 备份。'
      state = makeDefault()
      return state
    }
    const initial = makeDefault()
    try {
      return write(initial)
    } catch (error) {
      state = initial
      return state
    }
  }

  function update(transform) {
    const current = get()
    if (readIssue) throw new Error(readIssue)
    return write(transform(current))
  }

  function savePlan(rawPlan) {
    const plan = normalizePlan(rawPlan)
    return update(current => {
      const exists = current.plans.some(item => item.id === plan.id)
      const shifts = new Set(plan.shifts.map(shift => shift.id))
      const referencesRemovedShift = current.changes.some(change => change.planId === plan.id &&
        change.type === 'swap' && !shifts.has(change.shiftId))
      if (referencesRemovedShift) throw new Error('请先取消或修改引用该班次的临时调班')
      const plans = exists ? current.plans.map(item => item.id === plan.id ? plan : item) : [...current.plans, plan]
      return { ...current, plans }
    })
  }

  function setActivePlan(planId) {
    return update(current => {
      if (!current.plans.some(item => item.id === planId)) throw new Error('排班方案已不存在')
      return { ...current, activePlanId: planId }
    })
  }

  function removePlan(planId) {
    return update(current => {
      const plans = current.plans.filter(item => item.id !== planId)
      if (!plans.length) throw new Error('请至少保留一个排班方案')
      const activePlanId = current.activePlanId === planId ? plans[0].id : current.activePlanId
      return { ...current, plans, activePlanId, changes: current.changes.filter(change => change.planId !== planId) }
    })
  }

  function saveChange(value) {
    return update(current => {
      const plan = current.plans.find(item => item.id === value.planId)
      const change = normalizeChange(value, plan)
      const changes = current.changes.filter(item => item.planId !== change.planId || item.date !== change.date)
      if (change.type !== 'none' || change.overtimeMinutes || change.note) changes.push(change)
      return { ...current, changes }
    })
  }

  function removeChange(planId, date) {
    return update(current => ({
      ...current, changes: current.changes.filter(item => item.planId !== planId || item.date !== date)
    }))
  }

  function saveEvents(values) {
    const incoming = values.map(normalizeEvent)
    const byId = new Map(incoming.map(event => [event.id, event]))
    if (byId.size !== incoming.length) throw new Error('个人日程存在重复记录')
    return update(current => ({
      ...current, events: [...current.events.filter(event => !byId.has(event.id)), ...incoming]
    }))
  }

  function removeEvent(eventId) {
    return update(current => ({ ...current, events: current.events.filter(event => event.id !== eventId) }))
  }

  function exportBackup() {
    const current = get()
    if (readIssue) throw new Error(readIssue)
    return JSON.stringify(current, null, 2)
  }

  return {
    get, savePlan, setActivePlan, removePlan, saveChange, removeChange, saveEvents, removeEvent,
    exportBackup, restoreBackup: source => write(parseBackup(source)), readIssue: () => readIssue
  }
}

module.exports = { STORAGE_KEY, createStore, parseBackup }
