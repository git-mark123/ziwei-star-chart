# 木雁山人 · 紫微斗数排盘

> **双主题（日照雷门 / 星轨云海）· 开源 · 零依赖 · 纯前端**
> 一件传统术数文化的**排盘与教学工具**：按口诀把星曜排进宫位，解释这些术语从哪里来。
> 不提供吉凶断言、命运预测、性格定论，也不提供任何操作建议或效果承诺。

**仓库**：https://github.com/git-mark123/ziwei-star-chart · **在线体验**：https://git-mark123.github.io/ziwei-star-chart/

[English below](#english) · [算法依据](docs/ALGORITHM.md) · [运行测试](#校验) · [MIT License](LICENSE)

---

## 它是什么

紫微斗数把星曜排进十二个宫位。这张盘本身是一套**坐标**，不是一句判词。

本项目把「排盘」这件事做完整、做可核查：

- **14 颗主星**（紫微、天府两系）＋ **14 颗辅佐煞曜** ＋ **38 颗杂曜**
- **十干四化**（生年 / 大限 / 流年 / 流月 / 流日 / 流时六组）、**十二宫**、**命宫身宫**、**五行局**、**纳音**、**命主身主**
- **大限**（十年一宫）、**小限**（一年一宫）、**流年**；**流月**（斗君法）、**流日**、**流时**，各层独立命宫与四化
- **长生 / 博士 / 将前 / 岁前**四组十二神
- **三方四正**连线、**宫干飞化**（禄权科忌四色飞线＋落宫箭头）、**自化**标记、星曜术语释义、四柱、夏历与公历互转

界面提供两种风格，顶栏一键切换，选择记在本机：

- **日照雷门**（默认）：官网 [木雁山人 · 紫微斗数与风水笔记](https://muyanshanren.pages.dev/) 更新后的白底金线视觉，纯白底、金色点缀、朱砂印章；星盘与星轨不绘阴影、柔光。
- **星轨云海**：深墨蓝夜空、暖金星轨、朱砂印章、宋体标题，原样保留。

两者共用同一套排盘逻辑，星轨动画、三方四正连线与 PNG 导出都会跟随主题换色。零外部字体、零框架、纯 CSS。

## 快速开始

三种方式，任选其一，**不需要安装任何东西**：

```bash
# ① 直接双击 index.html（file:// 亦可运行）

# ② 起一个本地静态服务
python -m http.server 8000
# 打开 http://localhost:8000

# ③ 托管到 GitHub Pages / Cloudflare Pages / 任意静态站点
```

数据覆盖 **1900–2100 年**。所有计算在浏览器内完成：**不联网、不上传、不存储**。

## 界面功能

| 功能 | 说明 |
| --- | --- |
| 公历 / 夏历输入 | 夏历支持闰月勾选；时刻自动判定十二时辰，可手动覆盖 |
| 平太阳时修正 | 可选填出生地经度，按 120°E 标准经线每度 4 分钟折算（不含均时差） |
| 经典方图 | 4×4 十二宫 + 中央中宫星轨；命宫 / 身宫 / 流年宫 / 大限宫分别标记 |
| 四化徽标 | 禄绿 / 权朱 / 科蓝 / 忌墨，与飞化线同一套色；实线＝生年、虚线＝流年、点线＝大限，流月 / 流日 / 流时另加描边区分 |
| 飞化图层 | 工具栏「飞化」：关 / 全 / 禄 / 权 / 科 / 忌。关＝选中宫时显示它飞出的四条与飞入的线；单选某化＝全盘只看该化的十二条飞线，用来读忌网、禄网 |
| 自化标记 | 本宫宫干化出的星若落回本宫，在宫干旁标「自禄 / 自权 / 自科 / 自忌」，不需开图层也常显 |
| 宫位详情 | 点击宫位看干支、星群、大限小限、四组十二神与三方四正连线；含**宫干飞化**（本宫天干起禄权科忌，标出四化星飞入之宫，落回本宫记自化），点飞化行可跳到目标宫 |
| 星曜释义 | 点击星名看传统象意与安星口诀，只讲坐标与术语，不下断语 |
| 五层运限 | 本命 / 流年 / 流月 / 流日 / 流时一键切换；流年含虚岁与大限四化，流月用斗君法起正月，各层独立标出命宫与四化 |
| 导出 | 完整命盘 JSON、Canvas 绘制的 PNG 图片、打印 / 存 PDF、分享链接 |
| 无障碍 | 键盘可达、跳转链接、reduced-motion 降级、语义化标签、打印样式 |

分享链接形如 `?c=solar&y=2000&m=8&d=16&t=04:00&g=男`，打开即自动排盘。

## 项目结构

```
ziwei-star-chart/
├── index.html                 单页入口（零构建）
├── assets/
│   ├── style.css              双主题色板（日照雷门 / 星轨云海）+ 命盘方图样式
│   ├── app.js                 渲染、交互、星轨动画、导出
│   └── favicon.svg
├── js/
│   ├── lunar.js               夏历 / 干支 / 纳音 / 四柱（UMD，可单独 require）
│   ├── ziwei.js               排盘引擎：安星、十二宫、四化、大限流年、流月流日流时（UMD）
│   └── stars-info.js          星曜与术语释义（科普口径）
├── tests/
│   ├── fixtures.json          5 组基准盘快照（由 iztro 生成）
│   └── test.js                零依赖校验脚本
├── docs/ALGORITHM.md          完整安星口诀、公式与校验方法
├── CONTRIBUTING.md
├── LICENSE                    MIT · Copyright (c) 2026 木雁山人
└── README.md
```

`js/lunar.js` 与 `js/ziwei.js` 都是纯函数、无 DOM 依赖的 UMD 模块，可以直接在 Node.js 里 `require` 复用：

```js
const Ziwei = require('./js/ziwei.js');
const chart = Ziwei.compute({
  calendar: 'solar', year: 2000, month: 8, day: 16,
  hour: 4, minute: 0, gender: '男'
});
console.log(chart.meta.fiveElementsClass);  // 木三局
console.log(chart.meta.soulPalace);         // 午

// 流年 / 流月 / 流日 / 流时（斗君法）
console.log(Ziwei.flow(chart, 2026).ganZhi);   // 丙午
const detail = Ziwei.flowDetail(chart, {
  year: 2026, month: 10, day: 20, shichen: 5
});
console.log(detail.doujun);                   // 该年正月落宫
console.log(detail.monthly.ganZhi, detail.monthly.palaceName); // 流月干支与命宫
console.log(detail.hourly.ganZhi, detail.hourly.palaceName);   // 流时干支与命宫
```

## 校验

```bash
node tests/test.js
```

基准夹具由开源排盘库 [iztro](https://github.com/SylarLong/iztro) 生成，覆盖 5 组不同五行局、男女顺逆、四化组合的命盘。测试逐宫比对：

- 命宫 / 身宫 / 五行局 / 命主身主 / 生肖 / 四柱
- 十二宫天干与宫名
- 14 主星、14 辅佐煞曜（含生年四化标记）
- 38 杂曜
- 大限区间、小限岁数
- 长生 / 博士 / 将前 / 岁前四组十二神
- 夏历⇄公历转换与闰月锚点

**结果：3,600 项严格断言全部通过，11 组基准盘（覆盖生年支四组三合）十二宫星曜逐宫 100% 一致；天马另设显式断言，只落四马地；宫干飞化逐宫校验四化星落宫与自化标记；流月命宫对照星格全年斗君表 12/12 一致。**

> 本项目不依赖 iztro：它只用于离线生成基准快照，运行时零依赖。

## 口径与边界

| 项 | 采用口径 |
| --- | --- |
| 岁首 | 夏历正月初一（不取立春分界） |
| 闰月 | 按当月月数入算，不做上下月拆分 |
| 晚子时 | 23:00 后归当日子时，日期不进位 |
| 四化 | 「甲廉破武阳…癸破巨阴贪」通行十干四化 |
| 流派 | 全书 / 中州派通行安星诀 |
| 月柱 | 按夏历月建（五虎遁），与八字节气月柱口径不同，仅作资料展示 |

详细口诀、公式推导与星曜覆盖清单见 **[docs/ALGORITHM.md](docs/ALGORITHM.md)**。

## 合规声明

- 本项目定位为**传统术数文化的研究与教学工具**，只做排盘演算与术语释义。
- **不输出吉凶断言、命运预测、性格定论**，不预测祸福，不承诺任何效果，不提供任何操作建议。
- 不涉现代政治议题，不宣扬宿命论证。
- 页面内不收集、不上传、不存储任何出生资料；全部计算在本机浏览器完成。
- 盘面与释义仅供文化研究与个人兴趣参考，**不构成任何人生决策依据**。

## 风格出处

两套主题都来自 [木雁山人 · 紫微斗数与风水笔记](https://muyanshanren.pages.dev/)：

- **星轨云海**（旧版保留）：`深墨蓝夜空 #08121e` / `暖金星轨 #c9a96b` / `雾白 #eaf1f5` / `朱砂印章 #a8402f`。
- **日照雷门**（官网更新后的白底金线）：`纯白 #ffffff` / `金色 #b89450` / `墨字 #2a2a26` / `朱砂印章 #b04a32`。

宋体标题、零外部字体、零框架、纯 CSS，星轨由 Canvas 绘制；全部颜色经 CSS 变量切换。

## 许可与署名

**MIT License** · Copyright (c) 2026 **木雁山人**

欢迎提 Issue 与 PR：补充星曜、增加基准盘、修正口诀或改进界面。贡献前请读 [CONTRIBUTING.md](CONTRIBUTING.md)——特别是「附口诀出处」与「跑通校验」两条。

---

<a id="english"></a>

## English

**Zi Wei Dou Shu Chart · two selectable themes (Sunlit Thunder Gate / Star-trail & Sea-of-Clouds)** — an open-source, zero-dependency, client-side charting tool for traditional Chinese astrology as cultural heritage.

It computes star placement by the classical rules and explains the terminology. **It offers no fortune predictions, no character verdicts and no remedies.** A chart is a coordinate system, not a verdict.

- 14 major stars, 14 auxiliary stars, 38 minor stars, ten-stem four transformations, twelve palaces, decade / annual cycles, four sets of twelve gods
- Solar or Chinese-lunar input, leap months, true-solar-time longitude correction
- Classic 4×4 square chart with an animated star-trail center, trine lines, star glossary, JSON / PNG / print / share export
- Verified against eleven reference charts from [iztro](https://github.com/SylarLong/iztro), covering all four year-branch triads: **3,600 assertions, zero differences**; Tianma is separately asserted to fall only in the four horse palaces (Yin/Shen/Si/Hai); palace-stem fly-transformations are checked per palace (target palace and self-transformation); monthly palaces match the classical Doujun table 12/12

Open `index.html` directly, or run `python -m http.server`. No build step. Lunar data covers 1900–2100. Everything runs locally — nothing is uploaded or stored.

"Sunlit Thunder Gate" is the default, using the site's new white-and-gold palette with a shadow-free chart; the original deep ink-blue "Star-trail & Sea-of-Clouds" theme stays available from the top bar. The choice is saved locally. Both follow the [木雁山人 site](https://muyanshanren.pages.dev/) (vermilion seal, Song serif, animated star trails). MIT licensed, credited to **木雁山人**. See [docs/ALGORITHM.md](docs/ALGORITHM.md) for the full placement rules.
