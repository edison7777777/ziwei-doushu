/**
 * 灵签（积分）按次计费 —— 定价表 + 钱包纯逻辑（前后端共用，不碰任何存储）
 *
 * 命名沿用线上私有版（CreditAction / CREDIT_COST / CreditWallet / consumeCredits /
 * addCredits / isUnlocked），以后合并时按同名接口对接即可。
 *
 * 与私有版的差别：钱包不放浏览器 localStorage，而是放服务端（lib/billing/ledger.ts），
 * 付费内容只在服务端确认已解锁后才下发，前端改不了余额也拿不到锁住的正文。
 *
 * 价格只在 CREDIT_COST 这一处改。
 */

export type CreditAction =
  | 'deep_report'
  | 'bazi_deep'
  | 'heming_ai'
  | 'year_analysis'
  | 'calibration_review'
  | 'chat'
  | 'liunian_2027_report'
  | 'mingshu_pdf';

export const CREDIT_COST: Record<CreditAction, { cost: number; label: string }> = {
  deep_report: { cost: 30, label: '双盘 AI 深度全案精批' },
  bazi_deep: { cost: 30, label: '八字四柱古籍 AI 详批' },
  heming_ai: { cost: 30, label: '双人深度 AI 合盘解读' },
  year_analysis: { cost: 20, label: '流年单年 AI 精批' },
  calibration_review: { cost: 20, label: '过往年份 AI 验盘归因' },
  chat: { cost: 10, label: 'AI 顾问单次追问' },
  // 2026-12-03 edison 定价
  liunian_2027_report: { cost: 99, label: '2027 丁未年流年报告' },
  mingshu_pdf: { cost: 199, label: '个人命书 PDF' },
};

/** 新客见面礼（与私有版一致） */
export const INITIAL_GIFT = 50;

export interface CreditRecord {
  id: string;
  type: 'grant' | 'recharge' | 'redeem' | 'spend';
  /** 正数入账，负数扣费 */
  amount: number;
  title: string;
  createdAt: number;
  /** 扣费对应的解锁键（spend 才有） */
  unlockKey?: string;
}

export interface CreditWallet {
  balance: number;
  /** 已解锁内容的键。付费解锁不能被截断，否则老用户会被二次扣费。 */
  unlockedKeys: string[];
  /** 最近 40 条流水（只用于展示） */
  records: CreditRecord[];
}

export interface ConsumeResult {
  ok: boolean;
  alreadyUnlocked?: boolean;
  balance: number;
  /** 本次需要的灵签；已解锁时为 0 */
  required: number;
}

const MAX_RECORDS = 40;

function recordId(now: number): string {
  return `${now}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createInitialWallet(now: number = Date.now()): CreditWallet {
  return {
    balance: INITIAL_GIFT,
    unlockedKeys: [],
    records: [
      {
        id: 'init-gift',
        type: 'grant',
        amount: INITIAL_GIFT,
        title: `新客见面礼 · 免费赠送 ${INITIAL_GIFT} 灵签`,
        createdAt: now,
      },
    ],
  };
}

/** 从任意 JSON 恢复钱包；结构坏了返回 null（调用方决定是否新建）。 */
export function normalizeWallet(raw: unknown): CreditWallet | null {
  if (!raw || typeof raw !== 'object') return null;
  const w = raw as Partial<CreditWallet>;
  if (typeof w.balance !== 'number' || !Number.isFinite(w.balance)) return null;
  return {
    balance: w.balance,
    unlockedKeys: Array.isArray(w.unlockedKeys) ? w.unlockedKeys.filter((k): k is string => typeof k === 'string') : [],
    records: Array.isArray(w.records) ? w.records : [],
  };
}

export function walletHasUnlocked(wallet: CreditWallet, unlockKey?: string): boolean {
  return Boolean(unlockKey) && wallet.unlockedKeys.includes(unlockKey as string);
}

/**
 * 扣费的纯函数版本：返回新钱包（不修改入参）与结果。
 * - 已解锁同一 unlockKey：不扣费，返回 alreadyUnlocked
 * - 余额不足：不改钱包
 */
export function applyConsume(
  wallet: CreditWallet,
  action: CreditAction,
  unlockKey: string | undefined,
  now: number = Date.now(),
): { wallet: CreditWallet; result: ConsumeResult } {
  const { cost, label } = CREDIT_COST[action];

  if (walletHasUnlocked(wallet, unlockKey)) {
    return { wallet, result: { ok: true, alreadyUnlocked: true, balance: wallet.balance, required: 0 } };
  }
  if (wallet.balance < cost) {
    return { wallet, result: { ok: false, balance: wallet.balance, required: cost } };
  }

  const next: CreditWallet = {
    balance: wallet.balance - cost,
    unlockedKeys: unlockKey ? [...wallet.unlockedKeys, unlockKey] : wallet.unlockedKeys,
    records: [
      { id: recordId(now), type: 'spend' as const, amount: -cost, title: label, createdAt: now, unlockKey },
      ...wallet.records,
    ].slice(0, MAX_RECORDS),
  };
  return { wallet: next, result: { ok: true, balance: next.balance, required: cost } };
}

export function applyAdd(
  wallet: CreditWallet,
  amount: number,
  title: string,
  type: 'recharge' | 'redeem' | 'grant' = 'recharge',
  now: number = Date.now(),
): CreditWallet {
  if (!Number.isInteger(amount) || amount <= 0) throw new RangeError(`amount must be a positive integer; received ${amount}`);
  return {
    ...wallet,
    balance: wallet.balance + amount,
    records: [{ id: recordId(now), type, amount, title, createdAt: now }, ...wallet.records].slice(0, MAX_RECORDS),
  };
}
