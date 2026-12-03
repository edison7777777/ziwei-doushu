/**
 * 命书 PDF 渲染（服务端）：注册内嵌字体 → 缺字替换 → 两遍渲染（目录页码 + 跨页奇偶）
 */
import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { Font, renderToBuffer } from '@react-pdf/renderer';
import { MingshuDocument, NUM, SERIF, type Layout, type MingshuDocData } from './MingshuDocument';

const FONT_DIR = path.join(process.cwd(), 'assets', 'fonts');
let fontsReady = false;
let charset: Set<number> | null = null;

function ensureFonts(): void {
  if (fontsReady) return;
  Font.register({
    family: SERIF,
    fonts: [
      { src: path.join(FONT_DIR, 'NotoSerifSC-Regular.subset.ttf'), fontWeight: 400 },
      { src: path.join(FONT_DIR, 'NotoSerifSC-Black.subset.ttf'), fontWeight: 900 },
    ],
  });
  Font.register({ family: NUM, src: path.join(FONT_DIR, 'BodoniModa-Black.subset.ttf'), fontWeight: 900 });
  // 中文逐字可断行、不插连字符；收尾标点不落行首（见 cjkSegments）；拉丁词保持整体
  Font.registerHyphenationCallback(word => (CJK_RE.test(word) ? cjkSegments(word) : [word]));
  fontsReady = true;
}

const CJK_RE = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/;
const NO_LINE_START = '，。、；：？！）」』》〉】”’…—·%,.;:?!)';
const NO_LINE_END = '（「『《〈【“‘(';

/** 把中文切成可断行的最小片段：收尾标点粘前一字，开头标点粘后一字 */
export function cjkSegments(word: string): string[] {
  const out: string[] = [];
  for (const ch of Array.from(word)) {
    const last = out[out.length - 1];
    if (last !== undefined && (NO_LINE_START.includes(ch) || NO_LINE_END.includes(last.slice(-1)))) out[out.length - 1] = last + ch;
    else out.push(ch);
  }
  return out;
}

function getCharset(): Set<number> {
  if (!charset) {
    const txt = readFileSync(path.join(FONT_DIR, 'NotoSerifSC.charset.txt'), 'utf8');
    charset = new Set(Array.from(txt).map(c => c.codePointAt(0) ?? 0));
    for (const c of '\n\t') charset.add(c.codePointAt(0) ?? 0);
  }
  return charset;
}

/** 把字库外的字符替换成「□」；返回是否有替换 */
export function sanitizeDeep<T>(value: T, cs: Set<number>, flag: { replaced: boolean }): T {
  if (typeof value === 'string') {
    let out = '';
    for (const ch of value) {
      const cp = ch.codePointAt(0) ?? 0;
      if (cs.has(cp)) out += ch;
      else if (/\s/.test(ch)) out += ' ';
      else { out += '□'; flag.replaced = true; }
    }
    return out as T;
  }
  if (Array.isArray(value)) return value.map(v => sanitizeDeep(v, cs, flag)) as T;
  if (value && typeof value === 'object' && !(value instanceof Set)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitizeDeep(v, cs, flag)])) as T;
  }
  return value;
}

export async function renderMingshuPdf(input: Omit<MingshuDocData, 'glyphReplaced'>): Promise<Buffer> {
  ensureFonts();
  const flag = { replaced: false };
  const data: MingshuDocData = { ...sanitizeDeep(input, getCharset(), flag), glyphReplaced: false };
  data.glyphReplaced = flag.replaced;

  // 每遍记录各节起始页；目录用上一遍的页码。某个十二宫跨页的左页落在奇数页时，
  // 在它前面插一张留白页，重渲染直到页码稳定（通常 2-3 遍）
  let pages: Record<string, number> = {};
  const fillers = new Set<string>();
  let buffer: Buffer | null = null;
  for (let pass = 0; pass < 6; pass++) {
    const layout: Layout = { pages, record: {}, fillers: new Set(fillers) };
    buffer = await renderToBuffer(<MingshuDocument data={data} layout={layout} />);
    // 按顺序修正奇偶：前面增删一张留白，后面的跨页整体平移一页
    let changed = false;
    let shift = 0;
    for (let i = 0; i < 12; i++) {
      const id = `palace-${i}`;
      const pg = layout.record[id];
      if (!pg || (pg + shift) % 2 === 0) continue;
      if (fillers.has(id)) { fillers.delete(id); shift -= 1; } else { fillers.add(id); shift += 1; }
      changed = true;
    }
    const stable = !changed && JSON.stringify(layout.record) === JSON.stringify(pages);
    pages = layout.record;
    if (stable) break;
  }
  return buffer as Buffer;
}
