/**
 * 未配置 AI Key 时的示例文本（仅开发 / 验收用，生产缺 key 会直接报错而不是走这里）
 *
 * 文本由命盘事实拼出来，确定性、可复现；页面和 PDF 会标注「示例生成」。
 */
import type { LiunianFacts } from './liunian-2027';
import type { MingshuFacts } from './mingshu-facts';
import type { LiunianReport, MingshuContent, PatternBrief } from './types';

const LEVEL_TONE = {
  吉: '四化助力集中在流月命宫三方，适合推进计划、谈合作、做决定',
  平: '流月四化对命宫三方影响不大，按部就班即可，不宜临时加码',
  凶: '化忌或煞星冲到流月命宫三方，宜守不宜攻，重要决定往后放',
} as const;

export function mockLiunian(facts: LiunianFacts): Pick<LiunianReport, 'overview' | 'months' | 'keyMonths' | 'aspects'> {
  const hua = facts.yearSiHua.map(s => `${s.star}化${s.hua}入${s.natalPalace ?? '—'}`).join('，');
  const ji = facts.yearSiHua.find(s => s.hua === '忌');
  const lu = facts.yearSiHua.find(s => s.hua === '禄');
  const dx = facts.daxian;
  const good = facts.months.filter(m => m.level === '吉').length;
  const bad = facts.months.filter(m => m.level === '凶').length;
  return {
    overview: [
      `${facts.year} ${facts.ganzhi}年，流年命宫走到${['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][facts.yearMingBranch]}宫，落在本命${facts.yearMingNatalPalace}，宫内${facts.yearMingStars}。流年四化为${hua}。今年的机会多从${lu?.yearRole ?? '化禄所在之宫'}而来，压力集中在${ji?.yearRole ?? '化忌所在之宫'}，一年的节奏可以概括为「先看准，再出手」。`,
      dx.ageRange
        ? `放在十年大运里看，今年处在 ${dx.ageRange[0]}–${dx.ageRange[1]} 岁大限（本命${dx.palace}，${dx.stemName}干）。大限主星${dx.stars}，大限四化${dx.placements.map(p => `${p.star}化${p.hua}`).join('、')}，与流年四化叠在一起时，影响会被放大，凡是两层化忌同落的宫位都要格外谨慎。`
        : `今年仍在童限或已超出排出的大限范围，论断以本命盘与流年四化为主，宜把精力放在打基础上。`,
      `全年十二个流月里，标记为「吉」的有 ${good} 个、「凶」的有 ${bad} 个，其余平稳。建议在吉月推进重要事项，在凶月复盘、守成、照顾身体。`,
    ],
    months: facts.months.map(m => ({
      month: m.month,
      text: `${m.name}流月命宫在${m.mingBranchName}，落本命${m.natalPalace}（${m.stars}）。流月${m.stemName}干四化：${m.transforms['禄']}禄、${m.transforms['忌']}忌。${LEVEL_TONE[m.level]}。`,
    })),
    keyMonths: facts.keyMonths.map(k => {
      const m = facts.months[k.month - 1];
      return {
        month: k.month,
        kind: k.kind,
        text: k.kind === 'good'
          ? `${m.name}是全年助力最集中的月份之一：${m.basis.filter(b => b.delta > 0).map(b => b.text).join('，') || '四化顺行'}。计划中的大事可以安排在这个月。`
          : `${m.name}需要留意：${m.basis.filter(b => b.delta < 0).map(b => b.text).join('，') || '流月命宫受冲'}。签约、投资、远行等决定尽量避开，或预留余地。`,
      };
    }),
    aspects: {
      career: aspectText('事业', facts.aspects.career),
      wealth: aspectText('财运', facts.aspects.wealth),
      love: aspectText('感情', facts.aspects.love),
      health: `${aspectText('健康', facts.aspects.health)}以上仅为调养方向，身体不适请以医生意见为准。`,
    },
  };
}

function aspectText(label: string, a: LiunianFacts['aspects']['career']): string {
  return `${label}看流年${a.role}：今年在${a.branchName}宫，落本命${a.natalPalace}，宫内${a.stars}。${a.hua.length ? `${a.hua.join('、')}，这一面向今年变化明显，` : '流年四化没有直接落入，这一面向今年以延续为主，'}宜结合流月吉凶安排节奏。`;
}

export function mockMingshu(facts: MingshuFacts, patterns: PatternBrief[]): Pick<MingshuContent, 'summary' | 'patternsNote' | 'palaces' | 'daxian'> {
  const ming = facts.palaces[0];
  const dx = facts.currentDaXian;
  return {
    summary: [
      `命宫${ming.ganzhi}，${ming.majorsText}。${facts.wuxingJuName}，命主${facts.mingZhu}、身主${facts.shenZhu}。这张盘的重心在命宫三方四正：财帛${facts.palaces[4]?.majorsText}，官禄${facts.palaces[8]?.majorsText}，迁移${facts.palaces[6]?.majorsText}。`,
      `读这本命书时，请把它当作一份「结构说明」：它告诉你哪些宫位是天生的长处、哪些需要后天补足，而不是一份不可更改的判决。`,
    ],
    patternsNote: patterns.length
      ? `本盘识别出 ${patterns.length} 个格局：${patterns.map(p => p.name).join('、')}。格局成立与否以本站格局库的条件为准，详见各格局后的出处。`
      : '本盘没有识别出典型格局，论断以命宫三方四正的星曜组合为主。',
    palaces: facts.palaces.map(p => ({
      role: p.role,
      title: `${p.role} · ${p.majors.map(m => m.name).join('') || '借星安宫'}`,
      text: `${p.role}在${p.ganzhi}，主星${p.majorsText}。吉星：${p.lucky.join('、') || '无'}；煞星：${p.sha.join('、') || '无'}。${p.selfSihua.length ? `宫干自化${p.selfSihua.join('、')}。` : ''}${p.daXianAge ? `此宫主 ${p.daXianAge[0]}–${p.daXianAge[1]} 岁大限。` : ''}`,
    })),
    daxian: {
      title: dx.ageRange ? `${dx.ageRange[0]}—${dx.ageRange[1]} 岁这十年` : '起运之前',
      text: dx.ageRange
        ? `当前大限走本命${dx.role}（${dx.ganzhi}），主星${dx.majorsText}。大限四化：${dx.sihua.map(s => `${s.star}化${s.hua}入${s.role ?? '—'}`).join('，')}。这十年的主题由大限命宫与化忌所在之宫共同决定。`
        : '目前仍在童限，大限尚未起运。',
    },
  };
}
