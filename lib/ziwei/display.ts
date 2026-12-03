/**
 * 命盘展示层工具（F3 活字排版 UI 共用）
 *
 * 只做「怎么排版」的纯函数：方盘坐标、三方四正、宫名简称、运限宫位、农历中文写法等。
 * 不改动任何排盘结果；所有数据都来自 generateChart() 的输出。
 */
import type { Palace, SiHua, Star, ZiweiChart } from './types';
import { BRANCHES, PALACE_NAMES_ORDER, SI_HUA_TABLE, STEMS } from './constants';

/** 地支 → [行, 列]（传统方盘：巳午未申在上，寅卯辰在左，亥子丑在下） */
export const BRANCH_GRID_POS: Record<number, [number, number]> = {
  5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
  4: [2, 1], 9: [2, 4],
  3: [3, 1], 10: [3, 4],
  2: [4, 1], 1: [4, 2], 0: [4, 3], 11: [4, 4],
};

/** 方盘渲染顺序：从巳宫起顺时针 */
export const BOARD_ORDER = [5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4];

/** 四化 → 脚注序号 */
export const SIHUA_NO: Record<SiHua, number> = { 禄: 1, 权: 2, 科: 3, 忌: 4 };
export const SIHUA_LIST: SiHua[] = ['禄', '权', '科', '忌'];

/** 六吉 + 禄马 + 六煞：格内作「辅星」显示，其余非主星归入「杂曜」 */
export const AUX_STARS = new Set([
  '左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存', '天马',
  '擎羊', '陀罗', '火星', '铃星', '地空', '地劫',
]);

/** 亮度档位（显示用；'闲' '地' 为部分流派的额外档位） */
export const BRIGHTNESS_ORDER = ['庙', '旺', '得', '利', '平', '不', '陷'] as const;

/** 宫位主管事项（原 InsightPanel 的 PALACE_ROLES，抽出共用） */
export const PALACE_ROLES: Record<string, string> = {
  命宫: '自我、性格、先天格局',
  兄弟宫: '兄弟关系、合伙人',
  夫妻宫: '感情关系、婚姻状态',
  子女宫: '子女缘分、下属关系',
  财帛宫: '财运来源、收入方式',
  疾厄宫: '身体健康、意外',
  迁移宫: '外出机遇、人际格局',
  交友宫: '朋友圈、贵人、小人',
  仆役宫: '朋友圈、贵人、小人',
  官禄宫: '事业成就、社会地位',
  田宅宫: '不动产、家庭环境',
  福德宫: '精神享受、内心福分',
  父母宫: '父母关系、文书契约',
};

/** 引擎宫名有的带「宫」有的不带（'命宫' / '父母'），统一成带「宫」的全称 */
export function palaceTitle(name: string): string {
  return name.endsWith('宫') ? name : `${name}宫`;
}

/** 宫名去掉「宫」字 */
export function palaceBare(name: string): string {
  return name.endsWith('宫') ? name.slice(0, -1) : name;
}

/** 十二宫从命宫起的序号（1-12），用作页码 */
export function palaceFolio(name: string): number {
  const t = palaceTitle(name === '仆役' || name === '仆役宫' ? '交友宫' : name);
  const i = PALACE_NAMES_ORDER.indexOf(t);
  return i >= 0 ? i + 1 : 0;
}

const LAYER_SHORT = ['命', '兄', '夫', '子', '财', '疾', '迁', '友', '官', '田', '福', '父'];

/** 三方四正：[本宫, 对宫, 三合, 三合] */
export function sanFang(branch: number): [number, number, number, number] {
  return [branch, (branch + 6) % 12, (branch + 4) % 12, (branch + 8) % 12];
}

export type SanFangRole = '本宫' | '对宫' | '三合' | '';
export function sanFangRole(selected: number, branch: number): SanFangRole {
  const [self, opp, a, b] = sanFang(selected);
  if (branch === self) return '本宫';
  if (branch === opp) return '对宫';
  if (branch === a || branch === b) return '三合';
  return '';
}

export function ganZhi(p: Palace): string {
  return `${STEMS[p.stem] ?? ''}${BRANCHES[p.branch] ?? ''}`;
}

export function palaceByBranch(chart: ZiweiChart, branch: number): Palace | undefined {
  return chart.palaces.find(p => p.branch === branch);
}

export function splitStars(p: Palace): { major: Star[]; aux: Star[]; minor: Star[] } {
  const major: Star[] = [];
  const aux: Star[] = [];
  const minor: Star[] = [];
  for (const s of p.stars) {
    if (s.type === 'major') major.push(s);
    else if (AUX_STARS.has(s.name)) aux.push(s);
    else minor.push(s);
  }
  return { major, aux, minor };
}

/** 天干 → { 星名: 四化 } */
export function sihuaMapByStem(stem: number): Record<string, SiHua> {
  const arr = SI_HUA_TABLE[stem];
  if (!arr) return {};
  return { [arr[0]]: '禄', [arr[1]]: '权', [arr[2]]: '科', [arr[3]]: '忌' };
}

/** 天干 → { 禄: 星名, ... } */
export function sihuaStarsByStem(stem: number): Record<SiHua, string> {
  const arr = SI_HUA_TABLE[stem] ?? ['', '', '', ''];
  return { 禄: arr[0], 权: arr[1], 科: arr[2], 忌: arr[3] };
}

export function yearStem(year: number): number {
  return ((year - 4) % 10 + 10) % 10;
}
export function yearBranch(year: number): number {
  return ((year - 4) % 12 + 12) % 12;
}

export type ChartLayer = 'ben' | 'dx' | 'ln';

export interface LayerInfo {
  layer: ChartLayer;
  /** 该层命宫地支 */
  mingBranch: number;
  /** 四化来源天干 */
  stem: number;
  label: string;
  /** 星名 → 该层四化（本命层为空，本命四化已在 Star.siHua） */
  overlay: Record<string, SiHua>;
}

/** 计算某一层（本命/大限/流年）的命宫与四化 */
export function layerInfo(chart: ZiweiChart, layer: ChartLayer, liunianYear: number): LayerInfo {
  if (layer === 'dx') {
    const dx = chart.daXians[chart.currentDaXianIndex];
    const dxPalace = dx ? palaceByBranch(chart, dx.palaceBranch) : undefined;
    if (dx && dxPalace) {
      return {
        layer,
        mingBranch: dx.palaceBranch,
        stem: dxPalace.stem,
        label: `大限四化 · ${STEMS[dxPalace.stem]}（${palaceTitle(dx.palaceName)} ${dx.startAge}—${dx.endAge}）`,
        overlay: sihuaMapByStem(dxPalace.stem),
      };
    }
  }
  if (layer === 'ln') {
    const stem = yearStem(liunianYear);
    return {
      layer,
      mingBranch: yearBranch(liunianYear),
      stem,
      label: `流年四化 · ${liunianYear} ${STEMS[stem]}${BRANCHES[yearBranch(liunianYear)]}`,
      overlay: sihuaMapByStem(stem),
    };
  }
  return {
    layer: 'ben',
    mingBranch: chart.mingGongBranch,
    stem: chart.lunarInfo.yearStem,
    label: `生年四化 · ${STEMS[chart.lunarInfo.yearStem]}`,
    overlay: {},
  };
}

/** 运限宫名简称：大限层「大命」「大兄」…，流年层「流命」… */
export function layerPalaceShort(info: LayerInfo, branch: number): string {
  if (info.layer === 'ben') return '';
  const i = (info.mingBranch - branch + 12) % 12;
  return `${info.layer === 'dx' ? '大' : '流'}${LAYER_SHORT[i]}`;
}

/** 运限宫名全称：「大限子女宫」 */
export function layerPalaceFull(info: LayerInfo, branch: number): string {
  if (info.layer === 'ben') return '';
  const i = (info.mingBranch - branch + 12) % 12;
  return `${info.layer === 'dx' ? '大限' : '流年'}${PALACE_NAMES_ORDER[i]}`;
}

const LUNAR_MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const DAY_TENS = ['初', '十', '廿', '三'];
const DAY_ONES = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function lunarDayText(day: number): string {
  if (day === 10) return '初十';
  if (day === 20) return '二十';
  if (day === 30) return '三十';
  return `${DAY_TENS[Math.floor(day / 10)]}${DAY_ONES[day % 10]}`;
}

/** 农历中文：「壬申年 七月十八」 */
export function lunarText(chart: ZiweiChart): string {
  const { lunarMonth, lunarDay, isLeapMonth, yearStem: ys, yearBranch: yb } = chart.lunarInfo;
  const m = LUNAR_MONTHS[Math.abs(lunarMonth) - 1] ?? String(lunarMonth);
  return `${STEMS[ys]}${BRANCHES[yb]}年 ${isLeapMonth ? '闰' : ''}${m}月${lunarDayText(lunarDay)}`;
}

export function genderZao(gender: 'male' | 'female'): string {
  return gender === 'male' ? '乾造' : '坤造';
}

export function shichenText(hour: number): string {
  return `${BRANCHES[hour] ?? ''}时`;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
