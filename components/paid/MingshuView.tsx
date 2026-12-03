'use client';
/**
 * 个人命书页：封面 / 目录预览 → 扣灵签生成 → 下载 PDF（可反复下载）
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { generateChart } from '@/lib/ziwei/algorithm';
import { encodeBirthParam, paidHref, type PaidBirth } from '@/lib/paid/birth';
import { PALACE_ROLES, palaceAt, roleOf } from '@/lib/paid/liunian-2027';
import { PaidShell, st, useWallet, WalletBar } from './PaidChrome';

interface Status { unlocked: boolean; price: number; balance: number; liunianUnlocked: boolean }

export default function MingshuView({ birth, name }: { birth: PaidBirth; name: string }) {
  const { wallet, refresh, mockTopup } = useWallet();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const chart = useMemo(() => {
    try { return generateChart({ ...birth }); } catch { return null; }
  }, [birth]);

  const call = useCallback(async (action: 'status' | 'purchase') => {
    const res = await fetch('/api/mingshu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birth, action }) });
    const data = await res.json();
    return { res, data };
  }, [birth]);

  useEffect(() => {
    call('status').then(({ res, data }) => { if (res.ok) setStatus(data); else setErr(data.error || '加载失败'); }).catch(() => setErr('加载失败'));
  }, [call]);

  const insufficient = (required: number, balance: number) =>
    `灵签不足：生成命书需要 ${required} 签，当前余额 ${balance} 签。${wallet?.mockEnabled ? '可先点上方「测试充值」。' : '充值功能即将开放。'}`;

  const purchase = async () => {
    setErr(null);
    // 余额明显不够时不发请求（服务端仍会再校验一次并返回 402）
    if (status && wallet && wallet.balance < status.price) {
      setErr(insufficient(status.price, wallet.balance));
      return;
    }
    setBusy(true);
    try {
      const { res, data } = await call('purchase');
      if (res.status === 402) {
        setErr(insufficient(data.required, data.balance));
        return;
      }
      if (!res.ok) throw new Error(data.error || '生成失败');
      setStatus(data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '生成失败');
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const pdfHref = `/api/mingshu/pdf?${new URLSearchParams({ b: encodeBirthParam(birth), ...(name ? { n: name } : {}) }).toString()}`;
  const ming = chart ? palaceAt(chart, chart.mingGongBranch) : undefined;
  const hero = ming?.stars.filter(s => s.type === 'major').map(s => s.name).join('') || '空宫';
  const price = status?.price ?? wallet?.prices.mingshu_pdf.cost;

  const toc: { no: string; title: string; sub: string; off?: boolean }[] = [
    { no: '01', title: '命盘总览', sub: chart ? `${chart.wuxingJuName} · 命主${chart.mingZhu ?? ''}` : '' },
    { no: '02', title: '格局', sub: '格局库识别 · 注明出处' },
    { no: '03', title: '十二宫', sub: '各宫跨页：左页大字、右页解读' },
    { no: '04', title: '当前大限', sub: chart && chart.currentDaXianIndex >= 0 ? `${chart.daXians[chart.currentDaXianIndex].startAge}–${chart.daXians[chart.currentDaXianIndex].endAge} 岁` : '童限' },
    { no: '05', title: '2027 丁未年流年', sub: status?.liunianUnlocked ? '已解锁，将收录' : '解锁流年报告后收录', off: !status?.liunianUnlocked },
  ];

  return (
    <PaidShell active="mingshu">
      <main className={st.wrap}>
        <WalletBar wallet={wallet} onTopup={() => { setErr(null); mockTopup(); }} />
        <div className={st.featureTop}>
          <a href="/chart">← 回到命盘</a>
          <span>专题 · 第 <span className={st.num}>01</span> 期 · {name ? `${name} ` : ''}{birth.gender === 'male' ? '乾造' : '坤造'}</span>
        </div>
        <div className={st.featureH}>
          <h1>个人命书</h1>
          <div className={st.meta}>A4 · 30 余页 · PDF<br />封面 · 目录 · 各宫跨页 · 封底</div>
        </div>

        <section className={st.book}>
          <div className={st.cover} aria-label="命书封面预览" data-testid="cover">
            <div className={st.coverTop}><b>紫微斗数</b><span>个人命书</span></div>
            <div className={st.coverTitle}>你的命盘</div>
            <div className={st.coverIssue}>第 01 期</div>
            {name ? <div className={st.coverName}>{name}</div> : null}
            <div className={st.coverHero}>{hero}</div>
            <div className={st.coverFoot}>
              <small>命宫 · {ming ? ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][ming.branch] : ''}宫</small>
              <span className={st.num}>01</span>
            </div>
          </div>

          <div className={st.toc}>
            <h2>目录</h2>
            {toc.map(t => (
              <div key={t.no} className={`${st.tocRow} ${t.off ? st.off : ''}`}>
                <span className={st.no}>{t.no}</span>
                <div><b>{t.title}</b><span>{t.sub}</span></div>
                <em>{t.no === '03' ? '12 × 2 页' : ''}</em>
              </div>
            ))}
            {chart ? (
              <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 4 }}>
                十二宫：{PALACE_ROLES.map((_, i) => {
                  const p = palaceAt(chart, chart.mingGongBranch - i);
                  return p ? `${roleOf(chart.mingGongBranch, p.branch).replace('宫', '')}${p.stars.filter(s => s.type === 'major').map(s => s.name).join('') || '空'}` : '';
                }).join(' · ')}
              </div>
            ) : null}

            <div className={st.buy}>
              {status?.unlocked ? (
                <>
                  <div className={st.buyRow}>
                    <a className={st.btnInk} href={pdfHref} download data-testid="download">下载命书 PDF</a>
                    <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>已购买，可随时重新下载，不再扣费。</span>
                  </div>
                  {!status.liunianUnlocked ? (
                    <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>
                      想把 2027 流年收进命书？先 <a href={paidHref('/liunian/2027', { ...birth, name })} style={{ textDecoration: 'underline' }}>解锁流年报告</a>，再回来重新下载即可。
                    </span>
                  ) : null}
                </>
              ) : (
                <>
                  <div className={st.buyPrice}>{price ?? '··'}<small>灵签 · 生成后可反复下载</small></div>
                  <div className={st.buyRow}>
                    <button type="button" className={st.btnInk} onClick={purchase} disabled={busy || !status} data-testid="purchase">
                      {busy ? '正在排版……' : `用 ${price ?? ''} 灵签生成命书`}
                    </button>
                  </div>
                  <span style={{ fontSize: 13, color: 'var(--ink-3)' }}>暂不提供实体印刷版。同一张命盘只扣一次。</span>
                </>
              )}
              {err ? <div className={st.err} role="alert" data-testid="mingshu-error">{err}</div> : null}
            </div>
          </div>
        </section>
      </main>
    </PaidShell>
  );
}
