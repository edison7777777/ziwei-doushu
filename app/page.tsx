import Link from 'next/link';
import Masthead from '@/components/f3/Masthead';
import Colophon from '@/components/f3/Colophon';
import { Fn } from '@/components/f3/Fn';
import AnnouncementModal from '@/components/AnnouncementModal';
import HeroCase, { type CaseTile } from '@/components/home/HeroCase';
import LastChartHint from '@/components/home/LastChartHint';
import { EMPTY_FORM, chartFromForm, chartFromQuery, type ChartFromQuery } from '@/lib/ziwei/chart-from-query';
import { detectPatterns, type Pattern } from '@/lib/ziwei/patterns';
import { BRANCHES, STEMS } from '@/lib/ziwei/constants';
import {
  BOARD_ORDER, BRANCH_GRID_POS, SIHUA_LIST, genderZao, lunarText, palaceByBranch, palaceTitle,
  sanFang, shichenText, sihuaStarsByStem, splitStars, yearBranch, yearStem,
} from '@/lib/ziwei/display';
import type { ZiweiChart } from '@/lib/ziwei/types';

type SearchParams = Record<string, string | string[] | undefined>;

/** 安星顺序：紫微星系六星 → 天府星系八星（与 algorithm.ts 一致） */
const STAR_ORDER = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
const LEVEL_RANK: Record<Pattern['level'], number> = { excellent: 0, good: 1, neutral: 2, caution: 3 };

/** 此刻（北京时间）的生辰表单 */
function nowForm() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
    }).formatToParts(new Date()).map(p => [p.type, p.value]),
  );
  return {
    ...EMPTY_FORM,
    year: String(Number(parts.year)), month: String(Number(parts.month)), day: String(Number(parts.day)),
    clockHour: String(Number(parts.hour)), clockMinute: String(Number(parts.minute)),
  };
}

function tilesOf(chart: ZiweiChart): CaseTile[] {
  return STAR_ORDER.flatMap(name => {
    const p = chart.palaces.find(x => x.stars.some(s => s.name === name));
    const s = p?.stars.find(x => x.name === name);
    return p && s ? [{ name, siHua: s.siHua, where: `${palaceTitle(p.name)} · ${BRANCHES[p.branch]}` }] : [];
  });
}

/**
 * 品牌主页（F3 · 杂志 · 活字排版）
 * 首屏是一张实算命盘：默认按此刻北京时间起盘；带起盘参数（与 /chart 同格式）时按给定生辰起盘。
 * 后面五段跨页（十二宫、十四主星、四化、格局、大限）全部读这张盘的真实结果。
 */
export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const personal = chartFromQuery(params);
  const r: ChartFromQuery = personal ?? chartFromForm(nowForm())!;
  const { chart, form } = r;
  const ming = palaceByBranch(chart, chart.mingGongBranch)!;
  const mingStars = splitStars(ming).major;
  const sf = sanFang(chart.mingGongBranch);
  const patterns = detectPatterns(chart).slice().sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level]);
  const topPattern = patterns.find(p => p.palaces.some(n => palaceTitle(n) === '命宫')) ?? patterns[0];
  const yearHua = sihuaStarsByStem(chart.lunarInfo.yearStem);
  const dx = chart.daXians[chart.currentDaXianIndex];
  const dxPalace = dx ? palaceByBranch(chart, dx.palaceBranch) : undefined;
  const dxHua = dxPalace ? sihuaStarsByStem(dxPalace.stem) : undefined;
  const thisYear = new Date().getFullYear();
  const lnBranch = yearBranch(thisYear);
  const lnPalace = palaceByBranch(chart, lnBranch);
  const place = form.city || form.province;
  const lastAge = chart.daXians[chart.daXians.length - 1]?.endAge;
  const chartHref = personal ? `/chart?${r.query}` : '/chart';

  return (
    <div className="f3">
      <AnnouncementModal />
      <Masthead active="home" />
      <main>
        {/* 首屏：生辰 + 活字落盘 */}
        <section className="wrap hero">
          <div className="hero-top">
            <span>{genderZao(form.gender)} · {personal ? (place || '未填出生地') : '此刻 · 北京时间'}</span>
            <span>{personal ? '你的专刊' : <>第 <span className="num">{form.month}.{form.day}</span> 期</>}</span>
          </div>
          <h1 className="hero-date">
            <span className="d">{form.year}.{form.month}.{form.day}</span>
            <span className="shi">{form.unknownTime ? '时辰不详' : shichenText(chart.birthInfo.hour)}</span>
          </h1>
          <div className="hero-sub">{personal ? '正在为你排版命盘' : '正在为此刻排版命盘'}</div>
          <p className="hero-meta">
            {r.trueSolarNote || `北京时间 ${form.clockHour.padStart(2, '0')}:${form.clockMinute.padStart(2, '0')}`}
            <span className="arrow">→</span>
            {shichenText(chart.birthInfo.hour)} · {lunarText(chart)} · {chart.wuxingJuName}
          </p>
          <LastChartHint personal={!!personal} />
          <HeroCase tiles={tilesOf(chart)} />
          <Link className="btn-ink" href={chartHref}>{personal ? '看完整命盘' : '立即排盘'}</Link>
        </section>

        {/* 02 · 十二宫 */}
        <section className="spread"><div className="wrap spread-in">
          <div className="big num" aria-hidden="true">12</div>
          <div className="txt">
            <h2>十二宫，<br />一宫一页</h2>
            <p>从命宫起逆布十二宫，每一宫都排出天干地支、主星辅星与亮度、所属大限。点任意一宫，它的<b>三方四正</b>（对宫与两个三合宫）同时标出，右页给出这一宫的明细。本盘命宫在<b>{BRANCHES[chart.mingGongBranch]}</b>，下图群青为命宫、框线为其三方四正。</p>
            <div className="mini-board" aria-hidden="true">
              {BOARD_ORDER.map(b => {
                const p = palaceByBranch(chart, b)!;
                const [row, col] = BRANCH_GRID_POS[b];
                const cls = b === chart.mingGongBranch ? 's' : sf.includes(b) ? 'f' : undefined;
                return (
                  <div key={b} className={cls} style={{ gridRow: row, gridColumn: col }}>
                    <b>{splitStars(p).major.map(s => s.name).join('') || '空'}</b>{palaceTitle(p.name).replace('宫', '')}
                  </div>
                );
              })}
              <div className="c">三方四正</div>
            </div>
          </div>
          <div className="folio num">02<small>十二宫</small></div>
        </div></section>

        {/* 08 · 十四主星 */}
        <section className="spread"><div className="wrap spread-in">
          <div className="big num" aria-hidden="true">14</div>
          <div className="txt">
            <h2>十四主星<br />一颗不少</h2>
            <p>按五行局与农历生日安紫微，再依次排出紫微、天府两系十四颗主星。亮度按<b>庙 · 旺 · 得 · 利 · 平 · 不 · 陷</b> 7 档标注，不同流派的亮度判法做成开关，不写死一派。本盘{chart.wuxingJuName}，命宫{mingStars.length ? <b>{mingStars.map(s => `${s.name}（${s.brightnessRaw ?? '—'}）`).join('、')}</b> : <>无主星{ming.borrowedStars?.length ? `，借对宫${ming.borrowedStars.join('、')}` : ''}</>}。</p>
          </div>
          <div className="folio num">08<small>主星与亮度</small></div>
        </div></section>

        {/* 16 · 四化 */}
        <section className="spread"><div className="wrap spread-in wide">
          <div className="big han sihua-big" aria-hidden="true">
            {SIHUA_LIST.map(h => <span key={h}>{h}<Fn h={h} /></span>)}
          </div>
          <div className="txt">
            <h2>四化飞星</h2>
            <p>生年四化、大限四化、流年四化可逐层叠加。本盘生年{STEMS[chart.lunarInfo.yearStem]}干：<b>{SIHUA_LIST.map(h => <span key={h}>{yearHua[h]}<Fn h={h} /> </span>)}</b>；命盘里四化一律写成脚注上标，注释在页脚。</p>
          </div>
          <div className="folio num">16<small>四化</small></div>
        </div></section>

        {/* 24 · 格局 */}
        <section className="spread blue"><div className="wrap spread-in">
          <div className="big han">{topPattern ? topPattern.name : `${mingStars.map(s => s.name).join('') || '空宫'}坐命`}</div>
          <div className="txt">
            <h2>格局，自动判出</h2>
            {topPattern ? (
              <>
                <p>格局规则逐条比对命盘。本盘判出「{topPattern.name}」，涉及{topPattern.palaces.map(palaceTitle).join('、')}：{topPattern.description}</p>
                {topPattern.source && <p className="src">出处：{topPattern.source}</p>}
                {patterns.length > 1 && <p>同一张盘还判出：</p>}
                <div className="chips">
                  {patterns.map(p => <span key={p.name} className={p === topPattern ? 'on' : undefined}>{p.name}</span>)}
                </div>
              </>
            ) : (
              <p>格局规则逐条比对命盘，本盘未判出常见格局；命宫星曜与三方四正见命盘页。</p>
            )}
          </div>
          <div className="folio num">24<small>格局</small></div>
        </div></section>

        {/* 32 · 大限 */}
        <section className="spread"><div className="wrap spread-in wide">
          <div className="big num num-wide">
            {dx ? <>{dx.startAge}<span className="dash">—</span>{dx.endAge}</> : <>童限</>}
          </div>
          <div className="txt">
            <h2>大限 · 流年</h2>
            <p>
              十年一大限，从 {chart.daXians[0]?.startAge} 岁起排到 {lastAge} 岁。
              {dx && dxPalace && dxHua
                ? <>当前走<b>{palaceTitle(dx.palaceName)}{ganZhiOf(dxPalace.stem, dxPalace.branch)}大限</b>，{dxHua.禄}化禄、{dxHua.忌}化忌；</>
                : '尚未入第一大限；'}
              今年 {thisYear} {STEMS[yearStem(thisYear)]}{BRANCHES[lnBranch]}流年，流年命宫在{BRANCHES[lnBranch]}{lnPalace ? `（本命${palaceTitle(lnPalace.name)}）` : ''}。
            </p>
            <div className="ruler">
              <div className="ruler-line" />
              <div className="ruler-ticks">
                {chart.daXians.map((d, i) => (
                  <div key={d.startAge} className={i === chart.currentDaXianIndex ? 't cur' : 't'}><span>{d.startAge}</span></div>
                ))}
              </div>
              <div className="ruler-cap">
                <span>{chart.daXians[0]?.startAge} 岁起运 · {chart.wuxingJuName}</span>
                {dx && <b>当前 {dx.startAge}—{dx.endAge} {palaceTitle(dx.palaceName)}</b>}
              </div>
            </div>
          </div>
          <div className="folio num">32<small>大限</small></div>
        </div></section>

        {/* 结尾 */}
        <section className="coda"><div className="wrap coda-in">
          <div>
            <h2><Link href="/chart">你的命盘 · 立即排盘</Link></h2>
            <p>
              输入公历生日、出生时间与城市，按真太阳时校正后排盘。本页{personal ? '按你给的生辰' : '按此刻北京时间'}起盘：{form.year}-{form.month}-{form.day} {form.unknownTime ? '时辰不详' : `${form.clockHour.padStart(2, '0')}:${form.clockMinute.padStart(2, '0')}`}{place ? ` ${place}` : ''} {genderZao(form.gender)}，由本仓库 <span className="num">lib/ziwei/algorithm.ts</span> 实算。
            </p>
            <div className="more">
              <Link href="/liunian/2027">2027 流年报告</Link>
              <Link href="/mingshu">个人命书</Link>
              <Link href="/heming">合盘</Link>
              <Link href="/knowledge">命理百科</Link>
              <Link href="/library">古籍库</Link>
            </div>
          </div>
          <div className="folio-big">40</div>
        </div></section>
      </main>
      <Colophon />
    </div>
  );
}

function ganZhiOf(stem: number, branch: number): string {
  return `${STEMS[stem]}${BRANCHES[branch]}`;
}
