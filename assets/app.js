/* =============================================================================
 * app.js — 紫微斗数排盘 · 界面与交互
 * -----------------------------------------------------------------------------
 * 零依赖。依赖 Lunar / Ziwei / StarsInfo（按序由 index.html 引入）。
 * 星轨动画沿用「星轨云海」主题的金线旋转星球绘制。
 *
 * 署名：木雁山人   SPDX-License-Identifier: MIT
 * ========================================================================== */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const B = Lunar.BRANCHES;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ------------------------------------------------------------ 状态 */
  const SAMPLES = [
    { c: 'solar', y: 2000, m: 8, d: 16, time: '04:00', g: '男', label: '庚辰 · 七月十七 · 寅时 · 男' },
    { c: 'solar', y: 1984, m: 2, d: 2, time: '00:30', g: '女', label: '甲子 · 正月初一 · 子时 · 女' },
    { c: 'solar', y: 1976, m: 9, d: 9, time: '16:00', g: '男', label: '丙辰 · 八月十六 · 申时 · 男' }
  ];
  const state = { cal: 'solar', gender: '男', chart: null, flowLevel: 'chart',
    flowYear: null, flowMonth: 1, flowDay: 1, flowHour: 2, selected: null, detail: null,
    flightMode: 'off' };

  /* 两套主题共用的绘图色板：CSS 负责页面，这里负责 Canvas 与 PNG */
  const PALETTES = {
    classic: {
      gold: '201,169,107', goldlt: '230,205,150', line: '#c9a96b', bright: '#e6cd96',
      bg: '#0a1726', panel: 'rgba(30,55,82,.95)', panel2: 'rgba(17,34,55,.9)',
      border: 'rgba(201,169,107,.8)', border2: 'rgba(190,210,230,.18)', rule: 'rgba(190,210,230,.12)',
      seal: '#a8402f', goldText: '#e6cd96', text: '#eaf1f5', text2: '#c6d4de',
      muted: '#8ea3b6', dim: '#8b754c', center: 'rgba(12,26,42,.97)',
      fl: { lu: '#7fc79b', quan: '#e0916a', ke: '#8fb8e6', ji: '#dfe3e4' }
    },
    light: {
      gold: '184,148,80', goldlt: '156,122,56', line: '#b89450', bright: '#9c7a38',
      bg: '#ffffff', panel: 'rgba(255,255,255,.96)', panel2: 'rgba(250,249,246,.95)',
      border: 'rgba(184,148,80,.7)', border2: 'rgba(184,148,80,.18)', rule: 'rgba(184,148,80,.14)',
      seal: '#b04a32', goldText: '#9c7a38', text: '#2a2a26', text2: '#55534b',
      muted: '#8a8578', dim: '#9c7a38', center: 'rgba(250,249,246,1)',
      fl: { lu: '#2f7d4f', quan: '#b4502c', ke: '#2f6493', ji: '#3a3a34' }
    }
  };
  const palette = () => PALETTES[document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'classic'];

  /* ============================================================ 星轨动画 */
  /* 沿用官网 assets/app.js 的金线旋转星球，封装为可多实例 */
  function startAstro(canvas, opts) {
    if (!canvas) return;
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    let W = 400, H = 400, cx = 200, cy = 200, R = 200, dpr = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      W = r.width || 400; H = r.height || 400;
      R = Math.min(W, H) / 2; cx = W / 2; cy = H / 2;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const stars = [];
    for (let i = 0; i < (opts.starCount || 72); i++) {
      stars.push({
        ang: Math.random() * Math.PI * 2, r: Math.sqrt(Math.random()) * 0.92,
        size: 0.6 + Math.random() * 1.7, base: 0.22 + Math.random() * 0.5,
        amp: 0.15 + Math.random() * 0.35, spd: 0.6 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2, spark: Math.random() < 0.18
      });
    }
    const planets = [
      { rf: 0.30, ang: 0.4, spd: 0.34, size: 4.2, glow: 14 },
      { rf: 0.46, ang: 2.1, spd: -0.22, size: 3.0, glow: 10 },
      { rf: 0.46, ang: 4.0, spd: -0.22, size: 2.2, glow: 8 },
      { rf: 0.62, ang: 1.0, spd: 0.15, size: 5.4, glow: 18 },
      { rf: 0.62, ang: 3.6, spd: 0.15, size: 2.6, glow: 9 },
      { rf: 0.78, ang: 5.2, spd: -0.10, size: 3.6, glow: 12 }
    ];
    function spark(x, y, s, op, bright) {
      ctx.globalAlpha = op; ctx.strokeStyle = bright; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke(); ctx.globalAlpha = 1;
    }
    function draw(t) {
      const P = palette();
      /* 日照雷门：星盘与星轨不画柔光；星轨云海维持原有绘制 */
      const flat = document.documentElement.getAttribute('data-theme') === 'light';
      ctx.clearRect(0, 0, W, H);
      if (!flat) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.05);
        g.addColorStop(0, `rgba(${P.gold},0.16)`);
        g.addColorStop(0.55, `rgba(${P.gold},0.05)`);
        g.addColorStop(1, `rgba(${P.gold},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.05, 0, Math.PI * 2); ctx.fill();
      }
      const rings = [0.30, 0.46, 0.62, 0.78];
      ctx.lineWidth = 1;
      rings.forEach((rr, i) => {
        ctx.beginPath(); ctx.arc(cx, cy, R * rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${P.gold},` + (0.32 - i * 0.05) + ')'; ctx.stroke();
      });
      const tickRot = t * 0.05;
      ctx.strokeStyle = `rgba(${P.goldlt},0.5)`;
      for (let k = 0; k < 12; k++) {
        const a = tickRot + k * Math.PI / 6;
        const r1 = R * 0.78, r2 = (k % 3 === 0) ? R * 0.84 : R * 0.815;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
      }
      const spokeRot = -t * 0.12;
      ctx.strokeStyle = `rgba(${P.gold},0.16)`; ctx.lineWidth = 0.8;
      for (let s = 0; s < 8; s++) {
        const sa = spokeRot + s * Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(sa) * R * 0.62, cy + Math.sin(sa) * R * 0.62); ctx.stroke();
      }
      stars.forEach(st => {
        const rr = R * st.r, x = cx + Math.cos(st.ang) * rr, y = cy + Math.sin(st.ang) * rr;
        let op = st.base + st.amp * Math.sin(t * st.spd + st.phase);
        op = Math.max(0, Math.min(1, op));
        if (st.spark) spark(x, y, st.size * 2.4, op, P.bright);
        else { ctx.globalAlpha = op; ctx.fillStyle = P.bright; ctx.beginPath(); ctx.arc(x, y, st.size, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      });
      planets.forEach(pl => {
        const a = pl.ang + t * pl.spd, x = cx + Math.cos(a) * R * pl.rf, y = cy + Math.sin(a) * R * pl.rf;
        if (!flat) {
          const gg = ctx.createRadialGradient(x, y, 0, x, y, pl.glow);
          gg.addColorStop(0, `rgba(${P.goldlt},0.55)`); gg.addColorStop(1, `rgba(${P.goldlt},0)`);
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, pl.glow, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = P.bright; ctx.beginPath(); ctx.arc(x, y, pl.size, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(${P.gold},0.9)`; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(x, y, pl.size, 0, Math.PI * 2); ctx.stroke();
      });
      const coreR = R * 0.085;
      if (!flat) {
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 4);
        cg.addColorStop(0, `rgba(${P.goldlt},0.9)`); cg.addColorStop(0.4, `rgba(${P.gold},0.35)`);
        cg.addColorStop(1, `rgba(${P.gold},0)`);
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, coreR * 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = P.bright; ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(${P.gold},0.5)`; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.14, 0, Math.PI * 2); ctx.stroke();
      for (let c = 0; c < 4; c++) {
        const ca = t * 0.18 + c * Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(ca) * R * 0.14, cy + Math.sin(ca) * R * 0.14);
        ctx.lineTo(cx + Math.cos(ca) * R * 0.17, cy + Math.sin(ca) * R * 0.17); ctx.stroke();
      }
    }
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (reduce) draw(0); }).observe(canvas);
    else window.addEventListener('resize', () => { resize(); if (reduce) draw(0); });
    /* 静态星轨（减少动态效果）换主题时重绘一次 */
    window.addEventListener('ziwei-themechange', () => { if (reduce) draw(0); });
    if (reduce) { draw(0); return; }
    let running = false, raf = 0, t0 = 0, elapsed = 0;
    function loop(now) { if (!running) return; draw((now - t0) / 1000); raf = requestAnimationFrame(loop); }
    function play() { if (!running) { running = true; t0 = performance.now() - elapsed * 1000; raf = requestAnimationFrame(loop); } }
    function pause() { if (running) { running = false; cancelAnimationFrame(raf); elapsed = (performance.now() - t0) / 1000; } }
    play();
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else play(); });
  }

  /* ============================================================ 表单 */
  function initForm() {
    const sel = $('#in-shichen');
    B.forEach((b, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = b + '时 · ' + Lunar.SHICHEN[i].range;
      sel.appendChild(o);
    });

    $$('#cal-seg button').forEach(btn => btn.addEventListener('click', () => {
      $$('#cal-seg button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on'); state.cal = btn.dataset.cal;
      $('#leap-wrap').hidden = state.cal !== 'lunar';
      $('#in-month').max = state.cal === 'lunar' ? 12 : 12;
      $('#in-day').max = state.cal === 'lunar' ? 30 : 31;
      updateShichen();
    }));
    $$('#gender-seg button').forEach(btn => btn.addEventListener('click', () => {
      $$('#gender-seg button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on'); state.gender = btn.dataset.g;
    }));
    ['#in-time', '#in-long', '#in-shichen'].forEach(id => $(id).addEventListener('input', updateShichen));
    $('#btn-cast').addEventListener('click', () => doCast(true));
    $$('.sample').forEach(btn => btn.addEventListener('click', () => {
      const s = SAMPLES[+btn.dataset.sample];
      setCal(s.c); $('#in-year').value = s.y; $('#in-month').value = s.m; $('#in-day').value = s.d;
      $('#in-time').value = s.time; $('#in-leap').checked = false;
      setGender(s.g); $('#in-long').value = ''; $('#in-shichen').value = '';
      updateShichen(); doCast(true);
    }));
    $$('.field input').forEach(el => el.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); doCast(true); }
    }));
  }
  function setCal(c) {
    state.cal = c;
    $$('#cal-seg button').forEach(b => b.classList.toggle('on', b.dataset.cal === c));
    $('#leap-wrap').hidden = c !== 'lunar';
  }
  function setGender(g) {
    state.gender = g;
    $$('#gender-seg button').forEach(b => b.classList.toggle('on', b.dataset.g === g));
  }
  function currentShichen() {
    const t = ($('#in-time').value || '12:00').split(':');
    let h = +t[0] + (+t[1] || 0) / 60;
    const lv = $('#in-long').value;
    if (lv !== '') h += (Number(lv) - 120) * 4 / 60;
    return { idx: Lunar.hourToShichen(Math.floor(Lunar.mod(h, 24))), hour: h };
  }
  function updateShichen() {
    const ov = $('#in-shichen').value;
    const idx = ov === '' ? currentShichen().idx : +ov;
    $('#shichen-name').textContent = B[idx] + '时';
    $('#shichen-range').textContent = Lunar.SHICHEN[idx].range;
    $('.shichen-note').textContent = ov === '' ? '由时刻自动判定' : '已手动覆盖';
  }
  function readForm() {
    const t = ($('#in-time').value || '12:00').split(':');
    const ov = $('#in-shichen').value;
    const lv = $('#in-long').value;
    const o = {
      calendar: state.cal,
      year: +$('#in-year').value, month: +$('#in-month').value, day: +$('#in-day').value,
      isLeap: $('#in-leap').checked,
      hour: +t[0], minute: +(t[1] || 0),
      gender: state.gender
    };
    if (ov !== '') o.shichen = +ov;
    if (lv !== '') o.longitude = Number(lv);
    return o;
  }

  /* ============================================================ 排盘渲染 */
  function doCast(scroll) {
    try {
      const input = readForm();
      state.chart = Ziwei.compute(input);
      state.selected = null; state.detail = null;
      render();
      if (scroll && window.innerWidth < 720) $('#chart').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      toast('日期超出范围或格式有误：' + (e && e.message ? e.message : e));
      console.error(e);
    }
  }
  function currentFlow() {
    if (!state.chart || state.flowLevel === 'chart' || !state.flowYear) return null;
    return {
      year: Ziwei.flow(state.chart, state.flowYear),
      detail: state.flowLevel === 'year' ? null : Ziwei.flowDetail(state.chart, {
        year: state.flowYear, month: state.flowMonth, day: state.flowDay, shichen: state.flowHour
      })
    };
  }
  /** 当前层级实际生效的运限（流年或流月/流日/流时） */
  const LEVEL_KEY = { year: 'year', month: 'monthly', day: 'daily', hour: 'hourly' };
  function activeLayer(flow) {
    if (!flow || !flow.detail) return null;
    return { year: flow.year, level: state.flowLevel, layer: flow.detail[LEVEL_KEY[state.flowLevel]], detail: flow.detail };
  }
  const SCOPE_CN = { origin: '生年', decadal: '大限', flow: '流年', monthly: '流月', daily: '流日', hourly: '流时' };
  function starMutagens(star, flow) {
    const out = (star.mutagens || []).slice();
    if (flow) {
      flow.year.sihua.forEach(x => { if (x.star === star.name) out.push({ scope: 'flow', label: x.label }); });
      flow.year.decadalSihua.forEach(x => { if (x.star === star.name) out.push({ scope: 'decadal', label: x.label }); });
      if (flow.detail) {
        ['monthly', 'daily', 'hourly'].forEach(k => {
          const layer = flow.detail[k];
          layer.sihua.forEach(x => { if (x.star === star.name) out.push({ scope: k, label: x.label }); });
        });
      }
    }
    return out;
  }
  function starHTML(star, cls, flow) {
    const ms = starMutagens(star, flow).map(m =>
      '<sup class="mutagen" data-h="' + m.label + '" data-scope="' + (m.scope || 'origin') + '">' + m.label + '</sup>').join('');
    return '<span class="star ' + cls + '" data-star="' + esc(star.name) + '">' + esc(star.name) + ms + '</span>';
  }
  function palaceHTML(p, chart, flow, flight) {
    const act = activeLayer(flow);
    const levelName = { year: '流年', month: '流月', day: '流日', hour: '流时' }[state.flowLevel];
    const isYearPalace = flow && flow.year.palace.index === p.index;
    const isActive = act && act.layer && act.layer.palaceBranch === p.index;
    const cls = [
      'palace',
      p.isSoulPalace ? 'is-soul' : '',
      p.isBodyPalace ? 'is-body' : '',
      state.selected === p.index ? 'is-selected' : '',
      isYearPalace ? 'is-flow' : '',
      flow && flow.year.decadalPalace && flow.year.decadalPalace.index === p.index ? 'is-decadal' : '',
      isActive && state.flowLevel !== 'year' ? 'is-active-flow' : ''
    ].filter(Boolean).join(' ');
    const majors = p.majorStars.map(s => starHTML(s, 'star-major', flow)).join('');
    const minors = p.minorStars.map(s => starHTML(s, 'star-minor', flow)).join('');
    const adjs = p.adjectiveStars.map(s => starHTML(s, 'star-adj', flow)).join('');
    const flags = [
      p.isSoulPalace ? '<span class="flag-soul">命</span>' : '',
      p.isBodyPalace ? '<span class="flag-body">身</span>' : '',
      isYearPalace && state.flowLevel === 'year' ? '<span class="flag-flow">流年</span>' : '',
      isActive && state.flowLevel !== 'year' ? '<span class="flag-flow flag-active">' + levelName + '</span>' : ''
    ].join('');
    /* 宫干自化：本宫天干化出的星若就落在本宫，标在宫干旁 */
    const selfBadges = flight && flight.selfItems.length
      ? '<span class="palace-self">' + flight.selfItems.map(x =>
        '<i data-h="' + x.label + '" title="自化' + x.label + ' · ' + esc(x.star) + '">自' + x.label + '</i>').join('') + '</span>'
      : '';
    return '<div class="' + cls + '" data-branch="' + p.branch + '" data-index="' + p.index + '" role="button" tabindex="0" ' +
      'aria-label="' + p.branch + '宫 · ' + p.name + '">' +
      '<div class="palace-head"><span class="palace-name">' + p.name + '</span>' +
      '<span class="palace-gz">' + p.stem + p.branch + selfBadges + '</span></div>' +
      '<div class="palace-major">' + majors + '</div>' +
      '<div class="palace-minor">' + minors + '</div>' +
      '<div class="palace-adj">' + adjs + '</div>' +
      '<div class="palace-foot"><span class="dec">' + (p.decadal ? p.decadal.range[0] + '–' + p.decadal.range[1] : '') + '</span>' +
      '<span>' + (p.changsheng12 || '') + '</span></div>' +
      '<div class="palace-flags">' + flags + '</div>' +
      '</div>';
  }
  function centerHTML(chart, flow) {
    const m = chart.meta;
    return '<div class="center-palace">' +
      '<canvas id="center-astro" width="320" height="320" aria-hidden="true"></canvas>' +
      '<div class="center-inner">' +
      '<div class="center-title">紫微斗数 · 命盘</div>' +
      '<div class="center-ju">' + esc(m.fiveElementsClass) + '</div>' +
      '<div class="center-pillars"><b>' + esc(m.yearGanZhi) + '</b>年 · ' + esc(m.zodiac) + '<br/>' +
      esc(m.fourPillars.year) + '　' + esc(m.fourPillars.month) + '<br/>' +
      esc(m.fourPillars.day) + '　' + esc(m.fourPillars.hour) + '</div>' +
      '<div class="center-meta">' +
      '命宫在<b>' + esc(m.soulPalace) + '</b>　身宫在<b>' + esc(m.bodyPalace) + '</b><br/>' +
      '命主<b>' + esc(m.soul) + '</b>　身主<b>' + esc(m.body) + '</b><br/>' +
      '纳音<b>' + esc(m.naYin || '') + '</b>　' + esc(m.shichenName) + '<br/>' +
      (flow ? '流年<b>' + esc(flow.year.ganZhi) + '</b>　虚岁<b>' + flow.year.age + '</b>' : '本命盘') +
      '</div></div><div class="center-seal">木雁山人</div></div>';
  }
  function render() {
    if (!state.chart) return;
    const chart = state.chart, flow = currentFlow();
    const grid = $('#chart-grid');
    const flights = Ziwei.flightMap(chart);
    const order = [5, 6, 7, 8, 4, 9, 3, 10, 2, 1, 0, 11]; /* 巳午未申 / 辰酉 / 卯戌 / 寅丑子亥 */
    let html = '';
    order.forEach((i, n) => {
      if (n === 4) html += centerHTML(chart, flow); /* 第 2 行第 2 列前插入中宫（grid-area 定位） */
      html += palaceHTML(chart.palaces[i], chart, flow, flights[i]);
    });
    grid.innerHTML = html;

    /* 事件：宫位 / 星曜 */
    $$('.palace', grid).forEach(el => {
      el.addEventListener('click', e => {
        const star = e.target.closest('[data-star]');
        if (star) { showStar(star.dataset.star, +el.dataset.index); e.stopPropagation(); return; }
        selectPalace(+el.dataset.index);
      });
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectPalace(+el.dataset.index); } });
    });
    startAstro($('#center-astro'), { starCount: 60 });

    /* 运限标记 */
    const act = activeLayer(flow);
    let tag = '本命盘';
    if (flow) {
      tag = flow.year.ganZhi + ' · 虚岁 ' + flow.year.age + ' · 流年命宫 ' + flow.year.palace.name;
      if (act && act.layer) {
        const lv = { month: '流月', day: '流日', hour: '流时' }[state.flowLevel];
        tag += ' ｜ ' + lv + ' ' + act.layer.ganZhi + ' · 命宫 ' + act.layer.palaceName;
      }
    }
    $('#flow-tag').textContent = tag;
    drawLines();
    if (state.detail) renderDetail();
    renderGlossaryOnce();
  }

  /* ============================================================ 连线层：三方四正 + 宫干飞化 */
  const FLIGHT_MODE_KEY = 'ziwei-flight';
  const FLIGHT_MODES = ['off', 'all', '禄', '权', '科', '忌'];
  const r1 = v => Math.round(v * 10) / 10;
  /** 宫位中心坐标（相对连线层） */
  function palaceCenters() {
    const svg = $('#chart-lines'), sr = svg.getBoundingClientRect(), out = {};
    $$('.palace', $('#chart-grid')).forEach(el => {
      const r = el.getBoundingClientRect();
      out[+el.dataset.index] = { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2 };
    });
    return { centers: out, W: sr.width, H: sr.height };
  }
  /** 两宫之间的弧线：起点终点内缩，按距离外弓，双向飞化自然分成两条 */
  function flightGeom(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist, uy = dy / dist;
    const trim = Math.min(46, Math.max(16, dist * 0.2));
    const sx = a.x + ux * trim, sy = a.y + uy * trim;
    const ex = b.x - ux * trim, ey = b.y - uy * trim;
    const bow = Math.min(58, dist * 0.16);
    const mx = (sx + ex) / 2 - uy * bow, my = (sy + ey) / 2 + ux * bow;
    return {
      sx: sx, sy: sy, ex: ex, ey: ey, mx: mx, my: my,
      d: 'M' + r1(sx) + ' ' + r1(sy) + 'Q' + r1(mx) + ' ' + r1(my) + ' ' + r1(ex) + ' ' + r1(ey),
      mid: { x: 0.25 * sx + 0.5 * mx + 0.25 * ex, y: 0.25 * sy + 0.5 * my + 0.25 * ey },
      angle: Math.atan2(ey - my, ex - mx)
    };
  }
  function arrowPoly(g, size) {
    const c = Math.cos(g.angle), s = Math.sin(g.angle), w = size * 0.46;
    const bx = g.ex - c * size, by = g.ey - s * size;
    return [g.ex, g.ey, bx - s * w, by + c * w, bx + s * w, by - c * w].map(r1).join(',');
  }
  /** 当前该画哪些飞化：图层设定 + 选中宫的出飞与入飞 */
  function flightLines() {
    const mode = state.flightMode, sel = state.selected, out = [];
    const narrow = window.innerWidth < 720;
    if (!state.chart) return out;
    Ziwei.flightMap(state.chart).forEach(f => f.items.forEach(it => {
      if (it.self || it.target == null) return;
      const isSrc = sel === f.index, isDst = sel === it.target;
      const inMode = mode !== 'off' && (mode === 'all' || mode === it.label);
      if (!inMode && !isSrc && !isDst) return;
      /* 窄屏宫格小，全网线再淡一点，免得盖住星名 */
      const dim = narrow && !isSrc && !isDst ? 0.78 : 1;
      out.push({
        label: it.label, src: f.index, target: it.target, isSrc: isSrc, isDst: isDst,
        width: (isSrc ? 1.9 : (isDst ? 1.4 : (mode === 'all' ? 0.7 : 1.15))) * (dim === 1 ? 1 : 0.9),
        opacity: Math.min(1, (isSrc ? 0.95 : (isDst ? 0.62 : (mode === 'all' ? 0.15 : 0.7))) * dim)
      });
    }));
    return out;
  }
  /** 二次贝塞尔曲线上 t 处坐标（用于摆放四化标签） */
  function curvePoint(g, t) {
    const u = 1 - t;
    return { x: u * u * g.sx + 2 * t * u * g.mx + t * t * g.ex, y: u * u * g.sy + 2 * t * u * g.my + t * t * g.ey };
  }
  function drawLines() {
    const svg = $('#chart-lines');
    if (!svg) return;
    if (!state.chart) { svg.innerHTML = ''; return; }
    const { centers, W, H } = palaceCenters();
    const P = palette(), sel = state.selected, showAll = state.flightMode !== 'off';
    const CH = { '禄': P.fl.lu, '权': P.fl.quan, '科': P.fl.ke, '忌': P.fl.ji };
    /* 中宫挖空：飞化线只走宫位之间，不压中心文字（连宫格外的边距一起让开） */
    const ce = $('.center-palace');
    let hole = null;
    if (ce) {
      const sr = svg.getBoundingClientRect(), cr = ce.getBoundingClientRect();
      hole = { x: cr.left - sr.left - 4, y: cr.top - sr.top - 4, w: cr.width + 8, h: cr.height + 8 };
    }
    const inHole = (pt, pad) => !!hole && pt.x > hole.x - pad && pt.x < hole.x + hole.w + pad &&
      pt.y > hole.y - pad && pt.y < hole.y + hole.h + pad;
    let lines = '', labels = '', ghost = '';

    /* 三方四正：选中宫与其对宫、财帛位、官禄位 */
    if (sel != null && centers[sel]) {
      const pts = Ziwei.surrounding(state.chart, sel)
        .map(b => centers[b] ? { x: centers[b].x, y: centers[b].y, b: b } : null).filter(Boolean);
      const op = showAll ? 0.3 : 0.62;
      for (let i = 1; i < pts.length; i++) {
        lines += '<line x1="' + r1(pts[0].x) + '" y1="' + r1(pts[0].y) + '" x2="' + r1(pts[i].x) + '" y2="' + r1(pts[i].y) +
          '" stroke="' + P.bright + '" stroke-opacity="' + op + '" stroke-width="1" stroke-dasharray="5 5"/>';
      }
      pts.forEach((p, i) => {
        labels += '<circle cx="' + r1(p.x) + '" cy="' + r1(p.y) + '" r="' + (i === 0 ? 4.5 : 3.2) + '" fill="' +
          (i === 0 ? P.bright : P.bg) + '" stroke="' + P.bright + '" stroke-width="1" stroke-opacity="' + (i === 0 ? .95 : .6) + '"/>';
        if (i > 0) labels += '<text x="' + r1(p.x) + '" y="' + r1(p.y - 9) + '" text-anchor="middle" fill="' + P.bright +
          '" font-size="10" font-family="serif" fill-opacity=".7">' + B[p.b] + '</text>';
      });
    }

    /* 宫干飞化：颜色分禄权科忌，箭头指落宫；只有本宫飞出的线带四化标签 */
    flightLines().forEach(it => {
      const a = centers[it.src], b = centers[it.target];
      if (!a || !b) return;
      const g = flightGeom(a, b), col = CH[it.label];
      const dash = it.label === '忌' ? 'stroke-dasharray="1.5 4"' : (it.label === '科' ? 'stroke-dasharray="7 4"' : '');
      lines += '<path class="fly" data-src="' + it.src + '" data-target="' + it.target + '" data-label="' + it.label +
        '" d="' + g.d + '" fill="none" stroke="' + col + '" stroke-width="' + it.width +
        '" stroke-opacity="' + it.opacity + '" stroke-linecap="round" ' + dash + '/>';
      lines += '<polygon points="' + arrowPoly(g, Math.max(4.4, it.width * 4.6)) + '" fill="' + col +
        '" fill-opacity="' + Math.min(1, it.opacity + 0.08) + '"/>';
      /* 极淡余线：中宫内不断线，只作走向提示，不压字 */
      ghost += '<path d="' + g.d + '" fill="none" stroke="' + col + '" stroke-width="' + Math.max(0.6, it.width * 0.9) +
        '" stroke-opacity="' + Math.max(0.03, it.opacity * 0.09).toFixed(3) + '" stroke-linecap="round"/>';
      if (!it.isSrc) return;
      /* 标签尽量靠近线中段，但必须落在中宫之外 */
      const ts = [];
      for (let v = 0.12; v <= 0.881; v += 0.04) ts.push(v);
      ts.sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5));
      let at = null;
      for (let i = 0; i < ts.length; i++) {
        const pt = curvePoint(g, ts[i]);
        if (!inHole(pt, 11)) { at = pt; break; }
      }
      if (!at) at = curvePoint(g, ts[ts.length - 1]);
      labels += '<circle cx="' + r1(at.x) + '" cy="' + r1(at.y) + '" r="8.5" fill="' + P.bg +
        '" stroke="' + col + '" stroke-width="1" stroke-opacity=".85"/>';
      labels += '<text x="' + r1(at.x) + '" y="' + r1(at.y + 3.4) + '" text-anchor="middle" font-size="9.5" ' +
        'font-family="serif" fill="' + col + '">' + it.label + '</text>';
    });
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    /* 中宫用柔化遮罩：飞化线逼近中心时淡出，离开后淡入，不留硬断茬 */
    const mask = hole
      ? '<defs><filter id="fly-blur" x="-40%" y="-40%" width="180%" height="180%">' +
        '<feGaussianBlur stdDeviation="9"/></filter>' +
        '<mask id="fly-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="' + r1(W) + '" height="' + r1(H) + '">' +
        '<rect x="0" y="0" width="' + r1(W) + '" height="' + r1(H) + '" fill="#fff"/>' +
        '<rect x="' + r1(hole.x) + '" y="' + r1(hole.y) + '" width="' + r1(hole.w) + '" height="' + r1(hole.h) +
        '" fill="#000" filter="url(#fly-blur)"/></mask></defs>'
      : '';
    svg.innerHTML = mask + ghost + '<g' + (hole ? ' mask="url(#fly-mask)"' : '') + '>' + lines + '</g>' + labels;
  }

  /* ============================================================ 详情面板 */
  function selectPalace(idx) {
    state.selected = idx; state.detail = { type: 'palace', idx: idx };
    $$('.palace').forEach(el => el.classList.toggle('is-selected', +el.dataset.index === idx));
    drawLines(); renderDetail();
  }
  function showStar(name, palaceIdx) {
    state.selected = palaceIdx; state.detail = { type: 'star', name: name, idx: palaceIdx };
    $$('.palace').forEach(el => el.classList.toggle('is-selected', +el.dataset.index === palaceIdx));
    drawLines(); renderDetail();
  }
  function renderDetail() {
    const empty = $('#detail-empty'), body = $('#detail-body');
    if (!state.detail || !state.chart) { empty.hidden = false; body.hidden = true; return; }
    empty.hidden = true; body.hidden = false;
    const chart = state.chart, flow = currentFlow();
    const p = chart.palaces[state.detail.idx];
    if (state.detail.type === 'star') {
      const info = StarsInfo.get(state.detail.name);
      const star = [].concat(p.majorStars, p.minorStars, p.adjectiveStars).find(s => s.name === state.detail.name);
      const ms = star ? starMutagens(star, flow) : [];
      body.innerHTML =
        '<div class="detail-head"><p class="detail-kicker">STAR · ' + esc(info.type) + '</p>' +
        '<h3 class="detail-title">' + esc(info.name) + '</h3>' +
        '<p class="detail-sub">落于 ' + esc(p.stem + p.branch) + ' · ' + esc(p.name) + (p.alias ? '（' + esc(p.alias) + '）' : '') + '</p></div>' +
        '<div class="detail-sec"><h4>传统释义</h4><p>' + esc(info.text) + '</p></div>' +
        '<div class="detail-sec"><h4>四化标记</h4><p>' +
        (ms.length ? ms.map(m => '化' + m.label + '（' + (SCOPE_CN[m.scope] || '生年') + '）').join('、') : '本盘未见四化引动') +
        '</p></div>' +
        '<div class="detail-sec"><h4>读法提醒</h4><p>星情看宫位性质，倾向而非判词；须合三方四正与同宫星群同看。</p></div>' +
        '<button class="detail-back" id="detail-back">← 返回宫位</button>';
      $('#detail-back').addEventListener('click', () => selectPalace(p.index));
      return;
    }
    /* 宫位详情 */
    const info = StarsInfo.get(p.name);
    const chips = (arr, cls) => arr.length
      ? '<div class="detail-stars">' + arr.map(s => '<span class="detail-chip ' + cls + '" data-star="' + esc(s.name) + '">' + esc(s.name) + '</span>').join('') + '</div>'
      : '<p style="font-size:12px;color:var(--muted)">此宫暂无该组星曜</p>';
    const fh = Ziwei.palaceSihua(chart, p.index);
    const fhRows = fh.items.map(it =>
      '<button type="button" class="sihua-row" data-jump="' + (it.palaceIndex == null ? '' : it.palaceIndex) + '">' +
      '<span class="mutagen" data-h="' + it.label + '">' + it.label + '</span>' +
      '<span class="sihua-star">' + esc(it.star) + '</span>' +
      '<span class="sihua-arrow">→</span>' +
      '<span class="sihua-target">' + (it.palaceName ? esc(it.palaceName) + ' · ' + esc(it.branch) : '盘中未见') +
      (it.self ? '<em>自化</em>' : '') + '</span></button>').join('');
    const rows = [
      ['宫位干支', p.ganZhi], ['宫位别名', p.alias || '—'],
      ['大限', p.decadal ? p.decadal.range[0] + '–' + p.decadal.range[1] + ' 岁' : '—'],
      ['小限', (p.ages || []).slice(0, 6).join('、') + (p.ages && p.ages.length > 6 ? ' …' : '') + ' 岁'],
      ['长生十二神', p.changsheng12 || '—'], ['博士十二神', p.boshi12 || '—'],
      ['将前十二神', p.jiangqian12 || '—'], ['岁前十二神', p.suiqian12 || '—'],
      ['三方四正', Ziwei.surrounding(chart, p.index).map(b => B[b]).join(' · ')]
    ];
    body.innerHTML =
      '<div class="detail-head"><p class="detail-kicker">PALACE · ' + esc(p.stem + p.branch) + '</p>' +
      '<h3 class="detail-title">' + esc(p.name) + '</h3>' +
      '<p class="detail-sub">' + (p.isSoulPalace ? '命宫 · 全盘坐标原点' : p.isBodyPalace ? '身宫所落' : '十二宫之一') +
      (flow && activeLayer(flow) && activeLayer(flow).layer.palaceBranch === p.index ? ' · 当前运限命宫' : '') + '</p></div>' +
      '<div class="detail-sec"><h4>宫位释义</h4><p>' + esc(info.text) + '</p></div>' +
      '<div class="detail-sec"><h4>宫干飞化 · ' + esc(p.stem) + '干</h4>' +
      '<div class="sihua-list">' + fhRows + '</div>' +
      '<p class="sihua-note">本命宫干按十干四化起禄权科忌，四化星落于何宫即飞入何宫，落回本宫为自化。只标落宫坐标，不作吉凶判断。</p></div>' +
      '<div class="detail-sec"><h4>主星</h4>' + chips(p.majorStars, 'major') + '</div>' +
      '<div class="detail-sec"><h4>辅佐煞曜</h4>' + chips(p.minorStars, '') + '</div>' +
      '<div class="detail-sec"><h4>杂曜</h4>' + chips(p.adjectiveStars, '') + '</div>' +
      '<div class="detail-sec"><h4>盘面资料</h4><div class="detail-rows">' +
      rows.map(r => '<div class="detail-row"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>').join('') +
      '</div></div>' +
      '<p class="trine-note">连线显示本宫与其三方四正：对宫、财帛位、官禄位，读盘时视为一组。</p>';
    $$('.detail-chip', body).forEach(el => el.addEventListener('click', () => showStar(el.dataset.star, p.index)));
    $$('.sihua-row', body).forEach(el => el.addEventListener('click', () => {
      const j = el.dataset.jump;
      if (j !== '') selectPalace(+j);
    }));
  }

  /* ============================================================ 运限（本命/流年/流月/流日/流时） */
  const SHICHEN_CN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  function syncFlowUI() {
    const lv = state.flowLevel, on = lv !== 'chart';
    $('#flow-inputs').hidden = !on;
    $('#flow-month-wrap').hidden = !(lv === 'month' || lv === 'day' || lv === 'hour');
    $('#flow-day-wrap').hidden = !(lv === 'day' || lv === 'hour');
    $('#flow-hour-wrap').hidden = lv !== 'hour';
    $$('#flow-level button').forEach(b => b.classList.toggle('on', b.dataset.level === lv));
    $('#flow-year').value = state.flowYear || new Date().getFullYear();
    $('#flow-month').value = state.flowMonth;
    $('#flow-day').value = state.flowDay;
    $('#flow-hour').value = state.flowHour;
    $('#flow-prev').setAttribute('aria-label', '上' + ({ year: '年', month: '月', day: '日', hour: '时辰' }[lv] || '一'));
    $('#flow-next').setAttribute('aria-label', '下' + ({ year: '年', month: '月', day: '日', hour: '时辰' }[lv] || '一'));
  }
  function setLevel(lv) {
    state.flowLevel = lv;
    if (lv !== 'chart' && !state.flowYear) state.flowYear = new Date().getFullYear();
    syncFlowUI(); render();
  }
  function stepFlow(dir) {
    const lv = state.flowLevel;
    if (lv === 'month') {
      state.flowMonth += dir;
      if (state.flowMonth > 12) { state.flowMonth = 1; state.flowYear++; }
      if (state.flowMonth < 1) { state.flowMonth = 12; state.flowYear--; }
    } else if (lv === 'day') {
      state.flowDay += dir;
      const dim = state.flowMonth === 2 ? 29 : ([4,6,9,11].indexOf(state.flowMonth) >= 0 ? 30 : 31);
      if (state.flowDay > dim) { state.flowDay = 1; stepMonth(dir); }
      if (state.flowDay < 1) { state.flowDay = dim; stepMonth(-dir); }
    } else if (lv === 'hour') {
      state.flowHour = (state.flowHour + dir + 12) % 12;
      if (dir > 0 && state.flowHour === 0) stepDay(1);
      if (dir < 0 && state.flowHour === 11) stepDay(-1);
    } else {
      state.flowYear = Math.max(1900, Math.min(2100, (state.flowYear || new Date().getFullYear()) + dir));
    }
    syncFlowUI(); render();
  }
  function stepMonth(d) {
    state.flowMonth += d;
    if (state.flowMonth > 12) { state.flowMonth = 1; state.flowYear++; }
    if (state.flowMonth < 1) { state.flowMonth = 12; state.flowYear--; }
  }
  function stepDay(d) {
    state.flowDay += d;
    const dim = state.flowMonth === 2 ? 29 : ([4,6,9,11].indexOf(state.flowMonth) >= 0 ? 30 : 31);
    if (state.flowDay > dim) { state.flowDay = 1; stepMonth(d); }
    if (state.flowDay < 1) { state.flowDay = dim; stepMonth(d); }
  }
  function initFlow() {
    SHICHEN_CN.forEach((n, i) => {
      const opt = document.createElement('option'); opt.value = i; opt.textContent = n + '时'; $('#flow-hour').appendChild(opt);
    });
    state.flowYear = new Date().getFullYear();
    $$('#flow-level button').forEach(b => b.addEventListener('click', () => setLevel(b.dataset.level)));
    $('#flow-prev').addEventListener('click', () => stepFlow(-1));
    $('#flow-next').addEventListener('click', () => stepFlow(1));
    $('#flow-year').addEventListener('change', () => { state.flowYear = Math.max(1900, Math.min(2100, +$('#flow-year').value || 2026)); render(); });
    $('#flow-month').addEventListener('change', () => { state.flowMonth = Math.max(1, Math.min(12, +$('#flow-month').value || 1)); render(); });
    $('#flow-day').addEventListener('change', () => { state.flowDay = Math.max(1, Math.min(30, +$('#flow-day').value || 1)); render(); });
    $('#flow-hour').addEventListener('change', () => { state.flowHour = +$('#flow-hour').value || 0; render(); });
    syncFlowUI();
  }

  /* 飞化图层：关 / 全 / 只看一种化；选择记在本机 */
  function initFlight() {
    const box = $('#flight-mode');
    if (!box) return;
    const btns = $$('button', box);
    function apply(mode, persist) {
      state.flightMode = FLIGHT_MODES.indexOf(mode) >= 0 ? mode : 'off';
      btns.forEach(b => b.classList.toggle('on', b.dataset.mode === state.flightMode));
      if (persist) { try { localStorage.setItem(FLIGHT_MODE_KEY, state.flightMode); } catch (e) {} }
      drawLines();
    }
    btns.forEach(b => b.addEventListener('click', () => apply(b.dataset.mode, true)));
    let saved = null; try { saved = localStorage.getItem(FLIGHT_MODE_KEY); } catch (e) {}
    apply(saved || 'off', false);
  }

  /* ============================================================ 导出 */
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function download(name, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  function initTools() {
    $('#btn-json').addEventListener('click', () => {
      if (!state.chart) return;
      const c = state.chart, f = currentFlow();
      const data = {
        generator: '木雁山人 · 紫微斗数排盘（星轨云海）', version: '1.0',
        note: '仅供传统术数文化研究与教学使用；不含吉凶断言或预测。',
        generatedAt: new Date().toISOString(),
        input: c.meta.input, meta: c.meta, palaces: c.palaces,
        flow: f ? {
          level: state.flowLevel,
          year: { ganZhi: f.year.ganZhi, age: f.year.age, palace: f.year.palaceName,
            sihua: f.year.sihua, decadal: f.year.decadal, decadalSihua: f.year.decadalSihua },
          detail: f.detail ? {
            doujun: f.detail.doujun,
            monthly: { ganZhi: f.detail.monthly.ganZhi, palace: f.detail.monthly.palaceName, sihua: f.detail.monthly.sihua },
            daily: { ganZhi: f.detail.daily.ganZhi, palace: f.detail.daily.palaceName, sihua: f.detail.daily.sihua },
            hourly: { ganZhi: f.detail.hourly.ganZhi, palace: f.detail.hourly.palaceName, sihua: f.detail.hourly.sihua }
          } : null
        } : null
      };
      download('ziwei-chart-' + c.meta.yearGanZhi + '.json', JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
      toast('已导出完整命盘 JSON');
    });
    $('#btn-png').addEventListener('click', () => {
      if (!state.chart) return;
      try { const url = drawPNG(state.chart, currentFlow()); const a = document.createElement('a');
        a.href = url; a.download = 'ziwei-chart-' + state.chart.meta.yearGanZhi + '.png';
        document.body.appendChild(a); a.click(); document.body.removeChild(a); toast('已存为 PNG 图片'); }
      catch (e) { toast('图片导出失败：' + e.message); }
    });
    $('#btn-share').addEventListener('click', () => {
      const i = readForm();
      const q = new URLSearchParams({ c: i.calendar, y: i.year, m: i.month, d: i.day,
        t: $('#in-time').value, g: i.gender });
      if (i.isLeap) q.set('l', '1');
      if (i.longitude != null) q.set('lon', i.longitude);
      if ($('#in-shichen').value !== '') q.set('s', $('#in-shichen').value);
      if (state.flowLevel !== 'chart' && state.flowYear) {
        q.set('lv', state.flowLevel); q.set('f', state.flowYear);
        if (state.flowLevel !== 'year') q.set('fm', state.flowMonth);
        if (state.flowLevel === 'day' || state.flowLevel === 'hour') q.set('fd', state.flowDay);
        if (state.flowLevel === 'hour') q.set('fh', state.flowHour);
      }
      const url = location.origin + location.pathname + '?' + q.toString();
      const done = () => toast('分享链接已复制');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => prompt('复制链接：', url));
      else prompt('复制链接：', url);
    });
    $('#btn-print').addEventListener('click', () => window.print());
  }

  /* Canvas 绘制命盘 PNG（零依赖） */
  function drawPNG(chart, flow) {
    const SZ = 1200, cv = document.createElement('canvas');
    cv.width = SZ; cv.height = SZ;
    const x = cv.getContext('2d');
    const P = palette();
    x.fillStyle = P.bg; x.fillRect(0, 0, SZ, SZ);
    /* 日照雷门导出的盘面同样不铺柔光 */
    if (document.documentElement.getAttribute('data-theme') !== 'light') {
      const g = x.createRadialGradient(SZ / 2, SZ / 2, 0, SZ / 2, SZ / 2, SZ * 0.7);
      g.addColorStop(0, `rgba(${P.gold},.10)`); g.addColorStop(1, `rgba(${P.gold},0)`);
      x.fillStyle = g; x.fillRect(0, 0, SZ, SZ);
    }
    const pad = 16, gap = 6, cell = (SZ - pad * 2 - gap * 3) / 4;
    const pos = { '巳': [0, 0], '午': [1, 0], '未': [2, 0], '申': [3, 0], '辰': [0, 1], '酉': [3, 1],
      '卯': [0, 2], '戌': [3, 2], '寅': [0, 3], '丑': [1, 3], '子': [2, 3], '亥': [3, 3] };
    const serif = '"Songti SC","STSong","SimSun",serif';
    const pngCenters = {};
    const pngFlights = Ziwei.flightMap(chart);
    chart.palaces.forEach(p => {
      const q = pos[p.branch]; if (!q) return;
      pngCenters[p.index] = { x: pad + q[0] * (cell + gap) + cell / 2, y: pad + q[1] * (cell + gap) + cell / 2 };
    });
    chart.palaces.forEach(p => {
      const q = pos[p.branch]; if (!q) return;
      const px = pad + q[0] * (cell + gap), py = pad + q[1] * (cell + gap);
      x.fillStyle = p.isSoulPalace ? P.panel : P.panel2;
      x.fillRect(px, py, cell, cell);
      x.strokeStyle = p.isSoulPalace ? P.border : P.border2;
      x.lineWidth = p.isSoulPalace ? 2 : 1; x.strokeRect(px + .5, py + .5, cell - 1, cell - 1);
      if (p.isBodyPalace) { x.fillStyle = P.seal; x.fillRect(px, py, 3, cell); }
      x.textBaseline = 'top';
      x.fillStyle = P.goldText; x.font = '17px ' + serif; x.fillText(p.name, px + 9, py + 8);
      x.fillStyle = P.muted; x.font = '12px ' + serif;
      x.fillText(p.stem + p.branch, px + cell - 54, py + 10);
      /* 自化：与盘面同位置、同配色 */
      const pngSelf = pngFlights[p.index] ? pngFlights[p.index].selfItems : [];
      if (pngSelf.length) {
        let sx2 = px + cell - 54;
        x.font = '10px ' + serif;
        pngSelf.forEach(s => {
          x.fillStyle = P.fl[s.label === '禄' ? 'lu' : s.label === '权' ? 'quan' : s.label === '科' ? 'ke' : 'ji'];
          x.fillText('自' + s.label, sx2, py + 24);
          sx2 += x.measureText('自' + s.label).width + 4;
        });
      }
      let yy = py + 34;
      x.font = '19px ' + serif; x.fillStyle = P.text;
      p.majorStars.forEach(s => { x.fillText(s.name + (s.mutagen ? '〔' + s.mutagen + '〕' : ''), px + 9, yy); yy += 25; });
      x.font = '13px ' + serif; x.fillStyle = P.text2;
      const minorLine = p.minorStars.map(s => s.name).join(' ');
      if (minorLine) { x.fillText(minorLine, px + 9, yy + 2); yy += 20; }
      x.font = '11px ' + serif; x.fillStyle = P.muted;
      const adj = p.adjectiveStars.map(s => s.name);
      for (let i = 0; i < adj.length; i += 7) { x.fillText(adj.slice(i, i + 7).join(' '), px + 9, yy + 2); yy += 16; }
      x.strokeStyle = P.rule; x.beginPath();
      x.moveTo(px + 8, py + cell - 26); x.lineTo(px + cell - 8, py + cell - 26); x.stroke();
      x.fillStyle = P.dim; x.font = '11px ' + serif;
      x.fillText(p.decadal ? p.decadal.range[0] + '–' + p.decadal.range[1] : '', px + 9, py + cell - 22);
      x.fillText(p.changsheng12 || '', px + cell - 46, py + cell - 22);
    });
    /* 中宫 */
    const cx0 = pad + (cell + gap), cy0 = pad + (cell + gap), cw = cell * 2 + gap, ch = cell * 2 + gap;
    x.fillStyle = P.center; x.fillRect(cx0, cy0, cw, ch);
    x.strokeStyle = `rgba(${P.gold},.5)`; x.lineWidth = 1; x.strokeRect(cx0 + .5, cy0 + .5, cw - 1, ch - 1);
    x.strokeStyle = `rgba(${P.gold},.22)`; x.beginPath(); x.arc(cx0 + cw / 2, cy0 + ch / 2 - 12, cw * .33, 0, Math.PI * 2); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const m = chart.meta;
    x.fillStyle = P.goldText; x.font = '22px ' + serif; x.fillText('紫微斗数 · 命盘', cx0 + cw / 2, cy0 + 56);
    x.fillStyle = P.text; x.font = '28px ' + serif; x.fillText(m.fiveElementsClass, cx0 + cw / 2, cy0 + 100);
    x.fillStyle = P.text2; x.font = '17px ' + serif;
    x.fillText(m.fourPillars.year + '　' + m.fourPillars.month, cx0 + cw / 2, cy0 + 146);
    x.fillText(m.fourPillars.day + '　' + m.fourPillars.hour, cx0 + cw / 2, cy0 + 176);
    x.fillStyle = P.muted; x.font = '13px ' + serif;
    x.fillText('命宫在' + m.soulPalace + '　身宫在' + m.bodyPalace, cx0 + cw / 2, cy0 + 220);
    x.fillText('命主' + m.soul + '　身主' + m.body + '　' + (m.naYin || ''), cx0 + cw / 2, cy0 + 246);
    const actPNG = activeLayer(flow);
    let pngFlow = '本命盘';
    if (flow) {
      pngFlow = '流年 ' + flow.year.ganZhi + ' · 虚岁 ' + flow.year.age;
      if (actPNG && actPNG.layer) pngFlow += '\n' + actPNG.layer.label + ' ' + actPNG.layer.ganZhi + ' · 命宫 ' + actPNG.layer.palaceName;
    }
    pngFlow.split('\n').forEach((line, i) => x.fillText(line, cx0 + cw / 2, cy0 + 272 + i * 18));
    x.fillStyle = P.seal; x.font = '14px ' + serif; x.fillText('木雁山人', cx0 + cw / 2, cy0 + ch - 34);
    x.textAlign = 'left';
    /* 飞化线：与盘面同步，裁掉中宫区域免得压住中心文字 */
    const lines = flightLines();
    if (lines.length) {
      x.save();
      x.beginPath(); x.rect(0, 0, SZ, SZ); x.rect(cx0, cy0, cw, ch); x.clip('evenodd');
      const CHpng = { '禄': P.fl.lu, '权': P.fl.quan, '科': P.fl.ke, '忌': P.fl.ji };
      lines.forEach(it => {
        const a = pngCenters[it.src], b = pngCenters[it.target];
        if (!a || !b) return;
        const g = flightGeom(a, b), col = CHpng[it.label];
        x.globalAlpha = it.opacity;
        x.strokeStyle = col; x.lineWidth = it.width;
        x.setLineDash(it.label === '忌' ? [3, 8] : it.label === '科' ? [14, 8] : []);
        x.beginPath(); x.moveTo(g.sx, g.sy); x.quadraticCurveTo(g.mx, g.my, g.ex, g.ey); x.stroke();
        x.setLineDash([]);
        const c = Math.cos(g.angle), s2 = Math.sin(g.angle), sz = Math.max(9, it.width * 9), hw = sz * 0.46;
        const bx = g.ex - c * sz, by = g.ey - s2 * sz;
        x.beginPath(); x.moveTo(g.ex, g.ey); x.lineTo(bx - s2 * hw, by + c * hw); x.lineTo(bx + s2 * hw, by - c * hw);
        x.closePath(); x.fillStyle = col; x.fill();
        if (it.isSrc || it.isDst) {
          x.globalAlpha = 1; x.fillStyle = P.bg; x.beginPath(); x.arc(g.mid.x, g.mid.y, 15, 0, Math.PI * 2); x.fill();
          x.strokeStyle = col; x.lineWidth = 1.6; x.stroke();
          x.textAlign = 'center'; x.fillStyle = col; x.font = '16px ' + serif;
          x.fillText(it.label, g.mid.x, g.mid.y + 1);
        }
        x.globalAlpha = 1; x.textAlign = 'left';
      });
      x.restore();
    }
    return cv.toDataURL('image/png');
  }

  /* ============================================================ 术语卡 / 双语 / 杂项 */
  let glossaryDone = false;
  function renderGlossaryOnce() {
    if (glossaryDone) return; glossaryDone = true;
    $('#glossary').innerHTML = StarsInfo.glossary().map(g =>
      '<dl><dt>' + esc(g.term) + '</dt><dd>' + esc(g.text) + '</dd></dl>').join('');
  }
  /* 主题选择：两种风格并存，选择记在本机，不随分享链接外传 */
  function initTheme() {
    const defs = $$('#theme-pick button');
    function apply(theme, persist) {
      const t = theme === 'light' ? 'light' : 'classic';
      document.documentElement.setAttribute('data-theme', t);
      defs.forEach(b => b.classList.toggle('on', b.getAttribute('data-theme-set') === t));
      const meta = $('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t === 'light' ? '#ffffff' : '#08121e');
      if (persist) { try { localStorage.setItem('ziwei-theme', t); } catch (e) {} }
      window.dispatchEvent(new CustomEvent('ziwei-themechange', { detail: { theme: t } }));
    }
    defs.forEach(b => b.addEventListener('click', () => apply(b.getAttribute('data-theme-set'), true)));
    window.addEventListener('ziwei-themechange', () => drawLines());
    const initial = document.documentElement.getAttribute('data-theme');
    apply(initial === 'classic' ? 'classic' : 'light', false);
  }
  function initI18n() {
    const btn = $('#lang-toggle');
    function apply(lang) {
      const en = lang === 'en';
      document.documentElement.lang = en ? 'en' : 'zh';
      $$('[data-zh]').forEach(el => { el.textContent = en ? el.getAttribute('data-en') : el.getAttribute('data-zh'); });
      btn.textContent = en ? '中文' : 'EN';
      const lp = $('#in-long');
      if (lp) lp.placeholder = en ? 'Leave blank to skip' : '留空则不修正';
      try { localStorage.setItem('ziwei-lang', lang); } catch (e) {}
      /* 由 JS 动态写入的固定文案 */
      const note = $('.shichen-note');
      if (note && $('#in-shichen').value === '') note.textContent = en ? 'auto from time' : '由时刻自动判定';
    }
    let saved = null; try { saved = localStorage.getItem('ziwei-lang'); } catch (e) {}
    const init = saved || ((navigator.language || 'zh').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en');
    apply(init);
    btn.addEventListener('click', () => apply(document.documentElement.lang === 'en' ? 'zh' : 'en'));
  }
  function initCommon() {
    const t = $('#nav-toggle');
    if (t) t.addEventListener('click', () => {
      const n = $('#main-nav'), open = n.classList.toggle('open'); t.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    const bar = $('#read-progress');
    if (bar) {
      const prog = () => { const h = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.width = (h > 0 ? Math.min(100, window.scrollY / h * 100) : 0) + '%'; };
      window.addEventListener('scroll', prog, { passive: true }); window.addEventListener('resize', prog); prog();
    }
    const top = $('#totop');
    if (top) { window.addEventListener('scroll', () => { top.style.display = window.scrollY > 560 ? 'flex' : 'none'; }, { passive: true });
      top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' })); }
    window.addEventListener('resize', () => drawLines());
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
        { threshold: .06, rootMargin: '0px 0px -30px 0px' });
      $$('.reveal').forEach(el => io.observe(el));
    } else $$('.reveal').forEach(el => el.classList.add('in'));
  }
  function fromQuery() {
    const q = new URLSearchParams(location.search);
    if (!q.has('y')) return false;
    setCal(q.get('c') === 'lunar' ? 'lunar' : 'solar');
    $('#in-year').value = q.get('y'); $('#in-month').value = q.get('m'); $('#in-day').value = q.get('d');
    $('#in-time').value = q.get('t') || '12:00';
    $('#in-leap').checked = q.get('l') === '1';
    setGender(q.get('g') === '女' ? '女' : '男');
    if (q.has('lon')) $('#in-long').value = q.get('lon');
    if (q.has('s')) $('#in-shichen').value = q.get('s');
    if (q.has('f')) { $('#flow-year').value = q.get('f'); state.flowYear = +q.get('f'); state.flowLevel = 'year'; }
    if (['chart','year','month','day','hour'].indexOf(q.get('lv')) >= 0) state.flowLevel = q.get('lv');
    if (state.flowLevel !== 'chart') {
      if (q.has('fm')) state.flowMonth = Math.max(1, Math.min(12, +q.get('fm') || 1));
      if (q.has('fd')) state.flowDay = Math.max(1, Math.min(30, +q.get('fd') || 1));
      if (q.has('fh')) state.flowHour = Math.max(0, Math.min(11, +q.get('fh') || 0));
      syncFlowUI();
    }
    updateShichen();
    return true;
  }

  /* ============================================================ 启动 */
  function boot() {
    /* JS 正常加载：取消渐显兜底；脚本加载失败时内容仍默认可见 */
    if (window.__revealFallback) clearTimeout(window.__revealFallback);
    initTheme(); initForm(); initFlow(); initFlight(); initTools(); initI18n(); initCommon();
    startAstro($('#hero-astro'), { starCount: 90 });
    renderGlossaryOnce();
    if (!fromQuery()) {
      const s = SAMPLES[0];
      $('#in-year').value = s.y; $('#in-month').value = s.m; $('#in-day').value = s.d;
      $('#in-time').value = s.time; setGender(s.g); updateShichen();
    }
    doCast(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
