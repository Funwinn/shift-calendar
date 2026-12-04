const test = require('node:test')
const assert = require('node:assert/strict')
const { createStore, parseBackup, STORAGE_KEY } = require('../miniprogram/core/store')
const { createDefaultState, templatePlan } = require('../miniprogram/core/defaults')
const { activePlan, changesForPlan, eventsInRange } = require('../miniprogram/core/data')

const DAY = '2026-12-04'
const makeDefault = () => createDefaultState(DAY)

function memoryStorage() {
  const values = new Map()
  return {
    fail: false,
    getStorageSync: key => values.get(key),
    setStorageSync(key, value) {
      if (this.fail) throw new Error('quota')
      values.set(key, JSON.parse(JSON.stringify(value)))
    }
  }
}

function event(id, date = DAY, start = '') {
  return { id, date, title: '训练', color: '#587E9E', start, end: '', note: '力量训练' }
}

test('本地持久化保存初始基准、当前方案、批量日程和独立临时调整', () => {
  const device = memoryStorage()
  const store = createStore(device, makeDefault)
  const original = activePlan(store.get())
  store.savePlan({ ...templatePlan('2027-01-01'), id: 'second' })
  store.saveChange({ planId: original.id, date: DAY, type: 'leave', overtimeMinutes: 0, note: '' })
  store.saveEvents([event('event-two', DAY, '09:00'), event('event-one'), event('event-three', '2026-12-05')])
  store.setActivePlan('second')
  const reopened = createStore(device, () => createDefaultState('2030-01-01'))
  assert.equal(activePlan(reopened.get()).id, 'second')
  assert.equal(reopened.get().plans[0].anchorDate, DAY)
  assert.equal(changesForPlan(reopened.get(), original.id)[DAY].type, 'leave')
  assert.equal(changesForPlan(reopened.get(), 'second')[DAY], undefined)
  assert.deepEqual(eventsInRange(reopened.get(), DAY).map(item => item.id), ['event-one', 'event-two'])
  reopened.removePlan(original.id)
  assert.equal(reopened.get().changes.length, 0)
  assert.equal(reopened.get().events.length, 3)
  assert.throws(() => reopened.removePlan('second'), /至少保留/)
})

test('备份恢复会校验完整性，损坏数据或写入失败保留当前数据', () => {
  const device = memoryStorage()
  const store = createStore(device, makeDefault)
  store.saveEvents([event('event-one')])
  const backup = store.exportBackup()
  assert.deepEqual(parseBackup(`\uFEFF${backup}`), store.get())
  const malformed = JSON.parse(backup)
  malformed.plans[0].sequence[0] = 'missing'
  assert.throws(() => store.restoreBackup(JSON.stringify(malformed)), /不存在/)
  assert.throws(() => store.restoreBackup('{'), /无法解析/)
  assert.throws(() => store.restoreBackup('{"version":2}'), /版本/)
  device.fail = true
  assert.throws(() => store.removeEvent('event-one'), /无法保存/)
  assert.throws(() => store.restoreBackup(JSON.stringify(makeDefault())), /无法保存/)
  assert.equal(store.exportBackup(), backup)
  device.fail = false
  store.removeEvent('event-one')
  store.restoreBackup(backup)
  assert.equal(store.get().events[0].id, 'event-one')
})

test('读取失败保护原存档，用户可用有效备份恢复', () => {
  const device = memoryStorage()
  device.setStorageSync(STORAGE_KEY, { version: 0 })
  const store = createStore(device, makeDefault)
  store.get()
  assert.ok(store.readIssue())
  assert.throws(() => store.saveEvents([event('event-one')]), /读取失败/)
  assert.deepEqual(device.getStorageSync(STORAGE_KEY), { version: 0 })
  store.restoreBackup(JSON.stringify(makeDefault()))
  assert.equal(store.readIssue(), '')
})

test('阻止删除已有调班引用的班次，清除调班后可重新保存方案', () => {
  const store = createStore(memoryStorage(), makeDefault)
  const plan = activePlan(store.get())
  store.saveChange({ planId: plan.id, date: DAY, type: 'swap', shiftId: 'day', overtimeMinutes: 0, note: '' })
  const edited = { ...plan, shifts: plan.shifts.filter(item => item.id !== 'day'), sequence: ['rest'] }
  assert.throws(() => store.savePlan(edited), /临时调班/)
  store.removeChange(plan.id, DAY)
  store.savePlan(edited)
  assert.deepEqual(activePlan(store.get()).sequence, ['rest'])
})
