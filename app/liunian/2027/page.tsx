import type { Metadata } from 'next';
import LiunianReport from '@/components/paid/LiunianReport';
import { BirthGate, PaidShell } from '@/components/paid/PaidChrome';
import { decodeBirthParam, sanitizeName } from '@/lib/paid/birth';

export const metadata: Metadata = {
  title: '2027 丁未年流年报告',
  description: '按你的紫微命盘、大限与 2027 丁未年流年四化推算：全年总论、十二流月吉凶、关键月份、事业财运感情健康四个面向。',
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const birth = decodeBirthParam(typeof sp.b === 'string' ? sp.b : null);
  const name = sanitizeName(typeof sp.n === 'string' ? sp.n : '');
  if (!birth) {
    return (
      <PaidShell active="liunian">
        <BirthGate path="/liunian/2027" title="2027 丁未年，你的流年" desc="输入出生信息，免费看全年总论第一段和十二个月的吉凶标记；完整报告用灵签解锁。" />
      </PaidShell>
    );
  }
  return <LiunianReport birth={birth} name={name} />;
}
