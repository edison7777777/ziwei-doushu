'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Palace, ZiweiChart } from '@/lib/ziwei/types';
import {
  PALACE_ROLES, ganZhi, layerInfo, layerPalaceFull, palaceByBranch, palaceFolio, palaceTitle,
  pad2, sanFang, splitStars, type ChartLayer, type LayerInfo,
} from '@/lib/ziwei/display';
import ChartBoard from './ChartBoard';
import TimeNav from './TimeNav';
import InsightPanel from './InsightPanel';
import { Fn, SihuaNotes } from './f3/Fn';

export interface ChartViewProps {
  chart: ZiweiChart;
  /** 「林清和 · 坤造」 */
  headline: string;
  /** 「1992.8.16 午时 · 杭州 · 真太阳时 12:10」 */
  subline: string;
  /** 中宫公历行：「1992.8.16 12:30 杭州」 */
  solarLine?: string;
  /** 起盘参数（formToSearchParams 的结果），用于宫位专题链接与地址栏同步 */
  query: string;
  initialLayer?: ChartLayer;
  initialBranch?: number;
  initialYear: number;
}

/** 某星在当前层的四化上标（本命 + 叠加层） */
function StarMarks({ star, info }: { star: { name: string; siHua?: string }; info: LayerInfo }) {
  const ov = info.layer === 'ben' ? undefined : info.layer;
  return <><Fn h={star.siHua} />{ov && <Fn h={info.overlay[star.name]} layer={ov} />}</>;
}

function StarLine({ palace, info }: { palace: Palace; info: LayerInfo }) {
  const { major } = splitStars(palace);
  if (!major.length) {
    return <span className="none">无主星{palace.borrowedStars?.length ? `（借对宫 ${palace.borrowedStars.join('')}）` : ''}</span>;
  }
  return <>{major.map((s, i) => <span key={s.name}>{i > 0 ? ' ' : ''}{s.name}<StarMarks star={s} info={info} /></span>)}</>;
}

/**
 * 命盘页主体：顶部层次切换、左页方盘 + 盘底注释、右页选中宫明细与三方四正、大限标尺、AI 解读。
 */
export default function ChartView({
  chart, headline, subline, solarLine, query, initialLayer = 'ben', initialBranch, initialYear,
}: ChartViewProps) {
  const [layer, setLayer] = useState<ChartLayer>(initialLayer);
  const [year, setYear] = useState<number>(initialYear);
  const info = layerInfo(chart, layer, year);
  const [sel, setSel] = useState<number>(initialBranch ?? info.mingBranch);
  // 只有用户亲手点宫时才把宫位交给 AI 解读，避免进页即重复请求
  const [askedPalace, setAskedPalace] = useState<Palace | null>(null);
  const boardRef = useRef<HTMLElement>(null);

  // 地址栏同步选中宫与层次：从宫位专题页返回时能回到原位
  useEffect(() => {
    const p = new URLSearchParams(query);
    p.set('b', String(sel));
    if (layer !== 'ben') p.set('v', layer);
    if (layer === 'ln') p.set('yr', String(year));
    window.history.replaceState(null, '', `/chart?${p.toString()}`);
  }, [query, sel, layer, year]);

  const changeLayer = (l: ChartLayer) => {
    setLayer(l);
    setSel(layerInfo(chart, l, year).mingBranch);
  };
  const changeYear = (y: number) => {
    setYear(y);
    setLayer('ln');
    setSel(layerInfo(chart, 'ln', y).mingBranch);
  };
  const pickFromList = (b: number) => {
    setSel(b);
    const p = palaceByBranch(chart, b);
    if (p) setAskedPalace(p);
    if (window.innerWidth < 1100) {
      boardRef.current?.querySelector(`[data-branch="${b}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const palace = palaceByBranch(chart, sel) ?? chart.palaces[0];
  const { major, aux, minor } = splitStars(palace);
  const title = palaceTitle(palace.name);
  const currentDx = chart.daXians[chart.currentDaXianIndex];
  const roles = ['本宫', '对宫', '三合', '三合'];
  const layerFull = layerPalaceFull(info, palace.branch);
  const palaceHref = `/chart/palace?${query}&b=${palace.branch}`;

  return (
    <>
      <div className="chart-top">
        <div>
          <Link className="back" href="/chart">← 重新起盘</Link>
          <h1>{headline}<small>{subline}</small></h1>
        </div>
        <TimeNav chart={chart} layer={layer} liunianYear={year} onLayerChange={changeLayer} onYearChange={changeYear} />
      </div>

      <div className="spread2">
        <section aria-label="十二宫方盘" ref={boardRef}>
          <ChartBoard
            chart={chart}
            layer={layer}
            liunianYear={year}
            selectedBranch={sel}
            solarLine={solarLine}
            onSelect={b => { setSel(b); const p = palaceByBranch(chart, b); if (p) setAskedPalace(p); }}
          />
          <div className="board-foot">
            <div>
              <SihuaNotes />
              <div className="notes sub">
                <span>群青整格 = 选中宫</span>
                <span>群青框 = 三方四正（对宫、三合）</span>
                <span>左上角标 = 命宫</span>
                {layer === 'dx' && <span><sup className="fn dx"><small>限</small></sup>大限四化 · 格内「大命」等为大限宫位</span>}
                {layer === 'ln' && <span><sup className="fn ln"><small>年</small></sup>流年四化（{year}）· 格内「流命」等为流年宫位</span>}
              </div>
            </div>
            <span className="hint">点任意宫查看 · 第 <span className="num">{pad2(palaceFolio(palace.name))}</span> 页</span>
          </div>
        </section>

        <div className="gut" aria-hidden="true" />

        <aside className="right" aria-label={`${title}明细`}>
          <div className="rp-h">
            <h2>{title} · {ganZhi(palace)}</h2>
            <span className="folio">{pad2(palaceFolio(palace.name))}</span>
          </div>
          <div className="rp-sub">
            {PALACE_ROLES[title] ?? ''}
            {palace.daXianAge && <>　大限 <b className="num">{palace.daXianAge[0]}—{palace.daXianAge[1]}</b></>}
            {palace.isMingGong && palace.isShenGong ? '　命身同宫' : palace.isShenGong ? '　身宫' : ''}
            {layerFull && <>　<b className="ac">{layerFull}</b></>}
          </div>

          <div className="giant">
            <div className={`stars n${Math.min(major.length, 2)}`}>
              {major.length
                ? major.map(s => <div key={s.name}>{s.name}<StarMarks star={s} info={info} /></div>)
                : <div>空宫</div>}
            </div>
            {major.length > 0 && (
              <div className="bri">{major.map(s => s.brightnessRaw ?? '—').join(' ')}<small>亮度</small></div>
            )}
          </div>
          {!major.length && palace.borrowedStars?.length ? (
            <div className="rp-aux">借对宫 <b>{palace.borrowedStars.join(' ')}</b> 安星</div>
          ) : null}
          <div className="rp-aux">
            辅星　{aux.length
              ? aux.map((s, i) => <span key={s.name}>{i > 0 ? '　' : ''}<b>{s.name}<StarMarks star={s} info={info} /></b>{s.brightnessRaw ? `（${s.brightnessRaw}）` : ''}</span>)
              : '无'}
          </div>
          <div className="rp-aux">杂曜　{minor.length ? minor.map(s => s.name).join(' ') : '无'}</div>

          <div className="sf-tbl">
            {sanFang(palace.branch).map((b, i) => {
              const q = palaceByBranch(chart, b);
              if (!q) return null;
              const qa = splitStars(q).aux;
              return (
                <button type="button" key={b} className="sf-row" onClick={() => pickFromList(b)}>
                  <span className={i === 0 ? 'k self' : 'k'}>{roles[i]}</span>
                  <span>
                    <span className="p"><b>{palaceTitle(q.name)}</b>{ganZhi(q)}</span>
                    <span className="s"><StarLine palace={q} info={info} /></span>
                    {qa.length > 0 && (
                      <span className="a">
                        {qa.map((s, j) => <span key={s.name}>{j > 0 ? ' · ' : ''}{s.name}<StarMarks star={s} info={info} /></span>)}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <Link className="rp-link" href={palaceHref}>读{title}专题 →</Link>

          <div className="ruler-wrap">
            <div className="ruler-h">
              <span>大限标尺 · 岁</span>
              {currentDx
                ? <span>当前 <b>{currentDx.startAge}—{currentDx.endAge}</b> {palaceTitle(currentDx.palaceName)}</span>
                : <span>尚在童限 · {chart.daXians[0]?.startAge ?? ''} 岁起运</span>}
            </div>
            <div className="ruler">
              <div className="ruler-line" />
              <div className="ruler-ticks">
                {chart.daXians.map((d, i) => (
                  <button
                    type="button"
                    key={d.startAge}
                    className={['t', i === chart.currentDaXianIndex && 'cur', d.palaceBranch === sel && 'selr'].filter(Boolean).join(' ')}
                    aria-label={`${d.startAge}—${d.endAge} 岁 ${palaceTitle(d.palaceName)}`}
                    onClick={() => pickFromList(d.palaceBranch)}
                  >
                    <span>{d.startAge}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      <section className="ai-sec" aria-label="AI 解读">
        <div className="sec-h"><h2>AI 解读</h2><span className="folio">{pad2(13)}</span></div>
        <InsightPanel chart={chart} selectedPalace={askedPalace} />
      </section>
    </>
  );
}
