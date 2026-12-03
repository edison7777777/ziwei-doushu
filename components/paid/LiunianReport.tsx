'use client';
/**
 * 2027 丁未年流年报告页
 *
 * 免费：全年总论第一段 + 12 个月吉凶标记；其余内容由服务端在扣灵签后才下发。
 */
import { useCallback, useEffect, useState } from 'react';
import type { LiunianView } from '@/lib/paid/types';
import { paidHref, type PaidBirth } from '@/lib/paid/birth';
import { LevelChip, PaidShell, st, useWallet, WalletBar } from './PaidChrome';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; view: LiunianView };

export default function LiunianReport({ birth, name }: { birth: PaidBirth; name: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);
  const [wallErr, setWallErr] = useState<string | null>(null);
  const { wallet, refresh, mockTopup } = useWallet();

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const res = await fetch('/api/liunian-2027', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birth }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '加载失败');
      setState({ kind: 'ready', view: data as LiunianView });
    } catch (e) {
      setState({ kind: 'error', message: e instanceof Error ? e.message : '加载失败' });
    }
  }, [birth]);
  useEffect(() => { load(); }, [load]);

  const insufficient = (required: number, balance: number) =>
    `灵签不足：解锁需要 ${required} 签，当前余额 ${balance} 签。${wallet?.mockEnabled ? '可先点「测试充值」。' : '充值功能即将开放。'}`;

  const unlock = async () => {
    setWallErr(null);
    // 余额明显不够时不发请求（服务端仍会再校验一次并返回 402）
    if (state.kind === 'ready' && wallet && wallet.balance < state.view.price) {
      setWallErr(insufficient(state.view.price, wallet.balance));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/liunian-2027/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birth }) });
      const data = await res.json();
      if (res.status === 402) {
        setWallErr(insufficient(data.required, data.balance));
        return;
      }
      if (!res.ok) throw new Error(data.error || '解锁失败');
      setState({ kind: 'ready', view: data as LiunianView });
    } catch (e) {
      setWallErr(e instanceof Error ? e.message : '解锁失败');
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const genderLabel = birth.gender === 'male' ? '乾造' : '坤造';

  return (
    <PaidShell active="liunian">
      <main className={st.wrap}>
        <WalletBar wallet={wallet} onTopup={() => { setWallErr(null); mockTopup(); }} />
        <div className={st.featureTop}>
          <a href="/chart">← 回到命盘</a>
          <span>专题 · <span className={st.num}>2027</span> 丁未年 · {name ? `${name} ` : ''}{genderLabel} · 公历 {birth.year}.{birth.month}.{birth.day}</span>
        </div>
        <div className={st.featureH}>
          <h1><span className={st.num}>2027</span>丁未年流年</h1>
          <div className={st.meta}>
            {state.kind === 'ready' ? <>虚岁 <b>{state.view.nominalAge}</b>　流年命宫在未<br /></> : null}
            全年总论 · 十二流月 · 关键月份 · 四个面向
          </div>
        </div>

        {state.kind === 'loading' ? <div className={st.status} data-testid="loading">正在按你的命盘推算 2027 流年，首次生成约需半分钟……</div> : null}
        {state.kind === 'error' ? (
          <div className={st.err} role="alert">{state.message} <button type="button" onClick={load} style={{ textDecoration: 'underline' }}>重试</button></div>
        ) : null}
        {state.kind === 'ready' ? (
          <ReportBody
            view={state.view}
            busy={busy}
            wallErr={wallErr}
            onUnlock={unlock}
            mingshuHref={paidHref('/mingshu', { ...birth, name })}
          />
        ) : null}
      </main>
    </PaidShell>
  );
}

function ReportBody({ view, busy, wallErr, onUnlock, mingshuHref }: {
  view: LiunianView;
  busy: boolean;
  wallErr: string | null;
  onUnlock: () => void;
  mingshuHref: string;
}) {
  const full = view.full;
  let fn = 4; // 1-4 是四化
  const fnMonths = ++fn;
  return (
    <>
      <section className={st.lead}>
        <div className={st.leadLabel}>
          全年总论{view.source === 'mock' ? <span className={st.sampleTag}>示例生成</span> : null}
        </div>
        <div>
          <p className={`${st.leadText} ${/^[\u4e00-\u9fff]/.test(view.overviewLead) ? st.drop : ''}`} data-testid="overview-lead">{view.overviewLead}</p>
          {full ? (
            <div className={st.leadRest} data-testid="overview-rest">{full.overviewRest.map((p, i) => <p key={i}>{p}</p>)}</div>
          ) : (
            <div className={st.lockLines} aria-label="付费内容已隐藏">
              {Array.from({ length: Math.max(2, view.lockedOverviewCount * 2) }, (_, i) => <span key={i} />)}
            </div>
          )}
        </div>
      </section>

      <section>
        <div className={st.secH}><h2>十二流月<sup className={st.fn}>{fnMonths}</sup></h2><span className={st.folio}>02</span></div>
        <div className={st.months} data-testid="months">
          {view.months.map(m => (
            <article key={m.month} className={st.month} data-level={m.level}>
              <div className={st.monthHead}>
                <div>
                  <div className={st.monthName}>{m.name}</div>
                  <div className={st.monthDate}><span className={st.num}>{m.solarStart.slice(5).replace('-', '.')} – {m.solarEnd.slice(5).replace('-', '.')}</span></div>
                </div>
                <LevelChip level={m.level} />
              </div>
              {m.text ? (
                <>
                  <div className={st.monthMeta}>流月命宫 {m.mingBranchName} · 本命{m.natalPalace} · {m.stemName}干</div>
                  <p className={st.monthText}>{m.text}</p>
                  {m.basis?.length ? (
                    <ul className={st.basis}>{m.basis.map((b, i) => <li key={i}><b>{b.delta > 0 ? '+' : ''}{b.delta}</b>{b.text}</li>)}</ul>
                  ) : null}
                </>
              ) : <div className={st.monthLocked}>逐月解读 · 解锁后可看</div>}
            </article>
          ))}
        </div>
        <div className={st.legend}>
          <span><LevelChip level="吉" />四化助力集中</span>
          <span><LevelChip level="平" />平稳</span>
          <span><LevelChip level="凶" />化忌或煞星冲流月命宫</span>
        </div>

        {!full ? (
          <div className={st.wall} data-testid="paywall">
            <div>
              <h3>解锁全年完整报告</h3>
              <ul>
                <li>全年总论余下段落：大限位置与全年行动建议</li>
                <li>十二个流月逐月解读与吉凶依据</li>
                <li>关键月份提醒</li>
                <li>事业、财运、感情、健康四个面向</li>
              </ul>
            </div>
            <div className={st.price}>{view.price}<small>灵签 · 解锁后永久可看</small></div>
            <div className={st.wallActions}>
              <button type="button" className={st.btnBlue} onClick={onUnlock} disabled={busy} data-testid="unlock">
                {busy ? '解锁中……' : `用 ${view.price} 灵签解锁`}
              </button>
              <span className={st.wallNote}>同一张命盘只扣一次，之后再进入不再扣费。</span>
              {wallErr ? <span className={st.wallErr} role="alert" data-testid="wall-error">{wallErr}</span> : null}
            </div>
          </div>
        ) : null}
      </section>

      {full ? (
        <>
          <section className={st.sec} data-testid="key-months">
            <div className={st.secH}><h2>关键月份提醒</h2><span className={st.folio}>03</span></div>
            <div className={st.keyList}>
              {full.keyMonths.length ? full.keyMonths.map(k => (
                <div key={k.month} className={st.keyItem}>
                  <div className={`${st.keyName} ${k.kind === 'good' ? st.good : ''}`}>{k.name}<span className={st.keyKind}>{k.kind === 'good' ? '可把握' : '需留意'}</span></div>
                  <p>{k.text}</p>
                </div>
              )) : <p>今年十二个月起伏平缓，没有特别突出的月份。</p>}
            </div>
          </section>

          <section className={st.sec} data-testid="aspects">
            <div className={st.secH}><h2>四个面向</h2><span className={st.folio}>04</span></div>
            <div className={st.topics}>
              {([['事业', full.aspects.career], ['财运', full.aspects.wealth], ['感情', full.aspects.love], ['健康', full.aspects.health]] as const).map(([k, v], i) => (
                <div key={k} className={st.topic}>
                  <h3><span className={st.num}>{String(i + 1).padStart(2, '0')}</span>{k}</h3>
                  <p>{v}</p>
                </div>
              ))}
            </div>
          </section>

          <section className={st.sec}>
            <div className={st.secH}><h2>流年四化与大限</h2><span className={st.folio}>05</span></div>
            <div className={st.facts}>
              {full.yearSiHua.map((s, i) => (
                <div key={s.hua}>
                  <small>流年化{s.hua}</small>
                  <b>{s.star}<sup className={st.fn}>{i + 1}</sup></b>
                  <span>入本命{s.natalPalace ?? '—'} · 流年{s.yearRole ?? '—'}</span>
                </div>
              ))}
            </div>
            <div className={st.facts} style={{ marginTop: 20 }}>
              <div><small>流年命宫</small><b>{full.yearMing.branch}宫 · 本命{full.yearMing.natalPalace}</b><span>{full.yearMing.stars}</span></div>
              <div><small>所在大限</small><b>{full.daxian.ageRange ? <span className={st.num}>{full.daxian.ageRange[0]}–{full.daxian.ageRange[1]}</span> : '童限'}</b><span>{full.daxian.palace ? `本命${full.daxian.palace} · ${full.daxian.stemName}干 · ${full.daxian.stars}` : '以本命盘论'}</span></div>
              <div style={{ gridColumn: 'span 2' }}><small>本盘格局</small><b style={{ fontSize: 16 }}>{full.patterns.length ? full.patterns.map(p => p.name).join('、') : '无典型格局'}</b></div>
            </div>
          </section>
        </>
      ) : null}

      <section className={st.footnotes}>
        <ol>
          <li><span className={st.num}>1–4</span>化禄、化权、化科、化忌，写作脚注上标。</li>
          <li><span className={st.num}>{fnMonths}</span>每月吉凶由规则计算（不是 AI 判断）：流月化禄 / 权 / 科入流月命宫三方四正加分，流月化忌、流年化忌、流月命宫见擎羊陀罗火铃空劫减分；合计 ≥2 为吉、≤−2 为凶。流月命宫按斗君法逐月推。</li>
          <li><span className={st.num}>{fnMonths + 1}</span>正文由 AI 依据本盘排盘结果与仓库格局库撰写{view.source === 'mock' ? '（当前为未配置 AI Key 的示例生成）' : ''}，不引古籍原文；仅供参考。</li>
        </ol>
        <div className={st.folioBig}>01</div>
      </section>

      <section className={st.coda}>
        <div>
          <h2>把这一年<br /><a href={mingshuHref} data-testid="to-mingshu">装订成册 →</a></h2>
          <p>个人命书：命盘、格局、十二宫跨页解读、当前大限{view.unlocked ? '，并收录这份流年报告' : ''}，排成一本 F3 杂志风 PDF。</p>
        </div>
        <div className={st.folioBig}>02</div>
      </section>
    </>
  );
}
