/* =============================================================================
 * ziwei.js — 紫微斗数排盘引擎（本命盘 / 大限 / 流年）
 * -----------------------------------------------------------------------------
 * 零依赖，UMD：浏览器 <script> 与 Node.js require 均可。
 * 依赖 Lunar（js/lunar.js）。
 *
 * 署名：木雁山人 · 紫微斗数与风水笔记
 * Copyright (c) 2026 木雁山人   SPDX-License-Identifier: MIT
 *
 * 口径说明（详见 docs/ALGORITHM.md）：
 *  - 全书 / 中州派通行安星诀，夏历正月初一分年，不取立春分界；
 *  - 闰月按当月月数入算（不做上下月拆分）；23:00 归当日子时（晚子时不进位）；
 *  - 四化取「甲廉破武阳…癸破巨阴贪」通行十干四化；
 *  - 本项目只做「排盘演算 + 传统术语释义」，不输出吉凶断言、命运预测或改运建议。
 *
 * 校验：tests/test.js 以 5 组基准命盘逐宫对照开源排盘库 iztro。
 * ========================================================================== */
(function (root, factory) {
  var L = (typeof module === 'object' && module.exports) ? require('./lunar.js') : root.Lunar;
  var lib = factory(L);
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.Ziwei = lib;
})(typeof self !== 'undefined' ? self : this, function (Lunar) {
  'use strict';

  var mod = Lunar.mod;
  var B = Lunar.BRANCHES, S = Lunar.STEMS;

  /* ------------------------------ 常量表 ------------------------------ */
  /* 十二宫：由命宫起逆行安布 */
  var PALACE_NAMES = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '仆役', '官禄', '田宅', '福德', '父母'];
  var PALACE_ALIAS = { '仆役': '交友 / 奴仆', '兄弟': '兄弟', '父母': '父母' };

  /* 十四主星：相对紫微 / 天府（以寅=0 的十二宫序，顺行为正） */
  var ZIWEI_SERIES = [['紫微', 0], ['天机', -1], ['太阳', -3], ['武曲', -4], ['天同', -5], ['廉贞', -8]];
  var TIANFU_SERIES = [['天府', 0], ['太阴', 1], ['贪狼', 2], ['巨门', 3], ['天相', 4], ['天梁', 5], ['七杀', 6], ['破军', 10]];
  var MAJOR_STARS = ZIWEI_SERIES.concat(TIANFU_SERIES).map(function (x) { return x[0]; });

  /* 十干四化：[化禄, 化权, 化科, 化忌] */
  var SIHUA = {
    '甲': ['廉贞', '破军', '武曲', '太阳'], '乙': ['天机', '天梁', '紫微', '太阴'],
    '丙': ['天同', '天机', '文昌', '廉贞'], '丁': ['太阴', '天同', '天机', '巨门'],
    '戊': ['贪狼', '太阴', '右弼', '天机'], '己': ['武曲', '贪狼', '天梁', '文曲'],
    '庚': ['太阳', '武曲', '太阴', '天同'], '辛': ['巨门', '太阳', '文曲', '文昌'],
    '壬': ['天梁', '紫微', '左辅', '武曲'], '癸': ['破军', '巨门', '太阴', '贪狼']
  };
  var SIHUA_LABEL = ['禄', '权', '科', '忌'];

  /* 天魁 / 天钺（按生年天干）：甲戊庚牛羊，乙己鼠猴乡，丙丁猪鸡位，壬癸兔蛇藏，六辛逢虎马 */
  var KUI_YUE = {
    '甲': [1, 7], '乙': [0, 8], '丙': [11, 9], '丁': [11, 9], '戊': [1, 7],
    '己': [0, 8], '庚': [1, 7], '辛': [6, 2], '壬': [3, 5], '癸': [3, 5]
  };
  /* 禄存（按生年天干） */
  var LUCUN = { '甲': 2, '乙': 3, '丙': 5, '丁': 6, '戊': 5, '己': 6, '庚': 8, '辛': 9, '壬': 11, '癸': 0 };
  /* 天马（按生年地支三合）：寅午戌→申，申子辰→寅，巳酉丑→亥，亥卯未→巳 */
  var TIANMA = [8, 2, 11, 5]; /* 依三合组索引：寅午戌→申、申子辰→寅、巳酉丑→亥、亥卯未→巳，只落四马地 */
  /* 火星 / 铃星起点（按生年地支三合，各从起点起子时顺数生时） */
  var HUOXING_START = [1, 2, 3, 9];  /* 寅午戌→丑，申子辰→寅，巳酉丑→卯，亥卯未→酉 */
  var LINGXING_START = [3, 10, 10, 10]; /* 寅午戌→卯，其余→戌 */
  /* 孤辰 / 寡宿（按生年地支四组：亥子丑 / 寅卯辰 / 巳午未 / 申酉戌） */
  var GUCHEN = [2, 5, 8, 11], GUASU = [10, 1, 4, 7];
  /* 华盖 / 咸池（按生年地支三合） */
  var HUAGAI = [10, 4, 1, 7], XIANCHI = [3, 9, 6, 0];
  /* 蜚廉（按生年地支） */
  var FEILIAN = [8, 9, 10, 5, 6, 7, 2, 3, 4, 11, 0, 1];
  /* 天巫（按生月）：正五九→巳，二六十→申，三七十一→寅，四八十二→亥 */
  var TIANWU = [5, 8, 2, 11];
  /* 天厨（按生年天干）：甲丁巳，乙戊辛午，丙子，己申，庚寅，壬酉，癸亥 */
  var TIANCHU = [5, 6, 0, 5, 6, 8, 2, 6, 9, 11];
  /* 天官 / 天福（按生年天干） */
  var TIANGUAN = [7, 4, 5, 9, 10, 3, 11, 8, 2, 6];
  var TIANFU_FU = [9, 8, 0, 11, 3, 2, 6, 5, 4, 1];
  /* 阴煞（按生月）：正七寅、二八子、三九戌、四十申、五十一午、六十二辰 */
  var YINSHA = [2, 0, 10, 8, 6, 4];
  /* 天月（按生月） */
  var TIANYUE = [10, 5, 4, 2, 7, 3, 11, 7, 2, 6, 10, 2];

  /* 五行局：由命宫干支纳音定 */
  var JU_BY_ELEMENT = { '水': { name: '水二局', n: 2, changsheng: 8 }, '木': { name: '木三局', n: 3, changsheng: 11 },
    '金': { name: '金四局', n: 4, changsheng: 5 }, '土': { name: '土五局', n: 5, changsheng: 8 },
    '火': { name: '火六局', n: 6, changsheng: 2 } };
  var CHANGSHENG12 = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
  var BOSHI12 = ['博士', '力士', '青龙', '小耗', '将军', '奏书', '飞廉', '喜神', '病符', '大耗', '伏兵', '官府'];
  var JIANGQIAN12 = ['将星', '攀鞍', '岁驿', '息神', '华盖', '劫煞', '灾煞', '天煞', '指背', '咸池', '月煞', '亡神'];
  var SUIQIAN12 = ['岁建', '晦气', '丧门', '贯索', '官符', '小耗', '大耗', '龙德', '白虎', '天德', '吊客', '病符'];
  /* 将前十二神起点（按生年地支三合）：寅午戌→午，申子辰→子，巳酉丑→酉，亥卯未→卯 */
  var JIANGQIAN_START = [6, 0, 9, 3];
  /* 小限起点（按生年地支三合）：寅午戌→辰，申子辰→戌，巳酉丑→未，亥卯未→丑 */
  var XIAOXIAN_START = [4, 10, 7, 1];

  /* 身主（按生年地支）：子午→火星，丑未→天相，寅申→天梁，卯酉→天同，辰戌→文昌，巳亥→天机 */
  var SHENZHU = ['火星', '天相', '天梁', '天同', '文昌', '天机', '火星', '天相', '天梁', '天同', '文昌', '天机'];

  /* 星曜分类 */
  var MINOR = ['左辅', '右弼', '天魁', '天钺', '文昌', '文曲', '禄存', '天马', '擎羊', '陀罗', '火星', '铃星', '地空', '地劫'];

  /* ------------------------------ 工具 ------------------------------ */
  /** 生年地支三合组：0=寅午戌, 1=申子辰, 2=巳酉丑, 3=亥卯未 */
  function triad(branch) {
    var t = [1, 2, 0, 3, 1, 2, 0, 3, 1, 2, 0, 3];
    return t[branch];
  }
  /** 生年地支四组：0=亥子丑, 1=寅卯辰, 2=巳午未, 3=申酉戌 */
  function quarter(branch) { return Math.floor(mod(branch + 1, 12) / 3); }

  function emptyPalaces() {
    var arr = [];
    for (var i = 0; i < 12; i++) arr.push({ index: i, branch: B[i], majorStars: [], minorStars: [], adjectiveStars: [] });
    return arr;
  }
  function push(palaces, branch, name, group) {
    var p = palaces[mod(branch, 12)];
    if (group === 'major') p.majorStars.push({ name: name, group: group, mutagen: '' });
    else if (group === 'minor') p.minorStars.push({ name: name, group: group, mutagen: '' });
    else p.adjectiveStars.push({ name: name, group: group, mutagen: '' });
  }

  /* ------------------------------ 主流程 ------------------------------ */
  /**
   * 排本命盘
   * @param {Object} o
   *   calendar : 'solar' | 'lunar'
   *   year, month, day, isLeap : 日期（solar 时为公历，lunar 时为夏历）
   *   hour, minute             : 出生时刻（0–23 / 0–59）
   *   shichen                  : 可显式指定时辰序（子=0），优先于 hour
   *   gender                   : '男' | '女'
   *   longitude                : 可选，出生地经度，用于平太阳时修正（不含均时差）
   */
  function compute(o) {
    o = o || {};
    var gender = o.gender === '女' ? '女' : '男';
    var hour = Number(o.hour == null ? 12 : o.hour);
    var minute = Number(o.minute == null ? 0 : o.minute);

    /* 1. 平太阳时经度修正 */
    var corr = Lunar.solarTimeCorrectionMinutes(o.longitude);
    var effHour = hour + (minute + corr) / 60;
    var shichen = (o.shichen == null) ? Lunar.hourToShichen(Math.floor(mod(effHour, 24))) : Number(o.shichen);
    shichen = mod(shichen, 12);

    /* 2. 日期归一化 → 夏历 */
    var lun;
    if (o.calendar === 'lunar') {
      var sol = Lunar.lunarToSolar(Number(o.year), Number(o.month), Number(o.day), !!o.isLeap);
      lun = Lunar.buildLunar(Number(o.year), Number(o.month), Number(o.day), !!o.isLeap, sol);
    } else {
      lun = Lunar.solarToLunar(Number(o.year), Number(o.month), Number(o.day));
    }
    var lYear = lun.year, lMonth = lun.month, lDay = lun.day;
    var gz = lun.yearGanZhi;                 /* 生年干支 */
    var yearStem = gz.stem, yearBranch = gz.branch;

    /* 3. 命宫 / 身宫：寅起正月顺数生月，从该宫起子时，逆数生时安命、顺数生时安身 */
    var soulBranch = mod(lMonth + 1 - shichen, 12);
    var bodyBranch = mod(lMonth + 1 + shichen, 12);

    /* 4. 十二宫天干（五虎遁）与宫名（由命宫逆布） */
    var palaces = emptyPalaces();
    for (var i = 0; i < 12; i++) {
      palaces[i].stem = S[Lunar.palaceStem(yearStem, i)];
      palaces[i].stemIndex = Lunar.palaceStem(yearStem, i);
      palaces[i].ganZhi = palaces[i].stem + palaces[i].branch;
    }
    for (var k = 0; k < 12; k++) {
      var br = mod(soulBranch - k, 12);
      palaces[br].name = PALACE_NAMES[k];
      palaces[br].alias = PALACE_ALIAS[PALACE_NAMES[k]] || '';
      palaces[br].palaceIndex = k;
      palaces[br].isBodyPalace = (br === bodyBranch);
    }
    palaces[soulBranch].isSoulPalace = true;

    /* 5. 五行局：命宫干支纳音 */
    var nayin = Lunar.naYin(palaces[soulBranch].stemIndex, soulBranch);
    var element = nayin ? nayin.charAt(nayin.length - 1) : '木';
    var ju = JU_BY_ELEMENT[element];

    /* 6. 安紫微：商 = ceil(日/局数)，差 = 局数×商 − 日；从寅顺数商−1，差奇逆行、偶顺行 */
    var q = Math.ceil(lDay / ju.n);
    var diff = ju.n * q - lDay;
    var baseYin = q - 1;                  /* 以寅=0 的十二宫序 */
    var ziYin = diff === 0 ? baseYin : (diff % 2 ? baseYin - diff : baseYin + diff);
    ziYin = mod(ziYin, 12);
    var ziweiBranch = mod(ziYin + 2, 12); /* 寅=2 换算为地支序 */
    /* 天府：与紫微以寅申为轴对照，天府寅序 = 12 − 紫微寅序 */
    var fuYin = mod(12 - ziYin, 12);
    var tianfuBranch = mod(fuYin + 2, 12);

    /* 7. 十四主星 */
    ZIWEI_SERIES.forEach(function (s) { push(palaces, mod(ziYin + s[1] + 2, 12), s[0], 'major'); });
    TIANFU_SERIES.forEach(function (s) { push(palaces, mod(fuYin + s[1] + 2, 12), s[0], 'major'); });

    /* 8. 辅弼魁钺昌曲（按月 / 年干 / 时） */
    push(palaces, mod(4 + lMonth - 1, 12), '左辅', 'minor');   /* 辰起正月顺数生月 */
    push(palaces, mod(10 - lMonth + 1, 12), '右弼', 'minor');  /* 戌起正月逆数生月 */
    var ky = KUI_YUE[S[yearStem]];
    push(palaces, ky[0], '天魁', 'minor');
    push(palaces, ky[1], '天钺', 'minor');
    var wenchang = mod(10 - shichen, 12);   /* 戌起子时逆数生时 */
    var wenqu = mod(4 + shichen, 12);       /* 辰起子时顺数生时 */
    push(palaces, wenchang, '文昌', 'minor');
    push(palaces, wenqu, '文曲', 'minor');

    /* 9. 禄存 / 擎羊 / 陀罗 / 天马 */
    var lc = LUCUN[S[yearStem]];
    push(palaces, lc, '禄存', 'minor');
    push(palaces, mod(lc + 1, 12), '擎羊', 'minor');
    push(palaces, mod(lc - 1, 12), '陀罗', 'minor');
    push(palaces, TIANMA[triad(yearBranch)], '天马', 'minor');

    /* 10. 火星 / 铃星 / 地空 / 地劫 */
    var tri = triad(yearBranch);
    push(palaces, mod(HUOXING_START[tri] + shichen, 12), '火星', 'minor');
    push(palaces, mod(LINGXING_START[tri] + shichen, 12), '铃星', 'minor');
    push(palaces, mod(11 - shichen, 12), '地空', 'minor');  /* 亥起子时逆数 */
    push(palaces, mod(11 + shichen, 12), '地劫', 'minor');  /* 亥起子时顺数 */

    /* 11. 常见杂曜（口诀见 docs/ALGORITHM.md） */
    var A = function (b, n) { push(palaces, mod(b, 12), n, 'adjective'); };
    var d = lDay - 1, m = lMonth - 1, yb = yearBranch;

    A(mod(3 - yb, 12), '红鸾');                     /* 卯起子年逆数生年 */
    A(mod(3 - yb + 6, 12), '天喜');                 /* 红鸾对宫 */
    A(GUCHEN[quarter(yb)], '孤辰');
    A(GUASU[quarter(yb)], '寡宿');
    A(mod(yb + 9, 12), '天德');
    A(mod(yb + 5, 12), '月德');
    A(HUAGAI[tri], '华盖');
    A(XIANCHI[tri], '咸池');
    A(mod(9 + m, 12), '天刑');                      /* 酉起正月顺数生月 */
    A(mod(1 + m, 12), '天姚');                      /* 丑起正月顺数生月 */
    A(mod(8 + 2 * Math.floor(m / 2), 12), '解神');  /* 正二申、三四戌… */
    A(mod(10 - yb, 12), '年解');
    A(TIANWU[m % 4], '天巫');
    A(TIANCHU[yearStem], '天厨');
    A(TIANGUAN[yearStem], '天官');
    A(TIANFU_FU[yearStem], '天福');
    A(mod(4 + lMonth - 1 + d, 12), '三台');         /* 左辅宫起初一顺数生日 */
    A(mod(10 - lMonth + 1 - d, 12), '八座');        /* 右弼宫起初一逆数生日 */
    A(mod(4 + yb, 12), '龙池');                     /* 辰起子年顺数生年 */
    A(mod(10 - yb, 12), '凤阁');                    /* 戌起子年逆数生年 */
    A(mod(soulBranch + yb, 12), '天才');            /* 命宫起子年顺数生年 */
    A(mod(bodyBranch + yb, 12), '天寿');            /* 身宫起子年顺数生年 */
    A(mod(6 + shichen, 12), '台辅');                /* 午起子时顺数生时 */
    A(mod(2 + shichen, 12), '封诰');                /* 寅起子时顺数生时 */
    A(mod(wenchang + d - 1, 12), '恩光');           /* 文昌宫起初一顺数生日退一步 */
    A(mod(wenqu + d - 1, 12), '天贵');              /* 文曲宫起初一顺数生日退一步 */
    A(mod(6 - yb, 12), '天哭');
    A(mod(6 + yb, 12), '天虚');
    A(FEILIAN[yb], '蜚廉');
    /* 破碎：子午卯酉→巳，寅申巳亥→酉，辰戌丑未→丑 */
    var zheng = [0, 6, 3, 9], ma = [2, 8, 5, 11];
    A(zheng.indexOf(yb) >= 0 ? 5 : (ma.indexOf(yb) >= 0 ? 9 : 1), '破碎');
    /* 截路 / 空亡（按生年天干）：甲己申酉、乙庚午未、丙辛辰巳、丁壬寅卯、戊癸子丑 */
    var jielu = mod(8 - 2 * (yearStem % 5), 12);
    A(jielu, '截路');
    A(mod(jielu + 1, 12), '空亡');
    /* 天空（按生年地支顺行一位） */
    A(mod(yb + 1, 12), '天空');
    /* 旬空（按生年干支所在旬）：甲子旬戌亥、甲戌旬申酉…取前一空支 */
    var gzIndex = (function () {
      for (var i = 0; i < 60; i++) if (i % 10 === yearStem && i % 12 === yb) return i;
      return 0;
    })();
    A(mod(10 - Math.floor(gzIndex / 10) * 2, 12), '旬空');
    A(YINSHA[m % 6], '阴煞');
    A(TIANYUE[m], '天月');
    /* 天伤固定仆役宫、天使固定疾厄宫（iztro / 全书通行口径） */
    A(mod(soulBranch - 7, 12), '天伤');
    A(mod(soulBranch - 5, 12), '天使');

    /* 12. 生年四化：给对应星曜打标记 */
    applySihua(palaces, S[yearStem], 'origin');

    /* 13. 大限：阳男阴女顺行、阴男阳女逆行，起运年龄 = 局数 */
    var yearYang = (yearStem % 2 === 0);
    var forward = (yearYang === (gender === '男'));
    var dir = forward ? 1 : -1;
    for (var kk = 0; kk < 12; kk++) {
      var dbr = mod(soulBranch + dir * kk, 12);
      palaces[dbr].decadal = {
        range: [ju.n + kk * 10, ju.n + kk * 10 + 9],
        stem: palaces[dbr].stem, branch: palaces[dbr].branch,
        order: kk
      };
    }

    /* 14. 小限：按生年三合起 1 岁，男顺女逆，每 12 年一轮 */
    var xxStart = XIAOXIAN_START[triad(yearBranch)];
    var xxDir = (gender === '男') ? 1 : -1;
    for (var a = 1; a <= 120; a++) {
      var xbr = mod(xxStart + xxDir * (a - 1), 12);
      if (!palaces[xbr].ages) palaces[xbr].ages = [];
      if (a <= 72) palaces[xbr].ages.push(a);
    }

    /* 15. 长生十二神、博士十二神、将前十二神、岁前十二神 */
    var csDir = forward ? 1 : -1;
    for (var c = 0; c < 12; c++) {
      palaces[mod(ju.changsheng + csDir * c, 12)].changsheng12 = CHANGSHENG12[c];
      palaces[mod(lc + csDir * c, 12)].boshi12 = BOSHI12[c];
      palaces[mod(JIANGQIAN_START[tri] + c, 12)].jiangqian12 = JIANGQIAN12[c];
      palaces[mod(yb + c, 12)].suiqian12 = SUIQIAN12[c];
    }

    /* 16. 四柱时柱：hourStemIndex 已是五鼠遁所得子时天干序，顺数生时即得 */
    var hourStem = lun.fourPillars.hourStemIndex;
    var hourPillar = S[mod(hourStem + shichen, 10)] + B[shichen];

    /* 17. 命主 / 身主 */
    var soulStar = (function () {
      var map = { 0: '贪狼', 1: '巨门', 2: '禄存', 3: '文曲', 4: '廉贞', 5: '武曲', 6: '破军', 7: '武曲', 8: '廉贞', 9: '文曲', 10: '禄存', 11: '巨门' };
      return map[soulBranch];
    })();

    return {
      meta: {
        input: o, gender: gender, shichen: shichen, shichenName: B[shichen] + '时',
        shichenRange: Lunar.SHICHEN[shichen].range,
        solar: lun.solar, lunar: {
          year: lYear, month: lMonth, day: lDay, isLeap: lun.isLeap,
          text: lun.dateText, monthText: lun.monthText, dayText: lun.dayText
        },
        yearGanZhi: gz.text, yearStem: yearStem, yearBranch: yearBranch, zodiac: lun.zodiac,
        fourPillars: { year: lun.fourPillars.year, month: lun.fourPillars.month, day: lun.fourPillars.day, hour: hourPillar },
        naYin: nayin, fiveElementsClass: ju.name, juNumber: ju.n,
        soulPalace: B[soulBranch], soulPalaceIndex: soulBranch,
        bodyPalace: B[bodyBranch], bodyPalaceIndex: bodyBranch,
        ziweiPalace: B[ziweiBranch], tianfuPalace: B[tianfuBranch],
        soul: soulStar, body: SHENZHU[yearBranch],
        decadalForward: forward, decadalDirection: dir,
        solarTimeCorrection: corr,
        sihuaOrigin: SIHUA[S[yearStem]].slice()
      },
      palaces: palaces
    };
  }

  /** 给星曜附加四化标记（scope: origin=生年, decadal=大限, flow=流年） */
  function applySihua(palaces, stem, scope) {
    var list = SIHUA[stem];
    if (!list) return;
    list.forEach(function (name, i) {
      palaces.forEach(function (p) {
        ['majorStars', 'minorStars', 'adjectiveStars'].forEach(function (g) {
          p[g].forEach(function (s) {
            if (s.name === name) {
              if (!s.mutagens) s.mutagens = [];
              s.mutagens.push({ scope: scope, label: SIHUA_LABEL[i], stem: stem });
              if (scope === 'origin') s.mutagen = SIHUA_LABEL[i];
            }
          });
        });
      });
    });
  }

  /**
   * 大限 / 流年信息（不修改本命盘，返回叠盘数据）
   * @param {Object} chart compute() 返回值
   * @param {Number} year 公历年份
   */
  function flow(chart, year) {
    /* 取该公历年中（确保已过春节）的夏历年干支为流年干支 */
    var gz = Lunar.yearGanZhi(Lunar.solarToLunar(year, 6, 15).year);
    var stem = S[gz.stem], branch = gz.branch;
    var meta = chart.meta;
    var birthSolarYear = meta.solar.year;
    var age = year - birthSolarYear + 1;             /* 虚岁 */
    var decadal = null, decadalPalace = null;
    chart.palaces.forEach(function (p) {
      if (p.decadal && age >= p.decadal.range[0] && age <= p.decadal.range[1]) {
        decadal = p.decadal; decadalPalace = p;
      }
    });
    var flowPalace = chart.palaces[branch];
    var xiaoxianPalace = null;
    chart.palaces.forEach(function (p) { if (p.ages && p.ages.indexOf(age) >= 0) xiaoxianPalace = p; });
    return {
      year: year, ganZhi: gz.text, stem: stem, branch: B[branch], age: age,
      palace: flowPalace, palaceName: flowPalace.name,
      sihua: SIHUA[stem] ? SIHUA[stem].map(function (n, i) { return { star: n, label: SIHUA_LABEL[i] }; }) : [],
      decadal: decadal, decadalPalace: decadalPalace,
      decadalSihua: decadal ? (SIHUA[decadal.stem] || []).map(function (n, i) { return { star: n, label: SIHUA_LABEL[i] }; }) : [],
      xiaoxianPalace: xiaoxianPalace,
      suiqian12: chart.palaces.map(function (p) { return p.suiqian12; })
    };
  }

  /* ==========================================================================
   * 流月 / 流日 / 流时（斗君法，口径见 docs/ALGORITHM.md）
   * 依据《紫微斗数全书》卷二「安斗君诀」：
   *   于流年太岁宫起正月，逆至本生月；又从本生月起子时，顺数至本生时安斗君。
   * 流月命宫＝斗君起正月顺行；流日命宫＝流月宫起初一顺行；流时命宫＝流日宫起子时顺行。
   * 五虎遁定月干、五鼠遁定时干，六甲旬定日干；四化按各层天干另起一组。
   * 注：本层只算「命宫落宫 + 干支 + 四化」，不叠流曜星（与 iztro 分层口径一致）。
   * ========================================================================== */

  /** 五虎遁：年干定寅月正月天干（甲己丙作首，乙庚戊为头，丙辛庚上求，丁壬壬寅，戊癸甲寅） */
  var WUHU = [2, 4, 6, 8, 0]; /* 年干%5 → 正月(寅)天干索引：甲→丙,乙→戊,丙→庚,丁→壬,戊→甲 */
  /** 五鼠遁：日干定子时天干（甲己甲子，乙庚丙子，丙辛戊子，丁壬庚子，戊癸壬子） */
  var WUSHU = [0, 2, 4, 6, 8]; /* 日干%5 → 子时天干索引 */

  /**
   * 流月/流日/流时叠盘（斗君法）
   * @param {Object} chart compute() 返回值
   * @param {Object} o { year, month, day, shichen }
   *   year      : 公历年份（取该年农历干支为流年）
   *   month     : 农历月 1–12（闰月以本月数入算，半月归属见文档）
   *   day       : 农历日 1–30
   *   shichen   : 时辰序 0–11（子=0）
   * @returns {Object|null} 含 year/month/day/hour 四层；任一层缺参则为 null
   */
  function flowDetail(chart, o) {
    if (!chart || !o) return null;
    var year = Number(o.year), lMonth = Number(o.month), lDay = Number(o.day), shichen = Number(o.shichen);
    var meta = chart.meta;
    var birthMonth = Number(meta.lunar.month), birthHour = Number(meta.shichen);
    if (!year || !lMonth || !lDay || isNaN(shichen)) return null;

    /* 流年干支（与 flow() 同口径：取该年中已过春节的夏历年） */
    var gz = Lunar.yearGanZhi(Lunar.solarToLunar(year, 6, 15).year);
    var yearStemIdx = gz.stem, yearBranch = gz.branch;
    var yearStem = S[yearStemIdx];

    /* 斗君：流年太岁宫起正月逆数到生月 → 从生月宫起子时顺数到生时 */
    var monthPalace = mod(yearBranch - (birthMonth - 1), 12);
    var doujun = mod(monthPalace + birthHour, 12);
    /* 星格捷径复核：斗君 = 流年命宫 + (寅 - 本命命宫) */
    var shortcut = mod(yearBranch + (2 - Number(meta.soulPalaceIndex)), 12);
    if (shortcut !== doujun) doujun = shortcut; /* 两法等价，取捷径为准 */

    /* 流月命宫：斗君起正月顺行 */
    var monthBranch = mod(doujun + (lMonth - 1), 12);
    /* 流月干支：五虎遁月干 + 月建地支（正月寅、二月卯…） */
    var monthStemIdx = mod(WUHU[mod(yearStemIdx, 5)] + (lMonth - 1), 10);
    var monthBranchJian = mod(2 + (lMonth - 1), 12);
    var monthStem = S[monthStemIdx];

    /* 流日命宫：流月宫起初一顺行 */
    var dayBranch = mod(monthBranch + (lDay - 1), 12);
    /* 流日干支：公历该日干支（万年历口径，日干主四化） */
    var solarOfLunar = Lunar.lunarToSolar(year, lMonth, lDay, false);
    var dayGz = Lunar.dayGanZhi(solarOfLunar.year, solarOfLunar.month, solarOfLunar.day);
    var dayStemIdx = dayGz.stem, dayStem = S[dayStemIdx];

    /* 流时命宫：流日宫起子时顺行 */
    var hourBranch = mod(dayBranch + shichen, 12);
    /* 流时干支：五鼠遁时干 + 时辰地支 */
    var hourStemIdx = mod(WUSHU[mod(dayStemIdx, 5)] + shichen, 10);
    var hourStem = S[hourStemIdx];

    function layer(label, stemIdx, ganzhiBranch, palaceBranch, gzText) {
      var stem = S[stemIdx];
      return {
        label: label, ganZhi: gzText || (stem + B[ganzhiBranch]),
        stem: stem, branch: B[ganzhiBranch], branchIndex: ganzhiBranch,
        /* 命宫落宫（标记盘面用），与干支地支分开，避免月建/落宫混淆 */
        palaceBranch: palaceBranch, palace: chart.palaces[palaceBranch],
        palaceName: chart.palaces[palaceBranch].name,
        sihua: SIHUA[stem] ? SIHUA[stem].map(function (n, i) { return { star: n, label: SIHUA_LABEL[i] }; }) : []
      };
    }
    return {
      year: year, lunarMonth: lMonth, lunarDay: lDay, shichen: shichen,
      doujun: B[doujun], doujunIndex: doujun,
      monthly: layer('流月', monthStemIdx, monthBranchJian, monthBranch),
      daily: layer('流日', dayStemIdx, dayGz.branch, dayBranch, dayGz.text),
      hourly: layer('流时', hourStemIdx, shichen, hourBranch)
    };
  }

  /** 星曜在盘中的定位（用于飞星 / 三方四正） */
  function starPalace(chart, name) {
    var found = null;
    chart.palaces.forEach(function (p) {
      ['majorStars', 'minorStars', 'adjectiveStars'].forEach(function (g) {
        p[g].forEach(function (s) { if (s.name === name) found = p; });
      });
    });
    return found;
  }
  /**
   * 宫干飞化：以本宫天干起禄权科忌，四化星落在哪一宫即「飞入」哪一宫。
   * 落回本宫记「自化」。只呈现落宫坐标，不作吉凶判断。
   * @param {Object} chart compute() 返回值
   * @param {Number} branch 宫位地支序（0=子）
   */
  function palaceSihua(chart, branch) {
    var p = chart.palaces[branch];
    if (!p) return { stem: '', palaceName: '', items: [] };
    var list = SIHUA[p.stem] || [];
    return {
      stem: p.stem, palaceName: p.name,
      items: list.map(function (name, i) {
        var t = starPalace(chart, name);
        return {
          star: name, label: SIHUA_LABEL[i],
          branch: t ? t.branch : null, palaceName: t ? t.name : null,
          palaceIndex: t ? t.index : null,
          self: !!t && t.index === p.index
        };
      })
    };
  }

  /**
   * 全盘飞化表：十二宫各起本宫天干，列出四化星与其落宫。
   * 盘面飞化线、宫格自化标、导出图片共用这一份数据。
   * @param {Object} chart compute() 返回值
   */
  function flightMap(chart) {
    return chart.palaces.map(function (p) {
      var items = (SIHUA[p.stem] || []).map(function (name, i) {
        var t = starPalace(chart, name);
        return {
          label: SIHUA_LABEL[i], star: name,
          target: t ? t.index : null, targetName: t ? t.name : null,
          targetBranch: t ? t.branch : null,
          self: !!t && t.index === p.index
        };
      });
      return {
        index: p.index, stem: p.stem, name: p.name, branch: p.branch,
        items: items, selfItems: items.filter(function (x) { return x.self; }),
        selfLabels: items.filter(function (x) { return x.self; }).map(function (x) { return x.label; })
      };
    });
  }

  /** 三方四正：本宫 + 对宫 + 财帛位（三合）+ 官禄位（三合） */
  function surrounding(chart, branch) {
    return [branch, mod(branch + 6, 12), mod(branch + 4, 12), mod(branch + 8, 12)];
  }

  return {
    PALACE_NAMES: PALACE_NAMES, MAJOR_STARS: MAJOR_STARS, MINOR: MINOR,
    SIHUA: SIHUA, SIHUA_LABEL: SIHUA_LABEL,
    CHANGSHENG12: CHANGSHENG12, BOSHI12: BOSHI12, JIANGQIAN12: JIANGQIAN12, SUIQIAN12: SUIQIAN12,
    compute: compute, flow: flow, flowDetail: flowDetail, starPalace: starPalace, palaceSihua: palaceSihua,
    flightMap: flightMap, surrounding: surrounding,
    applySihua: applySihua, triad: triad, mod: mod
  };
});
