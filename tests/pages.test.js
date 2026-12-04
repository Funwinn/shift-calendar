const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const config = require('../miniprogram/app.json')
const { createStore } = require('../miniprogram/core/store')
const { createDefaultState } = require('../miniprogram/core/defaults')
const { calendarView } = require('../miniprogram/ui/calendar')

const ANCHOR = '2026-12-04'

function change(value) { return { detail: { value } } }
function tap(dataset = {}) { return { currentTarget: { dataset } } }

function miniProgram() {
  let stored
  const store = createStore({
    getStorageSync: () => stored,
    setStorageSync: (_, value) => { stored = structuredClone(value) }
  }, () => createDefaultState(ANCHOR))
  const pages = []
  let confirmation
  const errors = []

  function mount(url, opener = { on() {}, emit() {} }) {
    const [route, query] = url.replace(/^\//, '').split('?')
    assert.ok(config.pages.includes(route), `未知页面 ${route}`)
    const path = require.resolve(`../miniprogram/${route}.js`)
    let spec
    global.Page = value => { spec = value }
    delete require.cache[path]
    require(path)
    const page = {
      ...spec, data: structuredClone(spec.data),
      getOpenerEventChannel: () => opener,
      setData(patch) {
        for (const [key, value] of Object.entries(patch)) {
          const keys = key.split('.')
          const field = keys.pop()
          const target = keys.reduce((data, item) => data[item], this.data)
          target[field] = structuredClone(value)
        }
      }
    }
    pages.push(page)
    page.onLoad?.(Object.fromEntries(new URLSearchParams(query)))
    page.onShow?.()
    return page
  }

  global.getApp = () => ({ store })
  global.wx = {
    navigateTo(options) {
      const listeners = new Map()
      const opener = {
        on: (name, listener) => listeners.set(name, listener),
        emit: (name, value) => options.events?.[name]?.(value)
      }
      mount(options.url, opener)
      options.success?.({ eventChannel: { emit: (name, value) => listeners.get(name)?.(value) } })
    },
    navigateBack() { pages.pop(); pages.at(-1)?.onShow?.() },
    switchTab({ url }) { pages.length = 0; mount(url) },
    showModal(options) {
      if (options.showCancel === false) errors.push(options.content)
      else confirmation = options.success
    }
  }

  return {
    store, mount, errors, current: () => pages.at(-1),
    confirm() { const action = confirmation; confirmation = null; action({ confirm: true }) }
  }
}

test('微信转发使用固定封面和入口，分享内容不随排班数据变化', () => {
  const app = miniProgram()
  const calendar = app.mount('pages/calendar/index')
  const card = calendar.onShareAppMessage()
  assert.equal(card.title, config.window.navigationBarTitleText)
  assert.equal(card.path, '/pages/calendar/index')
  assert.equal(card.imageUrl, '/assets/share-card.png')
  assert.ok(fs.existsSync(path.join(__dirname, '../miniprogram', card.imageUrl)))
  calendar.pickMonth(change('2024-02'))
  assert.deepEqual(calendar.onShareAppMessage(), card)
})

test('排班页面可建方案、添加自定义班次、调整周期顺序并切换方案', () => {
  const app = miniProgram()
  const plans = app.mount('pages/plans/index')
  plans.newPlan()
  const editor = app.current()
  editor.inputName(change('检修值班'))
  editor.pickDate(change('2024-02-29'))
  editor.inputLength(change('3'))
  editor.applyLength()
  editor.editShift(tap())
  const shift = app.current()
  shift.inputName(change('大夜'))
  shift.inputColor(change('#537f74'))
  shift.pickStart(change('22:30'))
  shift.pickEnd(change('07:00'))
  shift.saveShift()
  assert.equal(app.current(), editor)
  editor.pickCycleShift({ ...tap({ index: 2 }), ...change('2') })
  editor.moveDay(tap({ index: 2, direction: -1 }))
  editor.pickAnchor(change('1'))
  editor.savePlan()
  assert.equal(app.current(), plans)
  const created = plans.data.plans.find(item => item.name === '检修值班')
  assert.deepEqual(created.sequence, ['day', created.shifts[2].id, 'rest'])
  plans.activatePlan(tap({ id: created.id }))
  const calendar = app.mount('pages/calendar/index')
  calendar.pickMonth(change('2024-02'))
  calendar.selectDate(tap({ date: '2024-02-29' }))
  assert.equal(calendar.data.detail.shiftName, '大夜')
  assert.equal(calendar.data.detail.timeLabel, '22:30–次日 07:00')
  assert.deepEqual(app.errors, [])
})

test('日历可调班、加班、改期个人日程，再由 JSON 恢复', () => {
  const app = miniProgram()
  const calendar = app.mount('pages/calendar/index')
  calendar.pickMonth(change('2026-12'))
  calendar.selectDate(tap({ date: ANCHOR }))
  calendar.editChange()
  const editor = app.current()
  editor.pickType(change('1'))
  editor.pickShift(change('0'))
  editor.inputOvertime(change('45'))
  editor.saveChange()
  assert.equal(calendar.data.detail.original, '前夜班')
  assert.equal(calendar.data.detail.shiftName, '白班')
  assert.equal(calendar.data.detail.overtime, '45分')
  calendar.openEvent(tap())
  const event = app.current()
  event.inputTitle(change('力量训练'))
  event.inputNote(change('腿部训练'))
  event.pickDate(change('2026-12-05'))
  event.pickStart(change('19:00'))
  event.pickEnd(change('20:00'))
  event.saveEvent()
  assert.equal(calendar.data.selectedDate, '2026-12-05')
  assert.equal(calendar.data.events[0].timeLabel, '19:00 – 20:00')
  assert.equal(calendar.data.detail.shiftName, '前夜班')

  const backup = app.store.exportBackup()
  app.store.removeEvent(calendar.data.events[0].id)
  const settings = app.mount('pages/settings/index')
  settings.openRestore()
  const restore = app.current()
  restore.inputBackup(change(backup))
  restore.restore()
  assert.equal(app.store.get().events.length, 0)
  app.confirm()
  assert.equal(settings.data.eventCount, 1)
  assert.equal(settings.data.changeCount, 1)
  assert.deepEqual(app.errors, [])
})

test('月历周一对齐，跨年滑动及范围边缘可安全切换', () => {
  const app = miniProgram()
  const calendar = app.mount('pages/calendar/index')
  calendar.pickMonth(change('2026-12'))
  calendar.startSwipe({ touches: [{ clientX: 230, clientY: 90 }] })
  calendar.endSwipe({ changedTouches: [{ clientX: 100, clientY: 95 }] })
  assert.equal(calendar.data.month, '2027-01')
  assert.equal(calendar.data.cells[0].date, '2026-12-28')
  calendar.pickMonth(change('1901-01'))
  calendar.previousMonth()
  assert.ok(calendar.data.cells[0].disabled)
  assert.equal(calendar.data.month, '1901-01')
  const last = calendarView(app.store.get(), '2100-12', '2100-12-31', ANCHOR)
  assert.equal(last.summary.workDays + last.summary.restDays, 31)
  assert.equal(last.cells.at(-1).disabled, true)
})
