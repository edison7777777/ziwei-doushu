import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import Masthead from '@/components/f3/Masthead';
import Colophon from '@/components/f3/Colophon';
import { Fn } from '@/components/f3/Fn';
import { chartFromQuery, firstParam } from '@/lib/ziwei/chart-from-query';
import { detectPatterns, type Pattern } from '@/lib/ziwei/patterns';
import { STAR_DESCRIPTIONS, STEMS } from '@/lib/ziwei/constants';
import { STAR_DETAIL } from '@/lib/ziwei/star-detail';
import {
  BRIGHTNESS_ORDER, PALACE_ROLES, SIHUA_LIST, ganZhi, genderZao, palaceByBranch, palaceFolio,
  palaceTitle, pad2, sanFang, sihuaStarsByStem, splitStars,
} from '@/lib/ziwei/display';
import type { Palace, Star, ZiweiChart } from '@/lib/ziwei/types';

export const metadata: Metadata = {
  title: '宫位专题 · 紫微斗数',
  robots: { index: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

const LEVEL_LABEL: Record<Pattern['level'], string> = { excellent: '上格', good: '吉', neutral: '中', caution: '慎' };
const LEVEL_RANK: Record<Pattern['level'], number> = { excellent: 0, good: 1, neutral: 2, caution: 3 };

/** 从格局描述里取一句原文引文；取不到返回 null（不自行编写引文） */
function quoteFromPattern(p: Pattern): { q: string; cite: string } | null {
  const m1 = p.description.match(/〈(.+?)〉：「(.+?)」/);
  if (m1) return { q: m1[2], cite: `《${m1[1]}》` };
  const m2 = p.description.match(/^原书第\d+条：「(.+)」/);
  if (m2) return { q: m2[1].replace(/[」」]+$/, ''), cite: p.source ?? '' };
  const m3 = p.description.match(/[「“"]([^」”"]{4,30})[」”"]/);
  if (m3 && p.source) return { q: m3[1], cite: p.source };
  return null;
}

function quoteFromStar(star: string): { q: string; cite: string } | null {
  const c = STAR_DETAIL[star]?.classical;
  const m = c?.match(/「(.+?)」/);
  return m ? { q: m[1], cite: '古诀' } : null;
}

function brightnessNote(b?: string): string {
  if (!b) return '亮度未标';
  const i = (BRIGHTNESS_ORDER as readonly string[]).indexOf(b);
  return i >= 0 ? `亮度 · 7 档中第 ${i + 1} 档` : '亮度 · 流派额外档位';
}

function starWithMarks(s: Star) {
  return <>{s.name}<Fn h={s.siHua} /></>;
}

function majorLine(p: Palace): string {
  const { major } = splitStars(p);
  return major.length ? major.map(s => s.name).join('') : `空宫${p.borrowedStars?.length ? `（借${p.borrowedStars.join('')}）` : ''}`;
}

/** 导语：只用本盘数据拼出的事实陈述，不写断语 */
function leadText(chart: ZiweiChart, palace: Palace): string {
  const { major, aux } = splitStars(palace);
  const title = palaceTitle(palace.name);
  const [, opp, a, b] = sanFang(palace.branch).map(x => palaceByBranch(chart, x)!);
  const head = major.length === 0
    ? `${title}${ganZhi(palace)}无主星${palace.borrowedStars?.length ? `，借对宫${palace.borrowedStars.join('、')}安星` : ''}`
    : `${major.map(s => `${s.name}${s.brightnessRaw ?? ''}`).join('、')}${major.length > 1 ? '同' : '独'}坐${title}${ganZhi(palace)}`;
  const auxText = aux.length ? `，辅星${aux.map(s => s.name).join('、')}同宫` : '';
  const sf = `；对宫${palaceTitle(opp.name)}${majorLine(opp)}，三合${palaceTitle(a.name)}${majorLine(a)}、${palaceTitle(b.name)}${majorLine(b)}`;
  const hua = sihuaStarsByStem(palace.stem);
  const flights = SIHUA_LIST.map(h => {
    const at = chart.palaces.find(p => p.stars.some(s => s.name === hua[h]));
    return `${hua[h]}化${h}${at ? `入${palaceTitle(at.name)}` : ''}`;
  }).join('、');
  return `${head}${auxText}${sf}。宫干${STEMS[palace.stem]}：${flights}。`;
}

const TOPIC_KEYS: { k: string; field?: 'niHaixia' | 'relationship' | 'career' | 'wealth' | 'health' }[] = [
  { k: '命格', field: 'niHaixia' },
  { k: '感情', field: 'relationship' },
  { k: '事业', field: 'career' },
  { k: '财运', field: 'wealth' },
  { k: '健康', field: 'health' },
  { k: '性格' },
];

/**
 * 宫位专题页：把一宫排成杂志专题——巨字主星、亮度、引文、导语、三方四正、六个面向、星曜与格局、脚注。
 * 全部数据来自 generateChart() 与仓库已有的格局库、星曜资料；仓库没有的内容明确标为占位。
 */
export default async function PalacePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const result = chartFromQuery(params);
  if (!result) redirect('/chart');
  const { chart, form, query } = result;

  const bRaw = Number(firstParam(params.b));
  const branch = Number.isInteger(bRaw) && bRaw >= 0 && bRaw < 12 ? bRaw : chart.mingGongBranch;
  const palace = palaceByBranch(chart, branch)!;
  const title = palaceTitle(palace.name);
  const { major, aux, minor } = splitStars(palace);
  const patterns = detectPatterns(chart);
  const mine = patterns
    .filter(p => p.palaces.some(n => palaceTitle(n) === title))
    .sort((x, y) => LEVEL_RANK[x.level] - LEVEL_RANK[y.level]);

  const subjectStars = major.length ? major.map(s => s.name) : (palace.borrowedStars ?? []);
  const lead = subjectStars[0];
  const quoteFromPat = mine.map(p => ({ p, q: quoteFromPattern(p) })).find(x => x.q);
  const quote = quoteFromPat?.q ?? (lead ? quoteFromStar(lead) : null);
  const quoteSrc = quoteFromPat
    ? { file: 'lib/ziwei/patterns.ts', what: `格局「${quoteFromPat.p.name}」，${quoteFromPat.p.source ?? ''}` }
    : quote ? { file: 'lib/ziwei/star-detail.ts', what: `${lead}条 classical 字段` } : null;
  const detail = lead ? STAR_DETAIL[lead] : undefined;
  const desc = lead ? STAR_DESCRIPTIONS[lead] : undefined;
  const folio = pad2(palaceFolio(palace.name));
  const hua = sihuaStarsByStem(palace.stem);
  const backHref = `/chart?${query}&b=${branch}`;
  const n = Math.min(major.length, 2);

  return (
    <div className="f3">
      <Masthead active="chart" />
      <main className="wrap">
        <div className="feature-top">
          <Link href={backHref}>← 回到命盘</Link>
          <span>专题 · 第 <span className="num">{folio}</span> 期 · {form.name ? `${form.name} ` : ''}{genderZao(form.gender)}</span>
        </div>
        <div className="feature-h">
          <h1>{title} · {ganZhi(palace)}</h1>
          <div className="meta">
            {palace.daXianAge && <>大限 <b>{palace.daXianAge[0]}—{palace.daXianAge[1]}</b></>}
            {palace.isMingGong && palace.isShenGong ? '　命身同宫' : palace.isShenGong ? '　身宫' : ''}
            <br />{PALACE_ROLES[title] ?? ''}
          </div>
        </div>

        <section className="opener">
          <div className={`qi n${n}`} aria-label={major.length ? major.map(s => s.name).join('、') : '空宫'}>
            {major.length ? major.map(s => <div key={s.name}>{starWithMarks(s)}</div>) : '空宫'}
            {!major.length && palace.borrowedStars?.length ? <span className="bq">借对宫 {palace.borrowedStars.join(' ')} 安星</span> : null}
          </div>
          <div className="side">
            {major.length > 0 && (
              <div className="miao">
                {major.map(s => s.brightnessRaw ?? '—').join(' ')}
                <small>{major.length === 1 ? brightnessNote(major[0].brightnessRaw) : '亮度'}</small>
              </div>
            )}
            <div className="nature">
              {desc ? `${desc.keywords} · 五行属${desc.element} · ${desc.nature}` : '无主星'}
              {'　'}{major.length > 1 ? `${major.map(s => s.name).join('、')}同宫` : major.length ? '独坐' : ''}
              {aux.length ? `，辅星${aux.map(s => `${s.name}${s.brightnessRaw ? `（${s.brightnessRaw}）` : ''}`).join('、')}同宫` : ''}
            </div>
            {quote ? (
              <div className="quote">
                <q>{quote.q}<sup className="fn">5</sup></q>
                <cite>——{quote.cite}</cite>
                {quoteFromPat && <p>{quoteFromPat.p.description}</p>}
              </div>
            ) : (
              <div className="quote none">
                <p><span className="tag-sample">占位</span>　仓库暂未收录与本宫星曜直接对应的古籍引文。</p>
              </div>
            )}
          </div>
        </section>

        <section className="lead">
          <div className="lb">导语 · 据本盘数据排出</div>
          <p>{leadText(chart, palace)}</p>
        </section>

        <div className="sec-h"><h2>三方四正</h2><span className="folio">02</span></div>
        <div className="sf3">
          {sanFang(branch).slice(1).map((b, i) => {
            const q = palaceByBranch(chart, b)!;
            const s = splitStars(q);
            const pats = patterns.filter(p => p.palaces.some(x => palaceTitle(x) === palaceTitle(q.name)));
            return (
              <a key={b} href={`/chart/palace?${query}&b=${b}`}>
                <div className="role">{['对宫', '三合', '三合'][i]}</div>
                <div className="nm">{palaceTitle(q.name)}<small>{ganZhi(q)}</small></div>
                <div className={s.major.length ? 'st' : 'st none'}>
                  {s.major.length ? s.major.map(x => <span key={x.name}>{starWithMarks(x)}</span>) : majorLine(q)}
                </div>
                <div className="sx">
                  {s.major.map(x => `${x.name}（${x.brightnessRaw ?? '—'}）`).join(' ')}
                  {s.aux.length ? <> · {s.aux.map((x, j) => <span key={x.name}>{j ? ' ' : ''}{starWithMarks(x)}</span>)}</> : null}
                </div>
                {pats.length > 0 && <div className="note">本宫涉及格局：{pats.map(p => p.name).join('、')}</div>}
              </a>
            );
          })}
        </div>

        <div className="sec-h">
          <h2>六个面向 <span className="tag-sample" style={{ letterSpacing: '.08em' }}>主星通论</span></h2>
          <span className="folio">03</span>
        </div>
        {lead ? (
          <div className="topics">
            {TOPIC_KEYS.map((t, i) => {
              const text = t.field ? detail?.[t.field] : undefined;
              return (
                <article className="topic" key={t.k}>
                  <h3><span className="n">{pad2(i + 1)}</span>{t.k}{!text && <span className="tag-sample">占位</span>}</h3>
                  {text
                    ? <p>{text}<sup className="fn" style={{ color: 'var(--accent)' }}>6</sup></p>
                    : <p className="ph">仓库暂无「{lead}」的{t.k}专论；{desc ? `可参考星性关键词：${desc.keywords}。` : ''}</p>}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="topic"><span className="tag-sample">占位</span>　本宫无主星且无可借之星，仓库暂无可用的星性资料。</p>
        )}

        <div className="sec-h"><h2>本宫星曜与格局</h2><span className="folio">04</span></div>
        <div className="facts">
          <div>
            <small>主星</small>
            <b>{major.length ? major.map(s => `${s.name}（${s.brightnessRaw ?? '—'}）`).join(' ') : '无'}</b>
            {detail && <span>宜：{detail.bestPalace}　忌：{detail.worstPalace}</span>}
          </div>
          <div>
            <small>辅星</small>
            <b>{aux.length ? aux.map((s, i) => <span key={s.name}>{i ? ' ' : ''}{starWithMarks(s)}{s.brightnessRaw ? `（${s.brightnessRaw}）` : ''}</span>) : '无'}</b>
          </div>
          <div>
            <small>杂曜</small>
            <b className="sm">{minor.length ? minor.map(s => s.name).join(' ') : '无'}</b>
          </div>
          <div>
            <small>宫干四化 · {STEMS[palace.stem]}</small>
            <b>{SIHUA_LIST.map(h => <span key={h}>{hua[h]}<Fn h={h} /> </span>)}</b>
            <span>
              {SIHUA_LIST.map(h => {
                const at = chart.palaces.find(p => p.stars.some(s => s.name === hua[h]));
                return at ? `${hua[h]}在${palaceTitle(at.name)}` : '';
              }).filter(Boolean).join('，')}
            </span>
          </div>
        </div>
        {patterns.length > 0 ? (
          <>
            <div className="pat-list" aria-label="本盘格局（群青为涉及本宫者）">
              {patterns.map(p => (
                <span key={p.name} className={mine.includes(p) ? 'on' : undefined}>{p.name}<small>{LEVEL_LABEL[p.level]}</small></span>
              ))}
            </div>
            {mine.length > 0 && (
              <ul className="pat-desc">
                {mine.map(p => (
                  <li key={p.name}><b>{p.name}</b>{p.description}{p.source && <cite>{p.source}</cite>}</li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="topic" style={{ marginTop: 14 }}>本盘未判出格局。</p>
        )}

        <section className="footnotes">
          <ol>
            <li><sup className="fn">1–4</sup>化禄、化权、化科、化忌，写作脚注上标。</li>
            <li>
              <sup className="fn">5</sup>
              {quoteSrc
                ? <>引文取自本仓库 <code>{quoteSrc.file}</code>（{quoteSrc.what}），未另行增补。</>
                : '本宫无引文。'}
            </li>
            <li><sup className="fn">6</sup>六个面向取自本仓库 <code>lib/ziwei/star-detail.ts</code> 的主星通论，为星性泛论，非针对本宫的断语；逐宫断语库不在开源范围，缺项标为「占位」。</li>
            <li>格局判定见 <code>lib/ziwei/patterns.ts</code>；命盘由 <code>lib/ziwei/algorithm.ts</code> 按你的输入实算。</li>
          </ol>
          <div className="folio-big">{folio}</div>
        </section>
      </main>
      <Colophon />
    </div>
  );
}
