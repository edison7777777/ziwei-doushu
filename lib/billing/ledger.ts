/**
 * 服务端钱包：按匿名用户 uid 存取，接口名与私有版 lib/billing/credits.ts 对齐
 * （loadWallet / consumeCredits / addCredits / isUnlocked），只是多了 uid 参数。
 */
import 'server-only';
import {
  applyAdd,
  applyConsume,
  createInitialWallet,
  normalizeWallet,
  walletHasUnlocked,
  type ConsumeResult,
  type CreditAction,
  type CreditWallet,
} from './credits';
import { getBillingStore, type BillingStore } from './store';

const walletKey = (uid: string) => `wallet:${uid}`;

async function store(s?: BillingStore): Promise<BillingStore> {
  return s ?? getBillingStore();
}

export async function loadWallet(uid: string, s?: BillingStore): Promise<CreditWallet> {
  const st = await store(s);
  return st.update<CreditWallet, CreditWallet>(walletKey(uid), current => {
    const w = normalizeWallet(current);
    if (w) return { result: w };
    const fresh = createInitialWallet();
    return { value: fresh, result: fresh };
  });
}

export async function isUnlocked(uid: string, unlockKey: string, s?: BillingStore): Promise<boolean> {
  const st = await store(s);
  const w = normalizeWallet(await st.readJson(walletKey(uid)));
  return w ? walletHasUnlocked(w, unlockKey) : false;
}

/** 原子扣费；同一 unlockKey 只扣一次。 */
export async function consumeCredits(
  uid: string,
  action: CreditAction,
  unlockKey: string,
  s?: BillingStore,
): Promise<ConsumeResult> {
  const st = await store(s);
  return st.update<CreditWallet, ConsumeResult>(walletKey(uid), current => {
    const w = normalizeWallet(current) ?? createInitialWallet();
    const { wallet, result } = applyConsume(w, action, unlockKey);
    // 余额不足但钱包是新建的，也要落盘，避免见面礼每次重新计算
    return { value: wallet !== w || !current ? wallet : undefined, result };
  });
}

export async function addCredits(
  uid: string,
  amount: number,
  title: string,
  type: 'recharge' | 'redeem' | 'grant' = 'recharge',
  s?: BillingStore,
): Promise<CreditWallet> {
  const st = await store(s);
  return st.update<CreditWallet, CreditWallet>(walletKey(uid), current => {
    const next = applyAdd(normalizeWallet(current) ?? createInitialWallet(), amount, title, type);
    return { value: next, result: next };
  });
}

/**
 * 模拟充值开关：开发环境默认开；生产必须显式 BILLING_MOCK=1（仅用于预发 / 验收）。
 * 正式上线前接真实充值后应关掉。
 */
export function isMockBillingEnabled(): boolean {
  if (process.env.BILLING_MOCK === '0') return false;
  if (process.env.BILLING_MOCK === '1') return true;
  return process.env.NODE_ENV !== 'production';
}

export const MOCK_TOPUP_AMOUNT = 300;
