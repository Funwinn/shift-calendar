const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { MIN_DATE, MAX_DATE, dayNumber } = require('../miniprogram/core/date')

// Pass the extracted lunar-javascript@1.7.7 package directory.
const packageDir = path.resolve(process.argv[2] || 'node_modules/lunar-javascript')
assert.equal(require(path.join(packageDir, 'package.json')).version, '1.7.7')
const { Solar, LunarYear } = require(packageDir)

const first = Solar.fromYmd(...MIN_DATE.split('-').map(Number))
const last = dayNumber(MAX_DATE)
const months = []
let solar = first.next(1 - first.getLunar().getDay())
while (dayNumber(solar.toYmd()) <= last + 30) {
  const lunar = solar.getLunar()
  const month = LunarYear.fromYear(lunar.getYear()).getMonth(lunar.getMonth())
  assert.equal(lunar.getDay(), 1)
  months.push([dayNumber(solar.toYmd()), lunar.getMonth()])
  solar = solar.next(month.getDayCount())
}

const names = ['小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至']
const solarTerms = []
for (let year = Number(MIN_DATE.slice(0, 4)); year <= Number(MAX_DATE.slice(0, 4)); year += 1) {
  const table = Solar.fromYmd(year, 6, 1).getLunar().getJieQiTable()
  const dates = names.map((name, index) => {
    const value = name === '冬至' ? table.DONG_ZHI : table[name]
    assert.equal(value.getYear(), year, name)
    assert.equal(value.getMonth(), Math.floor(index / 2) + 1, name)
    return String(value.getDay()).padStart(2, '0')
  })
  solarTerms.push(dates.join(''))
}

const lines = [
  '// 由 scripts/generate-lunar.cjs 生成。数据源为 lunar-javascript 1.7.7（MIT）。',
  '// 农历月首：[公历日序，农历月份]，负数月份表示闰月。',
  'const months = ['
]
for (let index = 0; index < months.length; index += 8) {
  lines.push(`  ${months.slice(index, index + 8).map(month => JSON.stringify(month)).join(', ')},`)
}
lines.push(']', '', '// 按年份记录 24 节气，每个节气占两位公历日。', 'const solarTerms = [')
for (const row of solarTerms) lines.push(`  '${row}',`)
lines.push(']', '', `const termNames = ${JSON.stringify(names)}`, '', 'module.exports = { months, solarTerms, termNames }', '')
fs.writeFileSync(path.join(__dirname, '../miniprogram/core/lunar-data.js'), lines.join('\n'))
