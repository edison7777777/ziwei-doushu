/**
 * 付费内容的 AI 提示词
 *
 * 只喂本仓库算出来的事实：排盘（algorithm）、四化（sihua）、运限（yunxian-context）、
 * 格局识别（patterns，带古籍出处字段）。模型被要求不得编造古籍原文与出处。
 */
import type { AiMessage } from '../ai/client';
import type { LiunianFacts } from './liunian-2027';
import { PALACE_ROLES } from './liunian-2027';
import type { MingshuFacts } from './mingshu-facts';
import type { PatternBrief } from './types';

const LEVEL_LABEL: Record<PatternBrief['level'], string> = { excellent: '上格', good: '吉格', neutral: '中性', caution: '慎' };

const SYSTEM = `你是一本命理杂志的紫微斗数专栏作者。写作规则：
1. 只依据用户消息里给出的命盘事实写，不得增删或改动任何星曜、四化、宫位、大限、吉凶标记。
2. 古籍：只可以提到「格局」一节列出的格局名和它后面括号里的出处书名；不得编造或转述任何古籍原文，不要用引号引用古文。没有列出处的就不提古籍。
3. 不做医疗、投资、法律方面的具体建议；健康只写作息调养与需要留意的方向，并提示以医生意见为准；财运不推荐具体投资品种。
4. 语气平实具体，像杂志专栏：先说结论，再说依据（点出是哪颗星、哪个四化、落哪一宫），最后给可执行的提醒。不说宿命论。
5. 只输出一个 JSON 对象，不要 Markdown、不要解释。`;

function patternLines(patterns: PatternBrief[]): string {
  if (!patterns.length) return '（本盘未识别出典型格局）';
  return patterns.map(p => `- ${p.name}【${LEVEL_LABEL[p.level]}】${p.source ? `（出处：${p.source}）` : '（无出处）'}：${p.description}`).join('\n');
}

export function liunianMessages(facts: LiunianFacts, patterns: PatternBrief[], chartBrief: string): AiMessage[] {
  const hua = facts.yearSiHua.map(s => `${s.star}化${s.hua} → 本命${s.natalPalace ?? '（不在盘上）'}，即流年${s.yearRole ?? '-'}`).join('；');
  const dx = facts.daxian;
  const dxLine = dx.ageRange
    ? `大限 ${dx.ageRange[0]}–${dx.ageRange[1]} 岁，在本命${dx.palace}（${dx.branchName}宫，${dx.stemName}干），主星：${dx.stars}；大限四化：${dx.placements.map(s => `${s.star}化${s.hua}入本命${s.natalPalace ?? '-'}`).join('；')}`
    : '2027 年处于童限或超出已排大限，按本命与流年为主论述。';
  const months = facts.months.map(m =>
    `${m.month}. ${m.name}（${m.solarStart} 至 ${m.solarEnd}）流月命宫在${m.mingBranchName}，落本命${m.natalPalace}，主星：${m.stars}；流月${m.stemName}干四化：${m.transforms['禄']}禄 ${m.transforms['权']}权 ${m.transforms['科']}科 ${m.transforms['忌']}忌；规则标记【${m.level}】，依据：${m.basis.map(b => `${b.text}(${b.delta > 0 ? '+' : ''}${b.delta})`).join('、') || '四化不入流月三方，平稳'}`,
  ).join('\n');
  const aspects = (Object.entries(facts.aspects) as [string, LiunianFacts['aspects']['career']][]).map(([k, a]) =>
    `${{ career: '事业', wealth: '财运', love: '感情', health: '健康' }[k]}：流年${a.role}在${a.branchName}，落本命${a.natalPalace}，主星：${a.stars}${a.hua.length ? `；见${a.hua.join('、')}` : ''}`,
  ).join('\n');
  const key = facts.keyMonths.map(k => `${k.month}（${k.kind === 'good' ? '可把握' : '需留意'}）`).join('、') || '无';

  const user = `请为下面这张命盘写「${facts.year} ${facts.ganzhi}年流年报告」。

【本命】
${chartBrief}

【格局】
${patternLines(patterns)}

【运限】
虚岁 ${facts.nominalAge}。${dxLine}
流年命宫在${['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][facts.yearMingBranch]}，落本命${facts.yearMingNatalPalace}，主星：${facts.yearMingStars}。
流年四化（${facts.ganzhi.slice(0, 1)}干）：${hua}

【四个面向的宫位】
${aspects}

【十二流月】（吉凶标记已由规则算出，正文语气必须与标记一致）
${months}

【关键月份】${key}

输出 JSON，字段如下：
{
  "overview": ["第一段 140-200 字：全年基调，一句话点题后讲流年命宫与流年四化", "第二段 140-200 字：结合大限讲今年在十年运里的位置", "第三段 100-160 字：全年行动建议"],
  "months": [{"month": 1, "text": "80-130 字"}, …共 12 个，month 为 1-12],
  "keyMonths": [{"month": 关键月份序号, "kind": "good 或 caution", "text": "60-110 字的具体提醒"}]（只写上面列出的关键月份）,
  "aspects": {"career": "150-220 字", "wealth": "150-220 字", "love": "150-220 字", "health": "120-180 字"}
}`;
  return [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }];
}

export function mingshuMessages(facts: MingshuFacts, patterns: PatternBrief[]): AiMessage[] {
  const palaces = facts.palaces.map(p =>
    `- ${p.role}（${p.ganzhi}${p.isShenGong ? '，身宫' : ''}${p.daXianAge ? `，大限 ${p.daXianAge[0]}–${p.daXianAge[1]}` : ''}）主星：${p.majorsText}；吉星：${p.lucky.join('、') || '无'}；煞星：${p.sha.join('、') || '无'}；杂曜：${p.minor.slice(0, 8).join('、') || '无'}${p.selfSihua.length ? `；宫干自化：${p.selfSihua.join('、')}` : ''}`,
  ).join('\n');
  const dx = facts.currentDaXian;
  const dxLine = dx.ageRange
    ? `当前大限 ${dx.ageRange[0]}–${dx.ageRange[1]} 岁，在本命${dx.role}（${dx.ganzhi}），主星：${dx.majorsText}；大限四化：${dx.sihua.map(s => `${s.star}化${s.hua}入${s.role ?? '-'}`).join('；')}`
    : '当前处于童限，大限部分写成「起运之前」的概述。';
  const user = `请为下面这张命盘写一本「个人命书」的正文。

【基本】${facts.yinYangGender}，${facts.lunarText}，${facts.wuxingJuName}，命主${facts.mingZhu}，身主${facts.shenZhu}，虚岁 ${facts.currentAge}。

【格局】
${patternLines(patterns)}

【十二宫】
${palaces}

【大限】
${dxLine}

输出 JSON，字段如下：
{
  "summary": ["命盘总论第一段 160-220 字", "第二段 140-200 字"],
  "patternsNote": "100-160 字，说明这些格局对命主意味着什么；没有格局就讲命宫三方四正的整体结构",
  "palaces": [{"role": "宫名", "title": "8-14 字的小标题", "text": "160-240 字"}, …十二宫都要，role 必须依次是 ${PALACE_ROLES.join('、')}],
  "daxian": {"title": "8-14 字的小标题", "text": "200-280 字"}
}`;
  return [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }];
}
