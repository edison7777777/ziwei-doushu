/**
 * 付费页之间传递出生信息的紧凑格式（前后端共用）
 *
 *   b = 年-月-日-时辰支-性别   例：1990-5-12-6-m
 *   n = 姓名（可选，只用于封面显示，不参与解锁键）
 *
 * 这里的年月日是 formToBirthInfo 之后的「排盘日」（已做真太阳时 / 晚子时换日），
 * 时辰是地支索引 0-11，所以命盘页可以直接从 chart.birthInfo 生成链接。
 */
import type { BirthInfo } from '../ziwei/types';

export type PaidBirth = Pick<BirthInfo, 'year' | 'month' | 'day' | 'hour' | 'gender'>;

export const NAME_MAX = 16;

export function sanitizeName(name: unknown): string {
  if (typeof name !== 'string') return '';
  // 去控制字符与尖括号，限制长度
  return name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, NAME_MAX);
}

export function validatePaidBirth(raw: unknown): PaidBirth | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
  const year = num(r.year), month = num(r.month), day = num(r.day), hour = num(r.hour);
  const gender = r.gender;
  if (![year, month, day, hour].every(Number.isInteger)) return null;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 11) return null;
  if (gender !== 'male' && gender !== 'female') return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return { year, month, day, hour, gender };
}

export function encodeBirthParam(b: PaidBirth): string {
  return `${b.year}-${b.month}-${b.day}-${b.hour}-${b.gender === 'male' ? 'm' : 'f'}`;
}

export function decodeBirthParam(param: string | null | undefined): PaidBirth | null {
  if (!param) return null;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})-(\d{1,2})-([mf])$/.exec(param.trim());
  if (!m) return null;
  return validatePaidBirth({ year: m[1], month: m[2], day: m[3], hour: m[4], gender: m[5] === 'm' ? 'male' : 'female' });
}

/** 生成付费页链接，例如 paidHref('/liunian/2027', chart.birthInfo) */
export function paidHref(path: string, info: PaidBirth & { name?: string }): string {
  const p = new URLSearchParams({ b: encodeBirthParam(info) });
  const name = sanitizeName(info.name);
  if (name) p.set('n', name);
  return `${path}?${p.toString()}`;
}
