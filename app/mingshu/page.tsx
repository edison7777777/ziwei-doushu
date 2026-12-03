import type { Metadata } from 'next';
import MingshuView from '@/components/paid/MingshuView';
import { BirthGate, PaidShell } from '@/components/paid/PaidChrome';
import { decodeBirthParam, sanitizeName } from '@/lib/paid/birth';

export const metadata: Metadata = {
  title: '个人命书 · 你的命盘 第 01 期',
  description: '把你的紫微命盘、格局、十二宫解读、当前大限与流年报告，排成一本杂志风 PDF 命书。',
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const birth = decodeBirthParam(typeof sp.b === 'string' ? sp.b : null);
  const name = sanitizeName(typeof sp.n === 'string' ? sp.n : '');
  if (!birth) {
    return (
      <PaidShell active="mingshu">
        <BirthGate path="/mingshu" title="一本属于你的命书" desc="命盘、格局、十二宫跨页、当前大限，以及已解锁的流年报告，排成 A4 杂志风 PDF。" />
      </PaidShell>
    );
  }
  return <MingshuView birth={birth} name={name} />;
}
