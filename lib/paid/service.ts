/**
 * 付费功能服务层：生成 / 缓存内容 + 扣费解锁
 *
 * 顺序约定（保证不会「扣了费却没东西」）：
 *   1. 先确认内容已生成（AI 或 mock），失败直接报错，不扣费
 *   2. 再原子扣费（同一 unlockKey 只扣一次）
 *   3. 最后按解锁状态决定下发哪些字段
 *
 * 内容按「命盘键」缓存（同一出生信息的盘只调一次 AI），解锁记录按「用户」存。
 */
import 'server-only';
import { createHash } from 'node:crypto';
import { generateChart } from '../ziwei/algorithm';
import { detectPatterns } from '../ziwei/patterns';
import type { ZiweiChart } from '../ziwei/types';
import { CREDIT_COST } from '../billing/credits';
import { consumeCredits, isUnlocked, loadWallet } from '../billing/ledger';
import { getBillingStore } from '../billing/store';
import { completeJson, resolveAiMode } from '../ai/client';
import type { PaidBirth } from './birth';
import { buildLiunianFacts, PALACE_ROLES, TARGET_YEAR } from './liunian-2027';
import { buildMingshuFacts, type MingshuFacts } from './mingshu-facts';
import { liunianMessages, mingshuMessages } from './prompts';
import { mockLiunian, mockMingshu } from './mock';
import { buildLiunianView } from './paywall';
import { validateLiunianAi, validateMingshuAi, type LiunianReport, type LiunianView, type MingshuContent, type PatternBrief } from './types';

export const FREE_PREVIEW_PER_DAY = 20;

export class PaidError extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
    this.name = 'PaidError';
  }
}

export function chartKeyOf(b: PaidBirth): string {
  return createHash('sha256').update(`v1|${b.year}-${b.month}-${b.day}|${b.hour}|${b.gender}`).digest('hex').slice(0, 24);
}
export const liunianUnlockKey = (chartKey: string) => `liunian${TARGET_YEAR}:${chartKey}`;
export const mingshuUnlockKey = (chartKey: string) => `mingshu:${chartKey}`;
const liunianContentKey = (chartKey: string) => `content:liunian${TARGET_YEAR}:${chartKey}`;
const mingshuContentKey = (chartKey: string) => `content:mingshu:${chartKey}`;

export function chartOf(b: PaidBirth): ZiweiChart {
  try {
    return generateChart({ ...b });
  } catch {
    throw new PaidError(400, '出生信息无效');
  }
}

export function patternBriefs(chart: ZiweiChart): PatternBrief[] {
  return detectPatterns(chart).map(p => ({ name: p.name, level: p.level, description: p.description, source: p.source }));
}

export function chartBrief(f: MingshuFacts): string {
  const ming = f.palaces[0];
  const pick = (i: number) => f.palaces[i];
  return [
    `${f.yinYangGender}，${f.lunarText}，${f.wuxingJuName}，命主${f.mingZhu}，身主${f.shenZhu}。`,
    `命宫（${ming.ganzhi}）${ming.majorsText}；财帛${pick(4)?.majorsText}；官禄${pick(8)?.majorsText}；迁移${pick(6)?.majorsText}；夫妻${pick(2)?.majorsText}；疾厄${pick(5)?.majorsText}。`,
  ].join('\n');
}

// 同一命盘并发请求只跑一次生成
const inflight = new Map<string, Promise<unknown>>();
async function once<T>(key: string, task: () => Promise<T>): Promise<T> {
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = task().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function generateLiunian(b: PaidBirth, chartKey: string): Promise<LiunianReport> {
  const chart = chartOf(b);
  const facts = buildLiunianFacts(chart);
  const patterns = patternBriefs(chart);
  const mode = resolveAiMode();
  let body: Pick<LiunianReport, 'overview' | 'months' | 'keyMonths' | 'aspects'>;
  let model: string | undefined;
  if (mode === 'ai') {
    const res = await completeJson({ messages: liunianMessages(facts, patterns, chartBrief(buildMingshuFacts(chart))), maxTokens: 7000 });
    body = validateLiunianAi(res.data, facts.keyMonths.map(k => k.month));
    model = res.model;
  } else {
    body = mockLiunian(facts);
  }
  return { version: 1, chartKey, year: TARGET_YEAR, generatedAt: Date.now(), source: mode, model, ...body, facts, patterns };
}

export async function getOrCreateLiunianReport(b: PaidBirth, opts: { uid?: string } = {}): Promise<LiunianReport> {
  const store = await getBillingStore();
  const chartKey = chartKeyOf(b);
  const cached = await store.readJson<LiunianReport>(liunianContentKey(chartKey));
  if (cached) return cached;
  // 未缓存的盘才会触发 AI：按用户每日限次，防止拿随机生日刷接口
  if (opts.uid) {
    const day = new Date().toISOString().slice(0, 10);
    const n = await store.incr(`ratelimit:preview:${opts.uid}:${day}`, 86_400);
    if (n > FREE_PREVIEW_PER_DAY) throw new PaidError(429, '今天的免费预览次数已用完，明天再来');
  }
  return once(liunianContentKey(chartKey), async () => {
    const report = await generateLiunian(b, chartKey);
    await store.writeJson(liunianContentKey(chartKey), report);
    return report;
  });
}

export async function getLiunianView(uid: string, b: PaidBirth): Promise<LiunianView> {
  const chartKey = chartKeyOf(b);
  const unlocked = await isUnlocked(uid, liunianUnlockKey(chartKey));
  const report = await getOrCreateLiunianReport(b, { uid: unlocked ? undefined : uid });
  return buildLiunianView(report, unlocked);
}

export async function unlockLiunian(uid: string, b: PaidBirth): Promise<{ view: LiunianView; charged: number; balance: number }> {
  const chartKey = chartKeyOf(b);
  const report = await getOrCreateLiunianReport(b);
  const res = await consumeCredits(uid, 'liunian_2027_report', liunianUnlockKey(chartKey));
  if (!res.ok) throw new PaidError(402, '灵签不足', { balance: res.balance, required: res.required });
  return { view: buildLiunianView(report, true), charged: res.alreadyUnlocked ? 0 : res.required, balance: res.balance };
}

// ── 命书 ──

async function generateMingshu(b: PaidBirth, chartKey: string): Promise<MingshuContent> {
  const chart = chartOf(b);
  const facts = buildMingshuFacts(chart);
  const patterns = patternBriefs(chart);
  const mode = resolveAiMode();
  let body: Pick<MingshuContent, 'summary' | 'patternsNote' | 'palaces' | 'daxian'>;
  let model: string | undefined;
  if (mode === 'ai') {
    const res = await completeJson({ messages: mingshuMessages(facts, patterns), maxTokens: 8000 });
    body = validateMingshuAi(res.data, PALACE_ROLES);
    model = res.model;
  } else {
    body = mockMingshu(facts, patterns);
  }
  return { version: 1, chartKey, generatedAt: Date.now(), source: mode, model, ...body };
}

export interface MingshuStatus {
  unlocked: boolean;
  price: number;
  balance: number;
  liunianUnlocked: boolean;
}

export async function getMingshuStatus(uid: string, b: PaidBirth): Promise<MingshuStatus> {
  const chartKey = chartKeyOf(b);
  const [unlocked, liunianUnlocked, wallet] = await Promise.all([
    isUnlocked(uid, mingshuUnlockKey(chartKey)),
    isUnlocked(uid, liunianUnlockKey(chartKey)),
    loadWallet(uid),
  ]);
  return { unlocked, liunianUnlocked, balance: wallet.balance, price: CREDIT_COST.mingshu_pdf.cost };
}

export async function getOrCreateMingshuContent(b: PaidBirth): Promise<MingshuContent> {
  const store = await getBillingStore();
  const chartKey = chartKeyOf(b);
  const cached = await store.readJson<MingshuContent>(mingshuContentKey(chartKey));
  if (cached) return cached;
  return once(mingshuContentKey(chartKey), async () => {
    const c = await generateMingshu(b, chartKey);
    await store.writeJson(mingshuContentKey(chartKey), c);
    return c;
  });
}

export async function purchaseMingshu(uid: string, b: PaidBirth): Promise<{ charged: number; balance: number }> {
  const chartKey = chartKeyOf(b);
  const key = mingshuUnlockKey(chartKey);
  const cost = CREDIT_COST.mingshu_pdf.cost;
  if (!(await isUnlocked(uid, key))) {
    // 先看余额，免得没钱的请求白白触发 AI
    const wallet = await loadWallet(uid);
    if (wallet.balance < cost) throw new PaidError(402, '灵签不足', { balance: wallet.balance, required: cost });
  }
  await getOrCreateMingshuContent(b);
  const res = await consumeCredits(uid, 'mingshu_pdf', key);
  if (!res.ok) throw new PaidError(402, '灵签不足', { balance: res.balance, required: res.required });
  return { charged: res.alreadyUnlocked ? 0 : res.required, balance: res.balance };
}

/** 渲染命书所需的全部数据；未解锁抛 403 */
export async function loadMingshuBundle(uid: string, b: PaidBirth): Promise<{
  chart: ZiweiChart;
  facts: MingshuFacts;
  patterns: PatternBrief[];
  content: MingshuContent;
  liunian: LiunianReport | null;
}> {
  const chartKey = chartKeyOf(b);
  if (!(await isUnlocked(uid, mingshuUnlockKey(chartKey)))) throw new PaidError(403, '命书尚未解锁');
  const store = await getBillingStore();
  const content = await getOrCreateMingshuContent(b);
  const liunian = (await isUnlocked(uid, liunianUnlockKey(chartKey)))
    ? await store.readJson<LiunianReport>(liunianContentKey(chartKey))
    : null;
  const chart = chartOf(b);
  return { chart, facts: buildMingshuFacts(chart), patterns: patternBriefs(chart), content, liunian };
}
