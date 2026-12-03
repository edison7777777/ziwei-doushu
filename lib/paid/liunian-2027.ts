/**
 * 2027 丁未年流年 —— 纯排盘计算（不调 AI、不碰存储，前后端都能用）
 *
 * 口径：
 * - 流年命宫 = 流年地支所在宫（丁未年 → 未宫）
 * - 流年四化 = 流年天干四化（丁：太阴禄、天同权、天机科、巨门忌）
 * - 大限 = 2027 农历流年对应虚岁所在大限，大限四化取大限宫干（与命盘页一致，见 yunxian-context / sihua）
 * - 流月命宫 = 斗君法：从流年命宫逆数到生月、再顺数到生时得正月（斗君），之后逐月顺行一宫
 *   （与 iztro horoscope().monthly 逐月对齐，回归测试 liunian-2027.test.ts 有对照）
 * - 流月天干 = 五虎遁（丁年正月壬寅）
 *
 * 每月「吉 / 平 / 凶」是规则打分，不是 AI 判断：同一张盘永远得到同一组标记，
 * 免费预览展示的标记和付费正文里引用的标记出自同一处。
 */
import { Lunar } from 'lunar-javascript';
import type { Palace, SiHua, ZiweiChart } from '../ziwei/types';
import { BRANCHES, STEMS } from '../ziwei/constants';
import {
  getDaXianSiHua,
  getLiuNianSiHua,
  getLiuYueSiHua,
  getSiHuaByStem,
  getYearBranchIndex,
  getYearStemIndex,
} from '../ziwei/sihua';
import { getDaXianIndexForYear } from '../ziwei/yunxian-context';

export const TARGET_YEAR = 2027;
export const TARGET_YEAR_GANZHI = `${STEMS[getYearStemIndex(TARGET_YEAR)]}${BRANCHES[getYearBranchIndex(TARGET_YEAR)]}`;

/** 宫位职能，按「命宫地支 − 宫位地支」的步数索引（命宫逆行排十二宫） */
export const PALACE_ROLES = ['命宫', '兄弟宫', '夫妻宫', '子女宫', '财帛宫', '疾厄宫', '迁移宫', '交友宫', '官禄宫', '田宅宫', '福德宫', '父母宫'] as const;
export type PalaceRole = typeof PALACE_ROLES[number];

const SIHUA_ORDER: SiHua[] = ['禄', '权', '科', '忌'];
const SHA_STARS = ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'];
const AID_STARS = ['左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存'];
export const LUNAR_MONTH_NAMES = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** iztro 宫名（「兄弟」「仆役」）统一成带「宫」的显示名 */
export function displayPalaceName(name: string): string {
  const n = name === '仆役' ? '交友' : name;
  return n.endsWith('宫') ? n : `${n}宫`;
}

export function palaceAt(chart: ZiweiChart, branch: number): Palace | undefined {
  return chart.palaces.find(p => p.branch === mod12(branch));
}

/** 以 anchorBranch 为命宫时，branch 宫的职能名 */
export function roleOf(anchorBranch: number, branch: number): PalaceRole {
  return PALACE_ROLES[mod12(anchorBranch - branch)];
}

/** 以 anchorBranch 为命宫时，某职能所在地支 */
export function branchOfRole(anchorBranch: number, role: PalaceRole): number {
  return mod12(anchorBranch - PALACE_ROLES.indexOf(role));
}

/** 三方四正：本宫、对宫、两个三合宫 */
export function sanFangSiZheng(branch: number): { self: number; opposite: number; trines: [number, number] } {
  return { self: mod12(branch), opposite: mod12(branch + 6), trines: [mod12(branch + 4), mod12(branch + 8)] };
}

export function findStarBranch(chart: ZiweiChart, starName: string): number | null {
  if (!starName) return null;
  const p = chart.palaces.find(pp => pp.stars.some(s => s.name === starName));
  return p ? p.branch : null;
}

export function majorStarsText(p: Palace | undefined): string {
  if (!p) return '';
  const majors = p.stars.filter(s => s.type === 'major').map(s => `${s.name}${s.brightnessRaw ? `（${s.brightnessRaw}）` : ''}${s.siHua ? `化${s.siHua}` : ''}`);
  if (majors.length) return majors.join('、');
  return p.borrowedStars?.length ? `空宫，借对宫${p.borrowedStars.join('、')}` : '空宫';
}

export interface SiHuaPlacement {
  hua: SiHua;
  star: string;
  /** 星所在地支；星不在盘上（少数四化星如文昌文曲一定在盘上，此处防御）时为 null */
  branch: number | null;
  /** 本命宫名 */
  natalPalace: string | null;
  /** 以流年命宫为准的职能宫 */
  yearRole: PalaceRole | null;
}

function placements(chart: ZiweiChart, transforms: Record<SiHua, string>, yearMingBranch: number): SiHuaPlacement[] {
  return SIHUA_ORDER.map(hua => {
    const star = transforms[hua];
    const branch = findStarBranch(chart, star);
    const p = branch === null ? undefined : palaceAt(chart, branch);
    return {
      hua,
      star,
      branch,
      natalPalace: p ? displayPalaceName(p.name) : null,
      yearRole: branch === null ? null : roleOf(yearMingBranch, branch),
    };
  });
}

export type MonthLevel = '吉' | '平' | '凶';

export interface MonthBasisItem { text: string; delta: number }

export interface LiuyueMonth {
  month: number;          // 农历 1-12
  name: string;           // 正月…腊月
  solarStart: string;     // YYYY-MM-DD
  solarEnd: string;       // YYYY-MM-DD
  stemName: string;       // 流月天干
  ganzhi: string;         // 流月干支（宫位地支 = 月建无关，这里给天干 + 流月命宫地支）
  mingBranch: number;     // 流月命宫地支
  mingBranchName: string;
  natalPalace: string;    // 流月命宫落在本命哪一宫
  stars: string;          // 流月命宫主星
  transforms: Record<SiHua, string>;
  score: number;
  level: MonthLevel;
  basis: MonthBasisItem[];
}

export interface DaXianFacts {
  index: number;
  ageRange: [number, number] | null;
  palace: string | null;
  branchName: string | null;
  stemName: string | null;
  stars: string;
  placements: SiHuaPlacement[];
}

export interface LiunianFacts {
  year: number;
  ganzhi: string;
  nominalAge: number;
  yearMingBranch: number;
  yearMingNatalPalace: string;
  yearMingStars: string;
  yearSiHua: SiHuaPlacement[];
  daxian: DaXianFacts;
  aspects: Record<'career' | 'wealth' | 'love' | 'health', { role: PalaceRole; branchName: string; natalPalace: string; stars: string; hua: string[] }>;
  months: LiuyueMonth[];
  /** 规则选出的关键月份：最好两个 + 最需留意两个（按分数，去重） */
  keyMonths: { month: number; kind: 'good' | 'caution' }[];
}

function ymd(s: { getYear(): number; getMonth(): number; getDay(): number }): string {
  return `${s.getYear()}-${String(s.getMonth()).padStart(2, '0')}-${String(s.getDay()).padStart(2, '0')}`;
}

/** 2027 各农历月的公历起止（含闰月时并入所闰之月） */
export function lunarMonthRanges(year: number = TARGET_YEAR): { start: string; end: string }[] {
  const starts = Array.from({ length: 12 }, (_, i) => Lunar.fromYmd(year, i + 1, 1).getSolar());
  const nextYearStart = Lunar.fromYmd(year + 1, 1, 1).getSolar();
  return starts.map((s, i) => {
    // 到下个月初一的前一天；本月后面若有闰月，下个月初一在闰月之后，闰月自然并入本月
    const nextStart = i === 11 ? nextYearStart : Lunar.fromYmd(year, i + 2, 1).getSolar();
    return { start: ymd(s), end: ymd(nextStart.next(-1)) };
  });
}

/** 斗君（流年正月所在地支） */
export function douJunBranch(yearBranch: number, birthLunarMonth: number, birthHourBranch: number): number {
  return mod12(yearBranch - (Math.abs(birthLunarMonth) - 1) + birthHourBranch);
}

export function levelFromScore(score: number): MonthLevel {
  if (score >= 2) return '吉';
  if (score <= -2) return '凶';
  return '平';
}

/** 单月打分：流月四化落点 + 流年忌冲 + 流月命宫煞 / 辅 */
export function scoreMonth(
  chart: ZiweiChart,
  mingBranch: number,
  monthTransforms: Record<SiHua, string>,
  yearJiStar: string,
): { score: number; basis: MonthBasisItem[] } {
  const basis: MonthBasisItem[] = [];
  const sf = sanFangSiZheng(mingBranch);
  const where = (star: string): 'self' | 'opposite' | 'trine' | null => {
    const b = findStarBranch(chart, star);
    if (b === null) return null;
    if (b === sf.self) return 'self';
    if (b === sf.opposite) return 'opposite';
    if (sf.trines.includes(b)) return 'trine';
    return null;
  };
  const posLabel = { self: '流月命宫', opposite: '流月迁移（对宫）', trine: '流月三合宫' } as const;

  const lu = where(monthTransforms['禄']);
  if (lu) basis.push({ text: `流月化禄${monthTransforms['禄']}入${posLabel[lu]}`, delta: lu === 'self' ? 2 : 1 });
  for (const hua of ['权', '科'] as const) {
    const w = where(monthTransforms[hua]);
    if (w) basis.push({ text: `流月化${hua}${monthTransforms[hua]}入${posLabel[w]}`, delta: 1 });
  }
  const ji = where(monthTransforms['忌']);
  if (ji) basis.push({ text: `流月化忌${monthTransforms['忌']}入${posLabel[ji]}`, delta: ji === 'self' ? -3 : ji === 'opposite' ? -2 : -1 });
  if (findStarBranch(chart, yearJiStar) === mingBranch) {
    basis.push({ text: `流年化忌${yearJiStar}坐流月命宫`, delta: -1 });
  }

  const p = palaceAt(chart, mingBranch);
  const names = new Set(p?.stars.map(s => s.name) ?? []);
  const sha = SHA_STARS.filter(n => names.has(n));
  if (sha.length) basis.push({ text: `流月命宫见${sha.join('、')}`, delta: -Math.min(2, sha.length) });
  const aid = AID_STARS.filter(n => names.has(n));
  if (aid.length) basis.push({ text: `流月命宫见${aid.join('、')}`, delta: Math.min(1, aid.length * 0.5) });

  const score = basis.reduce((s, b) => s + b.delta, 0);
  return { score, basis };
}

export function buildLiunianFacts(chart: ZiweiChart, year: number = TARGET_YEAR): LiunianFacts {
  const yearStem = getYearStemIndex(year);
  const yearBranch = getYearBranchIndex(year);
  const yearSiHua = getLiuNianSiHua(year);
  const yearMing = palaceAt(chart, yearBranch);
  const yearSiHuaPlacements = placements(chart, yearSiHua.transforms, yearBranch);

  // 大限
  const dxIndex = getDaXianIndexForYear(chart, year);
  const dx = dxIndex >= 0 ? chart.daXians[dxIndex] : undefined;
  const dxPalace = dx ? palaceAt(chart, dx.palaceBranch) : undefined;
  const dxSiHua = dxIndex >= 0 ? getDaXianSiHua(chart, dxIndex, year) : null;
  const daxian: DaXianFacts = {
    index: dxIndex,
    ageRange: dx ? [dx.startAge, dx.endAge] : null,
    palace: dxPalace ? displayPalaceName(dxPalace.name) : null,
    branchName: dx ? BRANCHES[dx.palaceBranch] : null,
    stemName: dxSiHua?.stemName ?? null,
    stars: majorStarsText(dxPalace),
    placements: dxSiHua ? placements(chart, dxSiHua.transforms, yearBranch) : [],
  };

  const aspectRole = { career: '官禄宫', wealth: '财帛宫', love: '夫妻宫', health: '疾厄宫' } as const;
  const aspects = Object.fromEntries(
    (Object.keys(aspectRole) as (keyof typeof aspectRole)[]).map(k => {
      const b = branchOfRole(yearBranch, aspectRole[k]);
      const p = palaceAt(chart, b);
      return [k, {
        role: aspectRole[k],
        branchName: BRANCHES[b],
        natalPalace: p ? displayPalaceName(p.name) : '',
        stars: majorStarsText(p),
        hua: yearSiHuaPlacements.filter(x => x.branch === b).map(x => `流年${x.star}化${x.hua}`),
      }];
    }),
  ) as LiunianFacts['aspects'];

  // 流月
  const dj = douJunBranch(yearBranch, chart.lunarInfo.lunarMonth, chart.birthInfo.hour);
  const ranges = lunarMonthRanges(year);
  const months: LiuyueMonth[] = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const mingBranch = mod12(dj + i);
    const ly = getLiuYueSiHua(yearStem, month);
    const p = palaceAt(chart, mingBranch);
    const { score, basis } = scoreMonth(chart, mingBranch, ly.transforms, yearSiHua.transforms['忌']);
    return {
      month,
      name: LUNAR_MONTH_NAMES[i],
      solarStart: ranges[i].start,
      solarEnd: ranges[i].end,
      stemName: ly.stemName,
      ganzhi: `${ly.stemName}${BRANCHES[mod12(i + 2)]}`, // 月建：正月建寅
      mingBranch,
      mingBranchName: BRANCHES[mingBranch],
      natalPalace: p ? displayPalaceName(p.name) : '',
      stars: majorStarsText(p),
      transforms: ly.transforms,
      score,
      level: levelFromScore(score),
      basis,
    };
  });

  const byScore = [...months].sort((a, b) => b.score - a.score || a.month - b.month);
  const good = byScore.filter(m => m.score > 0).slice(0, 2).map(m => ({ month: m.month, kind: 'good' as const }));
  const caution = [...byScore].reverse().filter(m => m.score < 0).slice(0, 2).map(m => ({ month: m.month, kind: 'caution' as const }));
  const keyMonths = [...good, ...caution].sort((a, b) => a.month - b.month);

  return {
    year,
    ganzhi: `${STEMS[yearStem]}${BRANCHES[yearBranch]}`,
    nominalAge: year - chart.lunarInfo.lunarYear + 1,
    yearMingBranch: yearBranch,
    yearMingNatalPalace: yearMing ? displayPalaceName(yearMing.name) : '',
    yearMingStars: majorStarsText(yearMing),
    yearSiHua: yearSiHuaPlacements,
    daxian,
    aspects,
    months,
    keyMonths,
  };
}

/** 丁年四化（文案用） */
export const YEAR_SIHUA_TEXT = (() => {
  const t = getSiHuaByStem(getYearStemIndex(TARGET_YEAR));
  return `${t['禄']}化禄、${t['权']}化权、${t['科']}化科、${t['忌']}化忌`;
})();
