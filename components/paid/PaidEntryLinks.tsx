/**
 * 命盘页底部的付费专题入口（只放链接，不改命盘页结构）
 */
import Link from 'next/link';
import type { BirthInfo } from '@/lib/ziwei/types';
import { paidHref } from '@/lib/paid/birth';

export default function PaidEntryLinks({ info }: { info: BirthInfo }) {
  const link: React.CSSProperties = { textDecoration: 'underline', textDecorationColor: 'var(--accent)', textDecorationThickness: 2, textUnderlineOffset: 5, fontWeight: 900 };
  return (
    <nav aria-label="付费专题" data-testid="paid-entry" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 28px', borderTop: 'var(--rule-w) solid var(--rule)', marginTop: 32, padding: '18px 0 28px', fontSize: 'var(--fs-lg)' }}>
      <Link href={paidHref('/liunian/2027', info)} style={link}>2027 丁未年流年报告 →</Link>
      <Link href={paidHref('/mingshu', info)} style={link}>生成个人命书 PDF →</Link>
    </nav>
  );
}
