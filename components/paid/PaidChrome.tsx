'use client';
/**
 * 付费页公共外壳：F3 刊头 / 页脚（components/f3）、钱包条、出生信息入口（只用于 /liunian/2027 与 /mingshu）
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import BirthForm from '@/components/BirthForm';
import Masthead from '@/components/f3/Masthead';
import Colophon from '@/components/f3/Colophon';
import type { BirthInfo } from '@/lib/ziwei/types';
import { paidHref } from '@/lib/paid/birth';
import st from './f3.module.css';

export { st };

export function PaidShell({ children }: { active?: 'liunian' | 'mingshu'; children: ReactNode }) {
  return (
    <div className={`f3 ${st.root}`}>
      <Masthead />
      {children}
      <Colophon />
    </div>
  );
}

export interface WalletInfo {
  balance: number;
  mockEnabled: boolean;
  prices: { liunian_2027_report: { cost: number }; mingshu_pdf: { cost: number } };
}

export function useWallet() {
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/credits', { cache: 'no-store' });
      if (res.ok) setWallet(await res.json());
    } catch { /* 钱包条拿不到不影响主流程 */ }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const mockTopup = useCallback(async () => {
    const res = await fetch('/api/credits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mock_topup' }) });
    await refresh();
    return res.ok;
  }, [refresh]);
  return { wallet, refresh, mockTopup };
}

export function WalletBar({ wallet, onTopup }: { wallet: WalletInfo | null; onTopup: () => void }) {
  return (
    <div className={st.walletBar} data-testid="wallet-bar">
      <span>
        灵签余额<b data-testid="balance">{wallet ? wallet.balance : '··'}</b>签
        {wallet?.mockEnabled ? <span className={st.mockTag}>测试环境 · 模拟充值</span> : null}
      </span>
      {wallet?.mockEnabled ? (
        <button type="button" className={st.btnGhost} onClick={onTopup} data-testid="mock-topup">测试充值 +300 灵签</button>
      ) : null}
    </div>
  );
}

/** 没有出生信息时显示表单；提交后把出生信息写进 URL（b= 紧凑格式） */
export function BirthGate({ path, title, desc }: { path: string; title: string; desc: string }) {
  const router = useRouter();
  return (
    <section className={`${st.wrap} ${st.gate}`}>
      <div>
        <h2>{title}</h2>
        <p>{desc}</p>
        <p>也可以先去 <a href="/chart" style={{ textDecoration: 'underline' }}>排盘</a>，从命盘页直接进入。</p>
      </div>
      <div className={st.gateForm}>
        <BirthForm onSubmit={(info: BirthInfo) => router.push(paidHref(path, info))} />
      </div>
    </section>
  );
}

export function LevelChip({ level }: { level: '吉' | '平' | '凶' }) {
  const cls = level === '吉' ? st.chipJi : level === '凶' ? st.chipXiong : '';
  return <span className={`${st.chip} ${cls}`} aria-label={`本月${level}`}>{level}</span>;
}
