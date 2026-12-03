/**
 * 个人命书 PDF —— F3 杂志活字排版（纸白、纯黑、群青唯一强调色、超大字号对比、页码与脚注）
 *
 * 结构：封面「你的命盘·第 01 期」→ 目录（带页码）→ 命盘总览 → 格局 → 十二宫跨页（左页大字、右页正文，
 * 左页总落在偶数页）→ 当前大限 → 2027 流年（已解锁才收录）→ 封底
 *
 * 目录页码与跨页奇偶靠两遍渲染：第一遍记录各节起始页，第二遍填目录、在需要处插留白页。
 */
import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import type { MingshuFacts, PalaceFact } from '../mingshu-facts';
import type { LiunianReport, MingshuContent, PatternBrief } from '../types';
import { LUNAR_MONTH_NAMES } from '../liunian-2027';

export const C = {
  paper: '#F3F0E8',
  paper2: '#EAE6DB',
  ink: '#0A0A0A',
  ink2: '#3A3A38',
  ink3: '#67655E',
  rule: '#0A0A0A',
  ruleSoft: '#CFCCC4',
  blue: '#1B3FA6',
  onBlue: '#FFFFFF',
};
export const SERIF = 'NotoSerifSC';
export const NUM = 'BodoniModa';

export interface MingshuDocData {
  name: string;
  genderLabel: string;
  solarText: string;
  issueDate: string;
  facts: MingshuFacts;
  patterns: PatternBrief[];
  content: MingshuContent;
  liunian: LiunianReport | null;
  /** 有字形缺失被替换时为 true（封底注明） */
  glyphReplaced: boolean;
}

export interface Layout {
  /** 各节起始页（上一遍渲染的结果，供目录显示） */
  pages: Record<string, number>;
  /** 本遍渲染时写入的起始页 */
  record: Record<string, number>;
  /** 需要在其前插入留白页的跨页 id */
  fillers: Set<string>;
}

const s = StyleSheet.create({
  page: { backgroundColor: C.paper, color: C.ink, fontFamily: SERIF, fontSize: 10.5, lineHeight: 1.75, paddingTop: 54, paddingBottom: 64, paddingHorizontal: 50 },
  runHead: { position: 'absolute', top: 22, left: 50, right: 50, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8, color: C.ink3, borderBottomWidth: 0.6, borderBottomColor: C.ink, paddingBottom: 5 },
  footRule: { position: 'absolute', top: 796, left: 50, right: 50, height: 0.6, backgroundColor: C.ink },
  footNote: { position: 'absolute', top: 804, left: 50, width: 400, fontSize: 7.5, lineHeight: 1.5, color: C.ink3 },
  folio: { position: 'absolute', top: 802, right: 50, fontFamily: NUM, fontSize: 20, lineHeight: 1 },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderTopWidth: 1.5, borderTopColor: C.rule, paddingTop: 10, marginBottom: 18 },
  secKicker: { fontSize: 9, fontWeight: 900, letterSpacing: 2 },
  secNo: { fontFamily: NUM, fontSize: 26, lineHeight: 1 },
  h1: { fontSize: 40, fontWeight: 900, lineHeight: 1.15, marginBottom: 14 },
  h2: { fontSize: 22, fontWeight: 900, lineHeight: 1.3, marginBottom: 10 },
  p: { fontSize: 10.5, lineHeight: 1.8, color: C.ink2, marginBottom: 9, textAlign: 'justify' },
  lead: { fontSize: 13.5, fontWeight: 900, lineHeight: 1.65, color: C.ink, marginBottom: 14 },
  small: { fontSize: 8, color: C.ink3 },
  tag: { fontSize: 7.5, borderWidth: 0.8, borderColor: C.ink, paddingHorizontal: 4, paddingVertical: 1, marginLeft: 6 },
});

/** 让第一遍渲染记录某节起始页 */
function Mark({ id, layout }: { id: string; layout: Layout }) {
  return (
    <Text
      style={{ fontSize: 1, color: C.paper, height: 1 }}
      render={({ pageNumber }) => {
        if (!(id in layout.record) || pageNumber < layout.record[id]) layout.record[id] = pageNumber;
        return ' ';
      }}
    />
  );
}

function RunningChrome({ data, note }: { data: MingshuDocData; note?: string }) {
  return (
    <>
      <View style={s.runHead} fixed>
        <Text>你的命盘 · 第 01 期{data.name ? ` · ${data.name}` : ''}</Text>
        <Text>紫微斗数 · 个人命书</Text>
      </View>
      {/* 页脚：线 + 脚注 + 页码各自绝对定位（放进同一个 View 时脚注会被 react-pdf 丢掉） */}
      <View style={s.footRule} fixed />
      <Text style={s.footNote} fixed>{note ?? '1 化禄　2 化权　3 化科　4 化忌　·　本书由排盘引擎计算 + AI 撰写，仅供参考，不构成医疗、投资、法律建议。'}</Text>
      <Text style={s.folio} fixed render={({ pageNumber }) => String(pageNumber).padStart(2, '0')} />
    </>
  );
}

function SecHead({ kicker, no }: { kicker: string; no: string }) {
  return (
    <View style={s.secHead}>
      <Text style={s.secKicker}>{kicker}</Text>
      <Text style={s.secNo}>{no}</Text>
    </View>
  );
}

const HUA_NO: Record<string, string> = { 禄: '1', 权: '2', 科: '3', 忌: '4' };

/** 脚注上标：内嵌中文字库没有 ¹²³⁴，用 Bodoni 小号数字代替 */
function Sup({ n, color = C.blue, size = 6.5 }: { n: string; color?: string; size?: number }) {
  return <Text style={{ fontFamily: NUM, fontSize: size, color }}>{n}</Text>;
}

function HuaLegend({ color = C.ink3 }: { color?: string }) {
  return (
    <Text style={{ fontSize: 7.5, color }}>
      <Sup n="1" color={color} />化禄 <Sup n="2" color={color} />化权 <Sup n="3" color={color} />化科 <Sup n="4" color={color} />化忌
    </Text>
  );
}

// ───────── 封面 ─────────
function Cover({ data, toc }: { data: MingshuDocData; toc: TocItem[] }) {
  const ming = data.facts.palaces[0];
  const hero = ming.majors.map(m => m.name).join('') || '空宫';
  const heroSize = hero.length <= 2 ? 128 : hero.length <= 4 ? 84 : 64;
  return (
    <Page size="A4" style={[s.page, { paddingTop: 36, paddingBottom: 36 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: C.rule, paddingBottom: 8 }}>
        <Text style={{ fontSize: 20, fontWeight: 900, letterSpacing: 1 }}>紫微斗数</Text>
        <Text style={{ fontSize: 8.5, color: C.ink2 }}>个人命书 · {data.issueDate}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, fontSize: 8.5, color: C.ink2 }}>
        <Text>专题 · 第 01 期</Text>
        <Text>{data.genderLabel}　{data.solarText}</Text>
      </View>

      <Text style={{ fontSize: 58, fontWeight: 900, lineHeight: 1.1, marginTop: 26 }}>你的命盘</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        <View style={{ width: 46, height: 1.5, backgroundColor: C.ink }} />
        <Text style={{ fontSize: 17, fontWeight: 900, marginHorizontal: 12, letterSpacing: 3 }}>第 01 期</Text>
        <View style={{ width: 46, height: 1.5, backgroundColor: C.ink }} />
      </View>
      {data.name ? <Text style={{ fontSize: 15, fontWeight: 900, marginTop: 16 }}>{data.name}</Text> : null}
      <Text style={{ fontSize: 9.5, color: C.ink2, marginTop: data.name ? 4 : 16 }}>{data.facts.lunarText}　{data.facts.wuxingJuName}　命主{data.facts.mingZhu} · 身主{data.facts.shenZhu}</Text>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 26, borderTopWidth: 1.5, borderTopColor: C.rule, paddingTop: 12 }}>
        <View style={{ flexGrow: 1 }}>
          <Text style={{ fontSize: 9, color: C.ink3 }}>命宫 · {ming.ganzhi}</Text>
          <Text style={{ fontSize: heroSize, fontWeight: 900, lineHeight: 1.25, color: C.ink }}>{hero}</Text>
          <Text style={{ fontSize: 9.5, color: C.ink2, marginTop: 14 }}>{ming.majorsText}</Text>
        </View>
      </View>

      <View style={{ marginTop: 'auto' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View style={{ width: 280 }}>
            <Text style={{ fontSize: 9, fontWeight: 900, letterSpacing: 2, marginBottom: 6 }}>本期</Text>
            {toc.filter(t => t.no).map(t => (
              <View key={t.no} style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: C.ruleSoft, paddingVertical: 2.5 }}>
                <Text style={{ fontSize: 9.5 }}>{t.title}</Text>
                <Text style={{ fontFamily: NUM, fontSize: 10 }}>{t.page ? String(t.page).padStart(2, '0') : '··'}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontFamily: NUM, fontSize: 150, lineHeight: 1.15, color: C.ink }}>01</Text>
        </View>
        <View style={{ borderTopWidth: 1.5, borderTopColor: C.rule, marginTop: 14, paddingTop: 6, flexDirection: 'row', justifyContent: 'space-between' }}>
          <HuaLegend />
          <Text style={{ fontSize: 7.5, color: C.ink3 }}>排盘：开源紫微斗数引擎 · 正文：AI 撰写，仅供参考</Text>
        </View>
      </View>
    </Page>
  );
}

// ───────── 目录 ─────────
export interface TocItem { id: string; no: string; title: string; sub?: string; page?: number }

function Toc({ data, toc, layout }: { data: MingshuDocData; toc: TocItem[]; layout: Layout }) {
  return (
    <Page size="A4" style={s.page}>
      <RunningChrome data={data} />
      <Mark id="toc" layout={layout} />
      <Text style={[s.h1, { fontSize: 64, marginBottom: 4 }]}>目录</Text>
      <Text style={[s.small, { marginBottom: 22 }]}>CONTENTS · 页码见右</Text>
      {toc.map((t, i) => (
        <View key={`${t.id}-${i}`} style={{ flexDirection: 'row', alignItems: 'baseline', borderTopWidth: t.no ? 1.2 : 0.5, borderTopColor: t.no ? C.rule : C.ruleSoft, paddingVertical: t.no ? 7 : 4 }}>
          <Text style={{ width: 40, fontFamily: NUM, fontSize: t.no ? 16 : 10, color: t.no ? C.blue : C.ink3 }}>{t.no}</Text>
          <View style={{ flexGrow: 1, flexDirection: 'row', alignItems: 'baseline' }}>
            <Text style={{ fontSize: t.no ? 14 : 10.5, fontWeight: t.no ? 900 : 400 }}>{t.title}</Text>
            {t.sub ? <Text style={{ fontSize: 8.5, color: C.ink3, marginLeft: 8 }}>{t.sub}</Text> : null}
          </View>
          <Text style={{ fontFamily: NUM, fontSize: t.no ? 18 : 11 }}>{t.page ? String(t.page).padStart(2, '0') : '··'}</Text>
        </View>
      ))}
    </Page>
  );
}

// ───────── 命盘总览（含小方盘） ─────────
const BOARD_POS: Record<number, [number, number]> = {
  5: [0, 0], 6: [0, 1], 7: [0, 2], 8: [0, 3],
  4: [1, 0], 9: [1, 3],
  3: [2, 0], 10: [2, 3],
  2: [3, 0], 1: [3, 1], 0: [3, 2], 11: [3, 3],
};

function MiniBoard({ facts }: { facts: MingshuFacts }) {
  const cellW = 120, cellH = 62;
  const cells = facts.palaces.map(p => {
    const [r, c] = BOARD_POS[p.branch];
    const isMing = p.role === '命宫';
    return (
      <View key={p.branch} style={{ position: 'absolute', top: r * cellH, left: c * cellW, width: cellW, height: cellH, borderRightWidth: 0.8, borderBottomWidth: 0.8, borderColor: C.ink, padding: 4, backgroundColor: isMing ? C.blue : undefined, color: isMing ? C.onBlue : C.ink }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 7.5, fontWeight: 900 }}>{p.role}{p.isShenGong ? '·身' : ''}</Text>
          <Text style={{ fontSize: 7, color: isMing ? C.onBlue : C.ink3 }}>{p.ganzhi}</Text>
        </View>
        <Text style={{ fontSize: 13, fontWeight: 900, lineHeight: 1.2, marginTop: 2 }}>
          {p.majors.length ? p.majors.map((m, i) => (
            <Text key={i}>{i ? ' ' : ''}{m.name}{m.siHua ? <Sup n={HUA_NO[m.siHua]} color={isMing ? C.onBlue : C.blue} size={7} /> : null}</Text>
          )) : '—'}
        </Text>
        <Text style={{ fontSize: 6.5, color: isMing ? C.onBlue : C.ink3, marginTop: 'auto' }}>
          {p.daXianAge ? `${p.daXianAge[0]}–${p.daXianAge[1]}` : ''}
        </Text>
      </View>
    );
  });
  return (
    <View style={{ width: cellW * 4 + 0.8, height: cellH * 4 + 0.8, position: 'relative', borderTopWidth: 0.8, borderLeftWidth: 0.8, borderColor: C.ink, marginBottom: 18 }}>
      {cells}
      <View style={{ position: 'absolute', top: cellH, left: cellW, width: cellW * 2, height: cellH * 2, justifyContent: 'center', alignItems: 'center', borderRightWidth: 0.8, borderBottomWidth: 0.8, borderColor: C.ink }}>
        <Text style={{ fontSize: 9, color: C.ink3 }}>{facts.yinYangGender}　{facts.wuxingJuName}</Text>
        <Text style={{ fontSize: 15, fontWeight: 900, marginTop: 3 }}>命主{facts.mingZhu} · 身主{facts.shenZhu}</Text>
        <Text style={{ fontSize: 8, color: C.ink3, marginTop: 3 }}>{facts.lunarText}</Text>
      </View>
    </View>
  );
}

function Overview({ data, layout }: { data: MingshuDocData; layout: Layout }) {
  const [first, ...rest] = data.content.summary;
  return (
    <Page size="A4" style={s.page} wrap>
      <RunningChrome data={data} />
      <Mark id="overview" layout={layout} />
      <SecHead kicker="命盘总览" no="01" />
      <MiniBoard facts={data.facts} />
      <Text style={s.lead}>{first}</Text>
      {rest.map((p, i) => <Text key={i} style={s.p}>{p}</Text>)}
    </Page>
  );
}

const LEVEL_LABEL: Record<PatternBrief['level'], string> = { excellent: '上格', good: '吉', neutral: '中', caution: '慎' };

function Patterns({ data, layout }: { data: MingshuDocData; layout: Layout }) {
  return (
    <Page size="A4" style={s.page} wrap>
      <RunningChrome data={data} note="格局判定来自本仓库格局库 lib/ziwei/patterns*.ts；出处为格局库所注古籍篇目，正文不引古籍原文。" />
      <Mark id="patterns" layout={layout} />
      <SecHead kicker="格局" no="02" />
      <Text style={s.h1}>{data.patterns.length ? `本盘 ${data.patterns.length} 格` : '无典型格局'}</Text>
      {data.content.patternsNote ? <Text style={s.lead}>{data.content.patternsNote}</Text> : null}
      {data.patterns.map((p, i) => (
        <View key={i} wrap={false} style={{ borderTopWidth: 0.6, borderTopColor: C.ink, paddingTop: 8, paddingBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: 900, color: p.level === 'excellent' ? C.blue : C.ink }}>{p.name}</Text>
            <Text style={[s.tag, p.level === 'excellent' ? { backgroundColor: C.blue, color: C.onBlue, borderColor: C.blue } : {}]}>{LEVEL_LABEL[p.level]}</Text>
          </View>
          <Text style={[s.p, { marginTop: 3, marginBottom: 2 }]}>{p.description}</Text>
          {p.source ? <Text style={s.small}>出处：{p.source}</Text> : null}
        </View>
      ))}
    </Page>
  );
}

// ───────── 十二宫跨页 ─────────
function PalaceSpread({ data, p, idx, layout }: { data: MingshuDocData; p: PalaceFact; idx: number; layout: Layout }) {
  const c = data.content.palaces.find(x => x.role === p.role);
  const names = p.majors.length ? p.majors : p.borrowed.map(n => ({ name: n, brightness: undefined, siHua: undefined }));
  const big = names.length >= 2 ? 104 : 150;
  const id = `palace-${idx}`;
  return (
    <>
      {layout.fillers.has(id) ? <BlankPage data={data} /> : null}
      {/* 左页：大字 */}
      <Page size="A4" style={s.page}>
        <RunningChrome data={data} note={p.majors.length ? '亮度依全书派亮度表；上标为生年四化。' : '本宫无主星，借对宫主星论（借星安宫）。'} />
        <Mark id={id} layout={layout} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: C.rule, paddingBottom: 8 }}>
          <Text style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.1 }}>{p.role} · {p.ganzhi}</Text>
          <Text style={{ fontFamily: NUM, fontSize: 30, lineHeight: 1, color: C.blue }}>{String(idx + 1).padStart(2, '0')}</Text>
        </View>
        <View style={{ flexGrow: 1, justifyContent: 'center' }}>
          {!p.majors.length ? <Text style={{ fontSize: 12, color: C.ink3, marginBottom: 6 }}>空宫 · 借对宫</Text> : null}
          {names.map((m, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <Text style={{ fontSize: big, fontWeight: 900, lineHeight: 1.08, color: p.majors.length ? C.ink : C.ink3 }}>{m.name}</Text>
              <View style={{ marginLeft: 8, marginTop: big * 0.18 }}>
                {m.brightness ? <Text style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.2 }}>{m.brightness}</Text> : null}
                {m.siHua ? <Text style={{ fontSize: 14, fontWeight: 900, color: C.blue, marginTop: 6, lineHeight: 1.2 }}>化{m.siHua}<Sup n={HUA_NO[m.siHua]} size={9} /></Text> : null}
              </View>
            </View>
          ))}
        </View>
        <View style={{ borderTopWidth: 0.6, borderTopColor: C.ink, paddingTop: 8, flexDirection: 'row', gap: 18 }}>
          <Fact label="大限" value={p.daXianAge ? `${p.daXianAge[0]}—${p.daXianAge[1]} 岁` : '—'} />
          <Fact label="吉星" value={p.lucky.join(' ') || '—'} />
          <Fact label="煞星" value={p.sha.join(' ') || '—'} />
          {p.isShenGong ? <Fact label="身宫" value="身宫在此" /> : null}
        </View>
      </Page>
      {/* 右页：正文 */}
      <Page size="A4" style={s.page} wrap>
        <RunningChrome data={data} note={p.selfSihua.length ? `宫干自化：${p.selfSihua.join('、')}。` : undefined} />
        <Text style={[s.small, { letterSpacing: 2, marginBottom: 6 }]}>{p.role} · 解读</Text>
        <Text style={[s.h2, { fontSize: 24 }]}>{c?.title ?? p.role}</Text>
        <View style={{ flexDirection: 'row', marginBottom: 12 }}>
          <Text style={{ fontSize: 46, fontWeight: 900, color: C.blue, lineHeight: 1, marginRight: 8 }}>{(c?.text ?? '').slice(0, 1)}</Text>
          <Text style={[s.p, { flex: 1, fontSize: 11.5, color: C.ink, lineHeight: 1.85 }]}>{(c?.text ?? '').slice(1)}</Text>
        </View>
        <View style={{ borderTopWidth: 1.5, borderTopColor: C.rule, paddingTop: 8, marginTop: 8 }}>
          <Text style={{ fontSize: 9, fontWeight: 900, letterSpacing: 2, marginBottom: 6 }}>本宫星曜</Text>
          <Row label="主星" value={p.majorsText} />
          <Row label="吉星" value={p.lucky.join('、') || '无'} />
          <Row label="煞星" value={p.sha.join('、') || '无'} />
          <Row label="杂曜" value={p.minor.join('、') || '无'} />
          {p.selfSihua.length ? <Row label="自化" value={p.selfSihua.join('、')} /> : null}
        </View>
      </Page>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={{ fontSize: 7.5, color: C.ink3 }}>{label}</Text>
      <Text style={{ fontSize: 11, fontWeight: 900 }}>{value}</Text>
    </View>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', borderTopWidth: 0.5, borderTopColor: C.ruleSoft, paddingVertical: 3 }}>
      <Text style={{ width: 44, fontSize: 8.5, color: C.ink3 }}>{label}</Text>
      <Text style={{ flex: 1, fontSize: 9.5 }}>{value}</Text>
    </View>
  );
}

function BlankPage({ data }: { data: MingshuDocData }) {
  return (
    <Page size="A4" style={s.page}>
      <RunningChrome data={data} />
      <View style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ fontSize: 9, color: C.ink3, letterSpacing: 4 }}>本页留白 · 以便跨页对开</Text>
      </View>
    </Page>
  );
}

// ───────── 大限 ─────────
function DaXian({ data, layout }: { data: MingshuDocData; layout: Layout }) {
  const dx = data.facts.currentDaXian;
  return (
    <Page size="A4" style={s.page} wrap>
      <RunningChrome data={data} note="大限四化取大限宫干；童限期间以本命盘论。" />
      <Mark id="daxian" layout={layout} />
      <SecHead kicker="当前大限" no="04" />
      <Text style={{ fontFamily: NUM, fontSize: 112, lineHeight: 1.25, color: C.ink }}>
        {dx.ageRange ? <>{dx.ageRange[0]}<Text style={{ fontFamily: SERIF, fontWeight: 900 }}>—</Text>{dx.ageRange[1]}</> : '00'}
      </Text>
      <Text style={{ fontSize: 10, color: C.ink3, marginTop: 6, marginBottom: 18 }}>
        {dx.ageRange ? `虚岁 · 大限命宫在本命${dx.role}（${dx.ganzhi}）· ${dx.majorsText}` : '童限'}
      </Text>
      <Text style={s.h2}>{data.content.daxian.title}</Text>
      <Text style={[s.p, { fontSize: 11.5, color: C.ink }]}>{data.content.daxian.text}</Text>
      {dx.sihua.length ? (
        <View style={{ flexDirection: 'row', marginTop: 16, borderTopWidth: 1.5, borderTopColor: C.rule, paddingTop: 10 }}>
          {dx.sihua.map(x => (
            <View key={x.hua} style={{ flex: 1 }}>
              <Text style={{ fontSize: 8, color: C.ink3 }}>大限化{x.hua}</Text>
              <Text style={{ fontSize: 20, fontWeight: 900, lineHeight: 1.5, color: x.hua === '忌' ? C.ink : C.blue }}>{x.star}<Sup n={HUA_NO[x.hua]} size={9} /></Text>
              <Text style={{ fontSize: 8.5, color: C.ink2 }}>入{x.role ?? '—'}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Page>
  );
}

// ───────── 2027 流年（已解锁才有） ─────────
function LevelChip({ level }: { level: '吉' | '平' | '凶' }) {
  const style = level === '吉'
    ? { backgroundColor: C.blue, color: C.onBlue, borderColor: C.blue }
    : level === '凶' ? { backgroundColor: C.ink, color: C.paper, borderColor: C.ink } : { color: C.ink, borderColor: C.ink };
  return <Text style={[{ fontSize: 10, fontWeight: 900, borderWidth: 0.8, width: 20, textAlign: 'center', paddingVertical: 1 }, style]}>{level}</Text>;
}

function Liunian({ data, r, layout }: { data: MingshuDocData; r: LiunianReport; layout: Layout }) {
  const f = r.facts;
  return (
    <Page size="A4" style={s.page} wrap>
      <RunningChrome data={data} note="每月吉凶由规则计算：流月四化落流月命宫三方四正、流年化忌、流月命宫煞曜与辅曜。" />
      <Mark id="liunian" layout={layout} />
      <SecHead kicker={`${r.year} ${f.ganzhi}年 · 流年报告`} no="05" />
      <Text style={{ fontFamily: NUM, fontSize: 112, lineHeight: 1.25 }}>{r.year}</Text>
      <Text style={{ fontSize: 10, color: C.ink3, marginTop: 6, marginBottom: 16 }}>{f.ganzhi}年 · 虚岁 {f.nominalAge} · 流年命宫落本命{f.yearMingNatalPalace}</Text>
      <Text style={s.lead}>{r.overview[0]}</Text>
      {r.overview.slice(1).map((p, i) => <Text key={i} style={s.p}>{p}</Text>)}

      <Text style={[s.secKicker, { marginTop: 14, marginBottom: 6, borderTopWidth: 1.5, borderTopColor: C.rule, paddingTop: 8 }]}>十二流月</Text>
      {f.months.map(m => (
        <View key={m.month} wrap={false} style={{ flexDirection: 'row', borderTopWidth: 0.5, borderTopColor: C.ruleSoft, paddingVertical: 5 }}>
          <View style={{ width: 70 }}>
            <Text style={{ fontSize: 11, fontWeight: 900 }}>{m.name}</Text>
            <Text style={{ fontSize: 7, color: C.ink3 }}>{m.solarStart.slice(5)} – {m.solarEnd.slice(5)}</Text>
          </View>
          <View style={{ width: 30 }}><LevelChip level={m.level} /></View>
          <Text style={[s.p, { flex: 1, marginBottom: 0, fontSize: 9.5 }]}>{r.months.find(x => x.month === m.month)?.text}</Text>
        </View>
      ))}

      {r.keyMonths.length ? (
        <View wrap={false} style={{ marginTop: 14, borderTopWidth: 1.5, borderTopColor: C.rule, paddingTop: 8 }}>
          <Text style={[s.secKicker, { marginBottom: 6 }]}>关键月份提醒</Text>
          {r.keyMonths.map(k => (
            <View key={k.month} style={{ flexDirection: 'row', marginBottom: 5 }}>
              <Text style={{ width: 70, fontSize: 11, fontWeight: 900, color: k.kind === 'good' ? C.blue : C.ink }}>{LUNAR_MONTH_NAMES[k.month - 1]}</Text>
              <Text style={[s.p, { flex: 1, marginBottom: 0, fontSize: 9.5 }]}>{k.text}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Text style={[s.secKicker, { marginTop: 14, marginBottom: 6, borderTopWidth: 1.5, borderTopColor: C.rule, paddingTop: 8 }]}>四个面向</Text>
      {([['事业', r.aspects.career], ['财运', r.aspects.wealth], ['感情', r.aspects.love], ['健康', r.aspects.health]] as const).map(([k, v], i) => (
        <View key={k} wrap={false} style={{ marginBottom: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: 900 }}><Text style={{ fontFamily: NUM, color: C.blue }}>{String(i + 1).padStart(2, '0')} </Text>{k}</Text>
          <Text style={[s.p, { marginBottom: 0 }]}>{v}</Text>
        </View>
      ))}
    </Page>
  );
}

// ───────── 封底 ─────────
function BackCover({ data }: { data: MingshuDocData }) {
  const notes = [
    '排盘：本站开源紫微斗数引擎（iztro 安星 + 全书派亮度 + 倪师体系四化），格局来自仓库格局库。',
    `正文：${data.content.source === 'mock' ? '示例生成（当前环境未配置 AI Key，正文为模板拼接，仅用于验收排版）' : `AI 撰写（${data.content.model ?? 'AI'}）`}。`,
    data.liunian ? `收录 ${data.liunian.year} 流年报告。` : '未收录 2027 流年报告（解锁流年报告后重新下载即可收录）。',
    data.glyphReplaced ? '个别生僻字超出内嵌字库，已以「□」代替。' : '',
    '仅供传统文化研究参考，不构成医疗、投资、法律或重大决策建议。',
  ].filter(Boolean);
  return (
    <Page size="A4" style={[s.page, { backgroundColor: C.blue, color: C.onBlue, paddingTop: 50 }]}>
      <Text style={{ fontSize: 20, fontWeight: 900 }}>紫微斗数</Text>
      <View style={{ height: 1.5, backgroundColor: C.onBlue, marginTop: 8, marginBottom: 'auto' }} />
      <Text style={{ fontSize: 46, fontWeight: 900, lineHeight: 1.15 }}>命运掌握在{'\n'}自己手中。</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 40 }}>
        <View style={{ width: 300 }}>
          {notes.map((n, i) => (
            <Text key={i} style={{ fontSize: 8, lineHeight: 1.7, color: C.onBlue, opacity: 0.9 }}>
              <Text style={{ fontFamily: NUM }}>{i + 1} </Text>{n}
            </Text>
          ))}
          <Text style={{ fontSize: 8, marginTop: 10, opacity: 0.75 }}>你的命盘 · 第 01 期 · {data.issueDate}</Text>
        </View>
        <Text style={{ fontFamily: NUM, fontSize: 130, lineHeight: 1.15 }}>01</Text>
      </View>
    </Page>
  );
}

export function buildToc(data: MingshuDocData, layout: Layout): TocItem[] {
  const items: TocItem[] = [
    { id: 'overview', no: '01', title: '命盘总览', sub: `${data.facts.wuxingJuName} · 命主${data.facts.mingZhu}` },
    { id: 'patterns', no: '02', title: '格局', sub: data.patterns.length ? data.patterns.slice(0, 3).map(p => p.name).join('、') : '无典型格局' },
    { id: 'palace-0', no: '03', title: '十二宫', sub: '各宫跨页' },
    ...data.facts.palaces.map((p, i) => ({ id: `palace-${i}`, no: '', title: `${p.role} · ${p.ganzhi}`, sub: p.majors.map(m => m.name).join(' ') || '空宫' })),
    { id: 'daxian', no: '04', title: '当前大限', sub: data.facts.currentDaXian.ageRange ? `${data.facts.currentDaXian.ageRange[0]}–${data.facts.currentDaXian.ageRange[1]} 岁` : '童限' },
  ];
  if (data.liunian) items.push({ id: 'liunian', no: '05', title: `${data.liunian.year} 丁未年流年`, sub: '十二流月 · 关键月份 · 四个面向' });
  return items.map(t => ({ ...t, page: layout.pages[t.id] }));
}

export function MingshuDocument({ data, layout }: { data: MingshuDocData; layout: Layout }) {
  const toc = buildToc(data, layout);
  return (
    <Document title={`你的命盘 · 第 01 期${data.name ? ` · ${data.name}` : ''}`} author="紫微斗数" subject="个人命书" language="zh-CN">
      <Cover data={data} toc={toc} />
      <Toc data={data} toc={toc} layout={layout} />
      <Overview data={data} layout={layout} />
      <Patterns data={data} layout={layout} />
      {data.facts.palaces.map((p, i) => <PalaceSpread key={p.branch} data={data} p={p} idx={i} layout={layout} />)}
      <DaXian data={data} layout={layout} />
      {data.liunian ? <Liunian data={data} r={data.liunian} layout={layout} /> : null}
      <BackCover data={data} />
    </Document>
  );
}
