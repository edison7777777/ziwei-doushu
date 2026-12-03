/**
 * 起盘地址参数 → 命盘（/chart、/chart/palace、首页共用）
 *
 * 地址参数格式沿用 share.ts 的 formToSearchParams / searchParamsToForm（分享链接同一口径），
 * 换算走 formToBirthInfo（真太阳时 + 晚子时换日只有这一处实现），排盘走 generateChart。
 */
import type { BirthFormState } from '@/components/BirthForm';
import type { ZiweiChart } from './types';
import { generateChart } from './algorithm';
import { formToBirthInfo, formToSearchParams, formToTrueSolarTime, searchParamsToForm } from './share';
import { isValidGregorianDate } from './true-solar-time';
import { genderZao, pad2, shichenText } from './display';

export interface ChartFromQuery {
  form: BirthFormState;
  chart: ZiweiChart;
  /** 「林清和 · 坤造」 */
  headline: string;
  /** 「1992.8.16 午时 · 杭州 · 真太阳时 12:10」 */
  subline: string;
  /** 「1992.8.16 12:30 杭州」 */
  solarLine: string;
  /** 真太阳时说明：「公历 12:30 → 真太阳时 12:10（经度 120.2°E 校正）」；未填地点为空 */
  trueSolarNote: string;
  /** 规范化后的起盘参数（不含 b / v 等页面状态） */
  query: string;
}

export const EMPTY_FORM: BirthFormState = {
  name: '', year: '', month: '', day: '',
  clockHour: '8', clockMinute: '0', unknownTime: false,
  province: '', city: '', longitude: 120, gender: 'male',
};

type ParamsLike = URLSearchParams | Record<string, string | string[] | undefined>;

function toSearchParams(input: ParamsLike): URLSearchParams {
  if (input instanceof URLSearchParams) return input;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(input)) {
    if (typeof v === 'string') p.set(k, v);
    else if (Array.isArray(v) && v[0] !== undefined) p.set(k, v[0]);
  }
  return p;
}

/** 由表单直接排盘（首页「此刻」盘也走这里） */
export function chartFromForm(form: BirthFormState): ChartFromQuery | null {
  const y = parseInt(form.year), m = parseInt(form.month), d = parseInt(form.day);
  if (!y || !m || !d || !isValidGregorianDate(y, m, d) || y < 1900 || y > 2100) return null;
  let chart: ZiweiChart;
  try {
    chart = generateChart(formToBirthInfo(form));
  } catch {
    return null;
  }
  const solar = formToTrueSolarTime(form);
  const place = form.city || form.province;
  const clock = `${pad2(parseInt(form.clockHour) || 0)}:${pad2(parseInt(form.clockMinute) || 0)}`;
  const trueClock = `${pad2(solar.hour)}:${pad2(solar.minute)}`;
  const dateText = `${y}.${m}.${d}`;
  const zao = genderZao(form.gender);
  const shi = form.unknownTime ? '时辰不详（按子时）' : shichenText(chart.birthInfo.hour);

  return {
    form,
    chart,
    headline: form.name ? `${form.name} · ${zao}` : `${zao} · ${chart.yinYangGender ?? ''}`,
    subline: [
      `${dateText} ${shi}`,
      place,
      !form.unknownTime && form.province ? `真太阳时 ${trueClock}` : '',
    ].filter(Boolean).join(' · '),
    solarLine: [dateText, form.unknownTime ? '' : clock, place].filter(Boolean).join(' '),
    trueSolarNote: !form.unknownTime && form.province
      ? `公历 ${clock} → 真太阳时 ${trueClock}（经度 ${form.longitude.toFixed(2)}°E 校正）`
      : '',
    query: formToSearchParams(form).toString(),
  };
}

/** 地址参数不完整或日期无效时返回 null */
export function chartFromQuery(input: ParamsLike): ChartFromQuery | null {
  const partial = searchParamsToForm(toSearchParams(input));
  if (!partial) return null;
  return chartFromForm({ ...EMPTY_FORM, ...partial });
}

export function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
