/**
 * 付费内容的数据结构 + 校验（前后端共用）
 */
import type { LiunianFacts, MonthLevel, PalaceRole } from './liunian-2027';

export type ContentSource = 'ai' | 'mock';

export interface PatternBrief {
  name: string;
  level: 'excellent' | 'good' | 'neutral' | 'caution';
  description: string;
  source?: string;
}

export interface LiunianReport {
  version: 1;
  chartKey: string;
  year: number;
  generatedAt: number;
  source: ContentSource;
  model?: string;
  /** 全年总论，至少两段；第一段免费 */
  overview: string[];
  months: { month: number; text: string }[];
  keyMonths: { month: number; kind: 'good' | 'caution'; text: string }[];
  aspects: { career: string; wealth: string; love: string; health: string };
  facts: LiunianFacts;
  patterns: PatternBrief[];
}

export interface MingshuContent {
  version: 1;
  chartKey: string;
  generatedAt: number;
  source: ContentSource;
  model?: string;
  summary: string[];
  patternsNote: string;
  palaces: { role: PalaceRole; title: string; text: string }[];
  daxian: { title: string; text: string };
}

// ── 客户端看到的流年报告（付费墙之后的形状）──
export interface LiunianMonthView {
  month: number;
  name: string;
  solarStart: string;
  solarEnd: string;
  level: MonthLevel;
  /** 以下字段只有解锁后才有 */
  text?: string;
  natalPalace?: string;
  mingBranchName?: string;
  stemName?: string;
  basis?: { text: string; delta: number }[];
}

export interface LiunianView {
  unlocked: boolean;
  price: number;
  year: number;
  ganzhi: string;
  source: ContentSource;
  nominalAge: number;
  overviewLead: string;
  /** 免费预览里锁住的总论段数（用来画占位行） */
  lockedOverviewCount: number;
  months: LiunianMonthView[];
  full?: {
    overviewRest: string[];
    keyMonths: { month: number; name: string; kind: 'good' | 'caution'; text: string }[];
    aspects: LiunianReport['aspects'];
    yearMing: { branch: string; natalPalace: string; stars: string };
    yearSiHua: { hua: string; star: string; natalPalace: string | null; yearRole: string | null }[];
    daxian: { ageRange: [number, number] | null; palace: string | null; stemName: string | null; stars: string };
    patterns: PatternBrief[];
  };
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** 校验 AI 返回的流年 JSON；不合格抛错（不扣费、不缓存） */
export function validateLiunianAi(raw: unknown, keyMonths: number[]): Pick<LiunianReport, 'overview' | 'months' | 'keyMonths' | 'aspects'> {
  const r = raw as Record<string, unknown>;
  if (!r || typeof r !== 'object') throw new Error('流年报告格式错误');
  const overview = Array.isArray(r.overview) ? r.overview.filter(isStr).map(s => s.trim()) : [];
  if (overview.length < 2) throw new Error('全年总论至少两段');
  const monthsRaw = Array.isArray(r.months) ? r.months : [];
  const months = Array.from({ length: 12 }, (_, i) => {
    const hit = monthsRaw.find((m: unknown) => (m as { month?: unknown })?.month === i + 1) as { text?: unknown } | undefined;
    if (!hit || !isStr(hit.text)) throw new Error(`缺少第 ${i + 1} 个流月`);
    return { month: i + 1, text: hit.text.trim() };
  });
  const kmRaw = Array.isArray(r.keyMonths) ? r.keyMonths : [];
  const km = kmRaw
    .map((k: unknown) => k as { month?: unknown; text?: unknown; kind?: unknown })
    .filter(k => typeof k.month === 'number' && keyMonths.includes(k.month) && isStr(k.text))
    .map(k => ({ month: k.month as number, kind: (k.kind === 'good' ? 'good' : 'caution') as 'good' | 'caution', text: (k.text as string).trim() }));
  const a = (r.aspects ?? {}) as Record<string, unknown>;
  for (const k of ['career', 'wealth', 'love', 'health']) if (!isStr(a[k])) throw new Error(`缺少面向 ${k}`);
  return {
    overview,
    months,
    keyMonths: km,
    aspects: { career: (a.career as string).trim(), wealth: (a.wealth as string).trim(), love: (a.love as string).trim(), health: (a.health as string).trim() },
  };
}

export function validateMingshuAi(raw: unknown, roles: readonly PalaceRole[]): Pick<MingshuContent, 'summary' | 'patternsNote' | 'palaces' | 'daxian'> {
  const r = raw as Record<string, unknown>;
  if (!r || typeof r !== 'object') throw new Error('命书格式错误');
  const summary = Array.isArray(r.summary) ? r.summary.filter(isStr).map(s => s.trim()) : [];
  if (summary.length < 1) throw new Error('缺少命盘总论');
  const pr = Array.isArray(r.palaces) ? r.palaces : [];
  const palaces = roles.map(role => {
    const hit = pr.find((p: unknown) => (p as { role?: unknown })?.role === role) as { title?: unknown; text?: unknown } | undefined;
    if (!hit || !isStr(hit.text)) throw new Error(`缺少${role}解读`);
    return { role, title: isStr(hit.title) ? hit.title.trim() : role, text: hit.text.trim() };
  });
  const dx = (r.daxian ?? {}) as Record<string, unknown>;
  if (!isStr(dx.text)) throw new Error('缺少大限解读');
  return {
    summary,
    patternsNote: isStr(r.patternsNote) ? r.patternsNote.trim() : '',
    palaces,
    daxian: { title: isStr(dx.title) ? dx.title.trim() : '当前大限', text: dx.text.trim() },
  };
}
