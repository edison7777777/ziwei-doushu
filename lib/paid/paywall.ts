/**
 * 流年报告付费墙 —— 决定哪些字段可以下发给浏览器
 *
 * 免费：全年总论第一段 + 12 个月的吉凶标记（含月份起止）
 * 付费：其余总论段落、每月正文 / 依据 / 流月命宫、关键月份提醒、四个面向、流年四化与大限摘要
 *
 * 锁住的内容一个字都不进响应体（只给段数用来画占位），前端改样式拿不到正文。
 */
import { CREDIT_COST } from '../billing/credits';
import type { LiunianReport, LiunianView } from './types';
import { LUNAR_MONTH_NAMES } from './liunian-2027';
import { BRANCHES } from '../ziwei/constants';

export function buildLiunianView(report: LiunianReport, unlocked: boolean): LiunianView {
  const { facts } = report;
  const base: LiunianView = {
    unlocked,
    price: CREDIT_COST.liunian_2027_report.cost,
    year: report.year,
    ganzhi: facts.ganzhi,
    source: report.source,
    nominalAge: facts.nominalAge,
    overviewLead: report.overview[0] ?? '',
    lockedOverviewCount: unlocked ? 0 : Math.max(0, report.overview.length - 1),
    months: facts.months.map(m => ({
      month: m.month,
      name: m.name,
      solarStart: m.solarStart,
      solarEnd: m.solarEnd,
      level: m.level,
    })),
  };
  if (!unlocked) return base;

  const textOf = (month: number) => report.months.find(x => x.month === month)?.text ?? '';
  return {
    ...base,
    months: facts.months.map(m => ({
      month: m.month,
      name: m.name,
      solarStart: m.solarStart,
      solarEnd: m.solarEnd,
      level: m.level,
      text: textOf(m.month),
      natalPalace: m.natalPalace,
      mingBranchName: m.mingBranchName,
      stemName: m.stemName,
      basis: m.basis,
    })),
    full: {
      overviewRest: report.overview.slice(1),
      keyMonths: report.keyMonths.map(k => ({ ...k, name: LUNAR_MONTH_NAMES[k.month - 1] })),
      aspects: report.aspects,
      yearMing: { branch: BRANCHES[facts.yearMingBranch], natalPalace: facts.yearMingNatalPalace, stars: facts.yearMingStars },
      yearSiHua: facts.yearSiHua.map(s => ({ hua: s.hua, star: s.star, natalPalace: s.natalPalace, yearRole: s.yearRole })),
      daxian: { ageRange: facts.daxian.ageRange, palace: facts.daxian.palace, stemName: facts.daxian.stemName, stars: facts.daxian.stars },
      patterns: report.patterns,
    },
  };
}
