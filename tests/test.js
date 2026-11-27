/* =============================================================================
 * tests/test.js — 排盘引擎校验
 * -----------------------------------------------------------------------------
 * 零依赖：node tests/test.js
 * 基准夹具 tests/fixtures.json 由开源排盘库 iztro 生成（见 docs/ALGORITHM.md）。
 * 严格比对：命宫/身宫/五行局/命主身主/四柱/宫干/十二宫名/十四主星/
 *           十四辅佐煞曜/生年四化/大限/小限/长生·博士·将前·岁前十二神。
 * 杂曜：报告覆盖率（本项目实现的是有口诀依据、可核查的子集）。
 *
 * 署名：木雁山人   SPDX-License-Identifier: MIT
 * ========================================================================== */
'use strict';
const path = require('path');
const Lunar = require('../js/lunar.js');
const Ziwei = require('../js/ziwei.js');
const fixtures = require('./fixtures.json');

let pass = 0, fail = 0;
const failures = [];
function eq(label, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; return true; }
  fail++; failures.push(`${label}\n    期望: ${w}\n    实际: ${g}`);
  return false;
}
function names(arr) { return (arr || []).map(x => x.name).sort(); }
function withMutagen(arr) { return (arr || []).map(x => x.name + (x.mutagen ? '[' + x.mutagen + ']' : '')).sort(); }

console.log('紫微斗数排盘引擎 · 基准盘交叉校验');
console.log('基准来源：iztro（开源排盘库） · 共 ' + fixtures.length + ' 组命盘\n');

for (const f of fixtures) {
  const c = Ziwei.compute({
    calendar: 'solar', year: f.solar.year, month: f.solar.month, day: f.solar.day,
    shichen: f.shichen, gender: f.gender
  });
  console.log('── ' + f.label);
  const m = c.meta;

  /* 基础信息 */
  eq('  五行局', m.fiveElementsClass, f.meta.fiveElementsClass);
  eq('  命宫', m.soulPalace, f.meta.soulPalace);
  eq('  身宫', m.bodyPalace, f.meta.bodyPalace);
  eq('  命主', m.soul, f.meta.soul);
  eq('  身主', m.body, f.meta.body);
  eq('  生肖', m.zodiac, f.meta.zodiac);
  eq('  四柱', [m.fourPillars.year, m.fourPillars.month, m.fourPillars.day, m.fourPillars.hour].join(' '), f.meta.chineseDate);

  /* 逐宫 */
  let adjHit = 0, adjWant = 0;
  for (const want of f.palaces) {
    const p = c.palaces.find(x => x.branch === want.branch);
    const tag = '  [' + want.stem + want.branch + ' ' + want.name + '] ';
    eq(tag + '宫干', p.stem, want.stem);
    eq(tag + '宫名', p.name, want.name);
    eq(tag + '主星(含四化)', withMutagen(p.majorStars), withMutagen(want.major));
    eq(tag + '辅佐煞曜(含四化)', withMutagen(p.minorStars), withMutagen(want.minor));
    eq(tag + '长生十二神', p.changsheng12, want.changsheng);
    eq(tag + '博士十二神', p.boshi12, want.boshi);
    eq(tag + '将前十二神', p.jiangqian12, want.jiangqian);
    eq(tag + '岁前十二神', p.suiqian12, want.suiqian);
    eq(tag + '大限', p.decadal ? p.decadal.range : null, want.decadal);
    eq(tag + '小限(前6)', (p.ages || []).slice(0, 6), want.ages);
    /* 杂曜覆盖率 */
    const mine = new Set(names(p.adjectiveStars));
    const exp = want.adjective || [];
    adjWant += exp.length;
    exp.forEach(n => { if (mine.has(n)) adjHit++; });
  }
  const rate = adjWant ? (adjHit / adjWant * 100).toFixed(1) : '0';
  console.log(`  杂曜覆盖：${adjHit}/${adjWant}（${rate}%）`);
}

/* 农历转换自检：几个已知锚点 */
console.log('\n── 夏历转换锚点');
const anchors = [
  [1900, 1, 31, 1900, 1, 1, false, '庚子年正月初一'],
  [1984, 2, 2, 1984, 1, 1, false, '甲子年正月初一'],
  [2024, 2, 10, 2024, 1, 1, false, '甲辰年正月初一'],
  [2023, 3, 22, 2023, 2, 1, true, '癸卯年闰二月初一'],
  [2020, 5, 23, 2020, 4, 1, true, '庚子年闰四月初一'],
  [2025, 7, 25, 2025, 6, 1, true, '乙巳年闰六月初一']
];
for (const a of anchors) {
  const l = Lunar.solarToLunar(a[0], a[1], a[2]);
  eq('  ' + a[0] + '-' + a[1] + '-' + a[2] + ' → ' + a[7],
    [l.year, l.month, l.day, l.isLeap], [a[3], a[4], a[5], a[6]]);
  const s = Lunar.lunarToSolar(l.year, l.month, l.day, l.isLeap);
  eq('  回转换 ' + a[7], [s.year, s.month, s.day], [a[0], a[1], a[2]]);
}

console.log('\n════════════════════════════════════════');
console.log(`  通过 ${pass} 项，失败 ${fail} 项`);
if (fail) {
  console.log('\n失败明细（前 40 条）：');
  failures.slice(0, 40).forEach(x => console.log('  ✗ ' + x));
  process.exitCode = 1;
} else {
  console.log('  全部通过 ✓');
}
