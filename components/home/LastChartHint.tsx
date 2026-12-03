'use client';
import Link from 'next/link';
import { useHistory } from '@/lib/ziwei/history';
import { formToSearchParams } from '@/lib/ziwei/share';

/** 首页：本机有起盘记录时，提示用最近一次的生辰重排本页 */
export default function LastChartHint({ personal }: { personal: boolean }) {
  const { history } = useHistory();
  if (personal) return <p className="hero-alt">本页按你给的生辰实算 · <Link href="/">换回此刻盘</Link></p>;
  const last = history[0];
  if (!last) return <p className="hero-alt">本页按此刻（北京时间）实算排盘；换成你的生辰，<Link href="/chart">去排盘</Link></p>;
  return (
    <p className="hero-alt">
      本页按此刻（北京时间）实算排盘 · <Link href={`/?${formToSearchParams(last.form).toString()}`}>用最近起过的盘（{last.label}）重排本页</Link>
    </p>
  );
}
