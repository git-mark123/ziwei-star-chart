/* =============================================================================
 * lunar.js — 夏历（农历）与干支基础库
 * -----------------------------------------------------------------------------
 * 零依赖，可同时用于浏览器 <script> 与 Node.js require。
 *
 * 依据：
 *  - 农历大小月/闰月数据：1900–2100 年通用 lunarInfo 编码表（公开万年历数据）。
 *    编码：bit15..bit4 为 1–12 月大小（1=30 天，0=29 天）；
 *          bit3..bit0 为闰月月份（0=无闰）；bit16 为闰月大小（1=30 天）。
 *  - 年干支：以夏历正月初一为岁首（紫微斗数通行口径，非立春分界）。
 *  - 日干支：儒略日数（JDN）推算，锚点 1900-01-01 = 甲戌日。
 *  - 月/时干支：五虎遁、五鼠遁。
 *
 * 说明：紫微斗数安星只依赖「夏历年干支 + 生月 + 生日 + 生时」，
 *      不依赖节气与日干支；四柱干支在此仅作资料展示。
 * ========================================================================== */
(function (root, factory) {
  var lib = factory();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.Lunar = lib;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------ 基础常量 ------------------------------ */
  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  var MONTH_CN = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  var DAY_CN = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  var SHICHEN = [
    { name: '子', range: '23:00–01:00', start: 23 }, { name: '丑', range: '01:00–03:00', start: 1 },
    { name: '寅', range: '03:00–05:00', start: 3 }, { name: '卯', range: '05:00–07:00', start: 5 },
    { name: '辰', range: '07:00–09:00', start: 7 }, { name: '巳', range: '09:00–11:00', start: 9 },
    { name: '午', range: '11:00–13:00', start: 11 }, { name: '未', range: '13:00–15:00', start: 13 },
    { name: '申', range: '15:00–17:00', start: 15 }, { name: '酉', range: '17:00–19:00', start: 17 },
    { name: '戌', range: '19:00–21:00', start: 19 }, { name: '亥', range: '21:00–23:00', start: 21 }
  ];

  /* 60 甲子纳音（每两组一纳音，共 30 条），用于定五行局 */
  var NA_YIN = [
    '海中金', '炉中火', '大林木', '路旁土', '剑锋金', '山头火', '涧下水', '城头土', '白蜡金', '杨柳木',
    '泉中水', '屋上土', '霹雳火', '松柏木', '长流水', '沙中金', '山下火', '平地木', '壁上土', '金箔金',
    '覆灯火', '天河水', '大驿土', '钗钏金', '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水'
  ];
  var NA_YIN_ELEMENT = { '金': '金', '木': '木', '水': '水', '火': '火', '土': '土' };

  /* 1900–2100 农历编码表 */
  var LUNAR_INFO = [
    0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2, /*1900-1909*/
    0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977, /*1910-1919*/
    0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970, /*1920-1929*/
    0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950, /*1930-1939*/
    0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557, /*1940-1949*/
    0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5d0, 0x14573, 0x052d0, 0x0a9a8, 0x0e950, 0x06aa0, /*1950-1959*/
    0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0, /*1960-1969*/
    0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b5a0, 0x195a6, /*1970-1979*/
    0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570, /*1980-1989*/
    0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x05ac0, 0x0ab60, 0x096d5, 0x092e0, /*1990-1999*/
    0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5, /*2000-2009*/
    0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930, /*2010-2019*/
    0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530, /*2020-2029*/
    0x05aa0, 0x076a3, 0x096d0, 0x04bd7, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45, /*2030-2039*/
    0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0, /*2040-2049*/
    0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0, /*2050-2059*/
    0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4, /*2060-2069*/
    0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0, /*2070-2079*/
    0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160, /*2080-2089*/
    0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252, /*2090-2099*/
    0x0d520                                                                                  /*2100*/
  ];

  var MIN_YEAR = 1900, MAX_YEAR = 2100;
  var DAY_MS = 86400000;
  var BASE = Date.UTC(1900, 0, 31); /* 1900-01-31 = 庚子年正月初一 */

  function mod(n, m) { return ((n % m) + m) % m; }

  function info(year) {
    if (year < MIN_YEAR || year > MAX_YEAR) throw new RangeError('农历年份需在 ' + MIN_YEAR + '–' + MAX_YEAR + ' 之间');
    return LUNAR_INFO[year - MIN_YEAR];
  }
  /** 该年闰月月份，0 表示无闰 */
  function leapMonth(year) { return info(year) & 0xf; }
  /** 该年闰月天数 */
  function leapDays(year) {
    var lm = leapMonth(year);
    return lm ? ((info(year) & 0x10000) ? 30 : 29) : 0;
  }
  /** 农历 y 年 m 月（非闰）天数 */
  function monthDays(year, m) {
    if (m < 1 || m > 12) throw new RangeError('农历月份需在 1–12 之间');
    return (info(year) & (0x8000 >> (m - 1))) ? 30 : 29;
  }
  /** 农历 y 年总天数 */
  function yearDays(year) {
    var sum = 348, i; /* 12 个月 × 29 天 = 348 */
    for (i = 0x8000; i > 0x8; i >>= 1) sum += (info(year) & i) ? 1 : 0;
    return sum + leapDays(year);
  }

  /** 儒略日数（公历 0h UTC） */
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var yy = y + 4800 - a;
    var mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy +
      Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }

  /** 六十甲子序（甲子=0）→ { stem, branch, text } */
  function ganZhiFromIndex(idx) {
    var i = mod(idx, 60);
    return { stem: i % 10, branch: i % 12, text: STEMS[i % 10] + BRANCHES[i % 12] };
  }
  /** 夏历 y 年干支（1864 = 甲子年），以正月初一分界 */
  function yearGanZhi(lunarYear) { return ganZhiFromIndex(lunarYear - 1864); }
  /** 公历日期的日干支，锚点 1900-01-01 = 甲戌（序 10） */
  function dayGanZhi(y, m, d) { return ganZhiFromIndex(jdn(y, m, d) + 49); }
  /** 五虎遁：由年干求寅月（寅宫）天干序号 */
  function yinMonthStem(yearStem) { return mod((yearStem % 5) * 2 + 2, 10); }
  /** 五鼠遁：由日干求子时天干序号 */
  function ziHourStem(dayStem) { return mod((dayStem % 5) * 2, 10); }
  /** 地支序（子=0）对应宫位的天干序（五虎遁顺布十二宫） */
  function palaceStem(yearStem, branchIdx) { return mod(yinMonthStem(yearStem) + mod(branchIdx - 2, 12), 10); }
  /** 六十甲子纳音 */
  function naYin(stem, branch) {
    /* 找同阴阳且序差为 0 的干支组合序号 */
    var idx = -1;
    for (var i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) { idx = i; break; }
    if (idx < 0) return null;
    return NA_YIN[Math.floor(idx / 2)];
  }
  /** 由时刻（小时 0–23）得时辰序（子=0）。23 点归入当日子时（晚子时，不进位） */
  function hourToShichen(hour) {
    if (hour === 23) return 0;
    return mod(Math.floor((hour + 1) / 2), 12);
  }

  /** 公历 → 夏历 */
  function solarToLunar(y, m, d) {
    if (y < 1900 || y > 2101) throw new RangeError('公历年份需在 1900–2101 之间');
    var offset = Math.floor((Date.UTC(y, m - 1, d) - BASE) / DAY_MS);
    if (offset < 0) throw new RangeError('日期早于 1900-01-31（本库数据下界）');
    var ly = MIN_YEAR;
    while (ly <= MAX_YEAR) {
      var yd = yearDays(ly);
      if (offset < yd) break;
      offset -= yd;
      ly++;
    }
    if (ly > MAX_YEAR) throw new RangeError('日期超出本库数据上界');
    var leap = leapMonth(ly), lm = 1, isLeap = false;
    while (lm <= 12) {
      var dm = monthDays(ly, lm);
      if (offset < dm) break;
      offset -= dm;
      if (leap === lm) {                 /* 闰月排在该月之后 */
        var dl = leapDays(ly);
        if (offset < dl) { isLeap = true; break; }
        offset -= dl;
      }
      lm++;
    }
    return buildLunar(ly, lm, offset + 1, isLeap);
  }

  /** 夏历 → 公历（isLeap 为是否闰月） */
  function lunarToSolar(ly, lm, ld, isLeap) {
    if (lm < 1 || lm > 12) throw new RangeError('农历月份需在 1–12 之间');
    var leap = leapMonth(ly);
    if (isLeap && leap !== lm) throw new RangeError('该夏历年没有闰' + MONTH_CN[lm - 1] + '月');
    var offset = 0, y, m;
    for (y = MIN_YEAR; y < ly; y++) offset += yearDays(y);
    for (m = 1; m < lm; m++) {
      offset += monthDays(ly, m);
      if (leap === m) offset += leapDays(ly);
    }
    if (isLeap) offset += monthDays(ly, lm);
    var maxDay = isLeap ? leapDays(ly) : monthDays(ly, lm);
    if (ld < 1 || ld > maxDay) throw new RangeError('农历日期超出该月天数（' + maxDay + ' 天）');
    offset += ld - 1;
    var dt = new Date(BASE + offset * DAY_MS);
    return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  }

  /** 组装完整的夏历日期对象（含四柱与展示文本） */
  function buildLunar(ly, lm, ld, isLeap, solar) {
    var gz = yearGanZhi(ly);
    var s = solar || lunarToSolar(ly, lm, ld, isLeap);
    var dayGz = dayGanZhi(s.year, s.month, s.day);
    var ymStem = yinMonthStem(gz.stem);
    var monthGz = ganZhiFromIndex(mod(ymStem + mod(lm - 1, 12), 10) + 100); /* 占位，下面按干支对重算 */
    /* 月柱天干 = 寅月干顺数 (lm-1)；月支 = 寅 + (lm-1) */
    var mStem = mod(ymStem + (lm - 1), 10), mBranch = mod(2 + lm - 1, 12);
    monthGz = { stem: mStem, branch: mBranch, text: STEMS[mStem] + BRANCHES[mBranch] };
    return {
      year: ly, month: lm, day: ld, isLeap: !!isLeap,
      monthText: (isLeap ? '闰' : '') + MONTH_CN[lm - 1] + '月',
      dayText: DAY_CN[ld - 1] || String(ld),
      dateText: gz.text + '年 ' + (isLeap ? '闰' : '') + MONTH_CN[lm - 1] + '月' + (DAY_CN[ld - 1] || ld) ,
      yearGanZhi: gz, zodiac: ZODIAC[gz.branch],
      solar: s,
      fourPillars: {
        year: gz.text,
        month: monthGz.text,
        day: dayGz.text,
        /* 时柱在排盘时由生时补上 */
        hourStemIndex: ziHourStem(dayGz.stem)
      }
    };
  }

  /** 平太阳时经度修正（不含均时差）：标准经线 120°E，每差 1° 差 4 分钟 */
  function solarTimeCorrectionMinutes(longitude) {
    if (longitude == null || longitude === '') return 0;
    return (Number(longitude) - 120) * 4;
  }

  return {
    STEMS: STEMS, BRANCHES: BRANCHES, ZODIAC: ZODIAC, MONTH_CN: MONTH_CN,
    DAY_CN: DAY_CN, SHICHEN: SHICHEN, NA_YIN: NA_YIN,
    MIN_YEAR: MIN_YEAR, MAX_YEAR: MAX_YEAR,
    mod: mod, info: info, leapMonth: leapMonth, leapDays: leapDays,
    monthDays: monthDays, yearDays: yearDays, jdn: jdn,
    ganZhiFromIndex: ganZhiFromIndex, yearGanZhi: yearGanZhi, dayGanZhi: dayGanZhi,
    yinMonthStem: yinMonthStem, ziHourStem: ziHourStem, palaceStem: palaceStem,
    naYin: naYin, hourToShichen: hourToShichen,
    solarToLunar: solarToLunar, lunarToSolar: lunarToSolar, buildLunar: buildLunar,
    solarTimeCorrectionMinutes: solarTimeCorrectionMinutes
  };
});
