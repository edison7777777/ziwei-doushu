import type { Metadata } from 'next';
import Masthead from '@/components/f3/Masthead';
import Colophon from '@/components/f3/Colophon';
import ChartView from '@/components/ChartView';
import PaidEntryLinks from '@/components/paid/PaidEntryLinks';
import ChartEntry from './ChartEntry';
import { chartFromQuery, firstParam } from '@/lib/ziwei/chart-from-query';
import type { ChartLayer } from '@/lib/ziwei/display';

export const metadata: Metadata = {
  title: '排盘 · 紫微斗数',
  description: '输入公历生日、出生时间与城市，按真太阳时校正后排出紫微斗数命盘，可切换本命、大限、流年。',
  alternates: { canonical: '/chart' },
};

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * 命盘页 —— 开源排盘引擎的 F3 活字排版界面
 *
 * 无参数：起盘表单；带起盘参数（与分享链接同一格式）：服务端用 generateChart() 实算命盘，
 * 交互（选宫、本命/大限/流年切换）在客户端完成。排盘内核见 lib/ziwei/*。
 */
export default async function ChartPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const result = chartFromQuery(params);

  if (!result) {
    const invalid = !!firstParam(params.y);
    return (
      <div className="f3">
        <Masthead active="chart" />
        <main className="wrap">
          <ChartEntry invalid={invalid} />
        </main>
        <Colophon notes={false} />
      </div>
    );
  }

  const v = firstParam(params.v);
  const layer: ChartLayer = v === 'dx' || v === 'ln' ? v : 'ben';
  const b = Number(firstParam(params.b));
  const yr = Number(firstParam(params.yr));
  const thisYear = new Date().getFullYear();

  return (
    <div className="f3">
      <Masthead active="chart" />
      <main className="wrap">
        <ChartView
          chart={result.chart}
          headline={result.headline}
          subline={result.subline}
          solarLine={result.solarLine}
          query={result.query}
          initialLayer={layer === 'dx' && result.chart.currentDaXianIndex < 0 ? 'ben' : layer}
          initialBranch={Number.isInteger(b) && b >= 0 && b < 12 ? b : undefined}
          initialYear={Number.isInteger(yr) && yr >= 1900 && yr <= 2200 ? yr : thisYear}
        />
        <PaidEntryLinks info={result.chart.birthInfo} />
      </main>
      <Colophon />
    </div>
  );
}
