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

  /* 天马：只落四马地（寅申巳亥），按生年支三合定位 */
  const maPalace = c.palaces.find(p => p.minorStars.some(s => s.name === '天马'));
  const yearBranch = m.fourPillars.year[1];
  const MA_BY_YEAR = {
    '寅': '申', '午': '申', '戌': '申', '申': '寅', '子': '寅', '辰': '寅',
    '巳': '亥', '酉': '亥', '丑': '亥', '亥': '巳', '卯': '巳', '未': '巳'
  };
  eq('  天马宫', maPalace ? maPalace.branch : null, MA_BY_YEAR[yearBranch]);
  eq('  天马在四马地', !!maPalace && ['寅', '申', '巳', '亥'].includes(maPalace.branch), true);

  /* 逐宫 */
  let adjHit = 0, adjWant = 0;
  for (const want of f.palaces) {
    const p = c.palaces.find(x => x.branch === want.branch);
    const tag = '  [' + want.stem + want.branch + ' ' + want.name + '] ';
    eq(tag + '宫干', p.stem, want.stem);
    eq(tag + '宫名', p.name, want.name);

    /* 宫干飞化：四化星按宫干起，落宫与自化标记都要对 */
    const fh = Ziwei.palaceSihua(c, p.index);
    eq(tag + '宫干飞化项数', fh.items.length, 4);
    eq(tag + '宫干飞化序', fh.items.map(x => x.label).join(''), '禄权科忌');
    eq(tag + '宫干飞化星', fh.items.map(x => x.star), Ziwei.SIHUA[p.stem]);
    fh.items.forEach(it => {
      const target = it.branch == null ? null : c.palaces.find(x => x.branch === it.branch);
      const has = !!target && [].concat(target.majorStars, target.minorStars).some(s => s.name === it.star);
      eq(tag + it.star + '飞入宫存在', !!target, true);
      eq(tag + it.star + '确在所飞宫', has, true);
      eq(tag + it.star + '自化标记', it.self, !!target && target.index === p.index);
    });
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

/* 全盘飞化表：盘面飞化线与宫格自化标共用这一份数据 */
console.log('\n── 全盘飞化表（盘面飞化线 / 自化标）');
{
  const f0 = fixtures[0];
  const c0 = Ziwei.compute({
    calendar: 'solar', year: f0.solar.year, month: f0.solar.month, day: f0.solar.day,
    shichen: f0.shichen, gender: f0.gender
  });
  const fm = Ziwei.flightMap(c0);
  eq('  飞化表十二宫', fm.length, 12);
  eq('  每宫四项', fm.every(p => p.items.length === 4), true);
  eq('  每宫化序', fm.map(p => p.items.map(i => i.label).join('')).join('|'),
    new Array(12).fill('禄权科忌').join('|'));
  eq('  飞化星＝宫干四化', fm.every(p => p.items.map(i => i.star).join('') === Ziwei.SIHUA[p.stem].join('')), true);
  eq('  自化总数', fm.reduce((n, p) => n + p.selfItems.length, 0), 6);
  fm.forEach(p => {
    const own = [].concat(c0.palaces[p.index].majorStars, c0.palaces[p.index].minorStars,
      c0.palaces[p.index].adjectiveStars).map(s => s.name);
    eq('  [' + p.stem + p.branch + '] 自化子集', p.selfItems.every(x => own.indexOf(x.star) >= 0), true);
    eq('  [' + p.stem + p.branch + '] 自化标签', p.selfLabels.join(''),
      p.items.filter(x => x.self).map(x => x.label).join(''));
    p.items.forEach(it => {
      eq('  [' + p.stem + p.branch + '] ' + it.label + '自化与落宫一致',
        it.self ? it.target === p.index : it.target !== p.index, true);
      if (!it.self) eq('  [' + p.stem + p.branch + '] ' + it.star + '落宫地支', it.targetBranch, c0.palaces[it.target].branch);
    });
  });
  /* 三处手工核对：壬干紫微权、丙干廉贞忌、戊干贪狼禄均落本宫 */
  const selfStar = (branch, label) => {
    const p = fm.find(x => x.branch === branch);
    const it = p ? p.selfItems.find(x => x.label === label) : null;
    return it ? it.star : null;
  };
  eq('  壬午命宫自权', selfStar('午', '权'), '紫微');
  eq('  丙戌官禄自忌', selfStar('戌', '忌'), '廉贞');
  eq('  戊子迁移自禄', selfStar('子', '禄'), '贪狼');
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

console.log('\n── 流月/流日/流时（斗君法，对照《全书》卷二安斗君诀与星格全年斗君表）');
{
  /* 教学盘：农历三月辰时生、命宫在子 → 星格资料给出 2026 丙午年斗君在申，
     正月申 财帛、二月酉 子女、三月戌 夫妻、…、五月子 命宫、十月巳 交友。 */
  const c = Ziwei.compute({ calendar: 'lunar', year: 1990, month: 3, day: 12, hour: 8, gender: '女', isLeap: false });
  eq('  教学盘命宫在子', c.meta.soulPalace, '子');
  const expectPalace = ['申','酉','戌','亥','子','丑','寅','卯','辰','巳','午','未'];
  const expectName = ['财帛','子女','夫妻','兄弟','命宫','父母','福德','田宅','官禄','仆役','迁移','疾厄'];
  const expectGz = ['庚寅','辛卯','壬辰','癸巳','甲午','乙未','丙申','丁酉','戊戌','己亥','庚子','辛丑'];
  for (let m = 1; m <= 12; m++) {
    const d = Ziwei.flowDetail(c, { year: 2026, month: m, day: 1, shichen: 4 });
    eq('  2026斗君', d.doujun, '申');
    eq('  流月' + m + '命宫地支', d.monthly.palace.branch, expectPalace[m - 1]);
    eq('  流月' + m + '本命宫名', d.monthly.palaceName, expectName[m - 1]);
    eq('  流月' + m + '干支(五虎遁)', d.monthly.ganZhi, expectGz[m - 1]);
  }
  /* 流日：流月宫起初一顺行；流时：流日宫起子时顺行 */
  const d5 = Ziwei.flowDetail(c, { year: 2026, month: 5, day: 1, shichen: 0 });
  eq('  五月初一流日命宫＝流月命宫', d5.daily.palaceBranch, d5.monthly.palaceBranch);
  const d5d15 = Ziwei.flowDetail(c, { year: 2026, month: 5, day: 15, shichen: 0 });
  eq('  五月十五流日顺行14宫', d5d15.daily.palaceBranch, (d5.monthly.palaceBranch + 14) % 12);
  eq('  子时流时命宫＝流日命宫', d5.hourly.palaceBranch, d5.daily.palaceBranch);
  const d5h6 = Ziwei.flowDetail(c, { year: 2026, month: 5, day: 15, shichen: 6 });
  eq('  午时流时顺行6宫', d5h6.hourly.palaceBranch, (d5d15.daily.palaceBranch + 6) % 12);
  /* 五鼠遁：日干甲己→甲子、乙庚→丙子、丙辛→戊子、丁壬→庚子、戊癸→壬子 */
  const WUSHU = { '甲':'甲','己':'甲','乙':'丙','庚':'丙','丙':'戊','辛':'戊','丁':'庚','壬':'庚','戊':'壬','癸':'壬' };
  [1,5,9,13,17,21,25].forEach(day => {
    const d = Ziwei.flowDetail(c, { year: 2026, month: 6, day: day, shichen: 0 });
    eq('  五鼠遁 ' + day + '日子时干', d.hourly.stem, WUSHU[d.daily.stem]);
  });
  /* 四化完整性：每层四颗，标签禄权科忌 */
  const dAll = Ziwei.flowDetail(c, { year: 2026, month: 10, day: 20, shichen: 5 });
  ['monthly','daily','hourly'].forEach(k => {
    eq('  ' + k + ' 四化数', dAll[k].sihua.length, 4);
    eq('  ' + k + ' 四化标签', dAll[k].sihua.map(x => x.label).join(''), '禄权科忌');
  });
  /* 边界：缺参返回 null */
  eq('  缺月参数', Ziwei.flowDetail(c, { year: 2026 }), null);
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
