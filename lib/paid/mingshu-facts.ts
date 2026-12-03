/**
 * 个人命书用到的命盘事实（纯计算）：十二宫、当前大限
 */
import type { Palace, ZiweiChart } from '../ziwei/types';
import { BRANCHES, STEMS } from '../ziwei/constants';
import { getDaXianSiHua } from '../ziwei/sihua';
import { displayPalaceName, majorStarsText, palaceAt, PALACE_ROLES, roleOf, type PalaceRole } from './liunian-2027';

export interface PalaceFact {
  role: PalaceRole;
  branch: number;
  ganzhi: string;
  majors: { name: string; brightness?: string; siHua?: string }[];
  majorsText: string;
  lucky: string[];
  sha: string[];
  minor: string[];
  selfSihua: string[];
  daXianAge: [number, number] | null;
  isShenGong: boolean;
  borrowed: string[];
}

export interface MingshuFacts {
  wuxingJuName: string;
  mingZhu: string;
  shenZhu: string;
  yinYangGender: string;
  lunarText: string;
  palaces: PalaceFact[];
  currentDaXian: {
    index: number;
    ageRange: [number, number] | null;
    role: PalaceRole | null;
    ganzhi: string | null;
    majorsText: string;
    sihua: { hua: string; star: string; role: PalaceRole | null }[];
  };
  currentAge: number;
}

function palaceFact(chart: ZiweiChart, p: Palace): PalaceFact {
  const role = roleOf(chart.mingGongBranch, p.branch);
  return {
    role,
    branch: p.branch,
    ganzhi: `${STEMS[p.stem] ?? ''}${BRANCHES[p.branch]}`,
    majors: p.stars.filter(s => s.type === 'major').map(s => ({ name: s.name, brightness: s.brightnessRaw, siHua: s.siHua })),
    majorsText: majorStarsText(p),
    lucky: p.stars.filter(s => s.type === 'lucky').map(s => `${s.name}${s.siHua ? `化${s.siHua}` : ''}`),
    sha: p.stars.filter(s => s.type === 'sha').map(s => s.name),
    minor: p.stars.filter(s => s.type === 'minor').map(s => s.name),
    selfSihua: (p.selfSihua ?? []).map(x => `${x.starName}自化${x.siHua}`),
    daXianAge: p.daXianAge ?? null,
    isShenGong: Boolean(p.isShenGong),
    borrowed: p.borrowedStars ?? [],
  };
}

export function buildMingshuFacts(chart: ZiweiChart): MingshuFacts {
  const palaces = PALACE_ROLES.map((_, i) => palaceAt(chart, chart.mingGongBranch - i)).filter((p): p is Palace => Boolean(p)).map(p => palaceFact(chart, p));
  const idx = chart.currentDaXianIndex;
  const dx = idx >= 0 ? chart.daXians[idx] : undefined;
  const dxPalace = dx ? palaceAt(chart, dx.palaceBranch) : undefined;
  const dxSiHua = idx >= 0 ? getDaXianSiHua(chart, idx) : null;
  const where = (star: string) => {
    const p = chart.palaces.find(pp => pp.stars.some(s => s.name === star));
    return p ? roleOf(chart.mingGongBranch, p.branch) : null;
  };
  const li = chart.lunarInfo;
  return {
    wuxingJuName: chart.wuxingJuName,
    mingZhu: chart.mingZhu ?? '',
    shenZhu: chart.shenZhu ?? '',
    yinYangGender: chart.yinYangGender ?? '',
    lunarText: `${STEMS[li.yearStem]}${BRANCHES[li.yearBranch]}年 ${li.isLeapMonth ? '闰' : ''}${Math.abs(li.lunarMonth)}月${li.lunarDay}日 ${BRANCHES[chart.birthInfo.hour]}时`,
    palaces,
    currentDaXian: {
      index: idx,
      ageRange: dx ? [dx.startAge, dx.endAge] : null,
      role: dxPalace ? roleOf(chart.mingGongBranch, dxPalace.branch) : null,
      ganzhi: dxPalace ? `${STEMS[dxPalace.stem] ?? ''}${BRANCHES[dxPalace.branch]}` : null,
      majorsText: majorStarsText(dxPalace),
      sihua: dxSiHua ? (['禄', '权', '科', '忌'] as const).map(h => ({ hua: h, star: dxSiHua.transforms[h], role: where(dxSiHua.transforms[h]) })) : [],
    },
    currentAge: chart.currentAge,
  };
}

export { displayPalaceName };
