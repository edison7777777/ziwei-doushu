'use client';
import { SI_HUA_TABLE } from '@/lib/ziwei/constants';
import type { ZiweiChart } from '@/lib/ziwei/types';
import type { ChartLayer } from '@/lib/ziwei/display';

export type TimeView = 'mingpan' | 'daxian' | 'liunian';

/** 由年份计算天干索引 (0-9) */
export function getYearStemIndex(year: number): number {
  return ((year - 4) % 10 + 10) % 10;
}

/** 根据天干索引返回四化映射：starName → SiHua */
export function buildSiHuaOverlay(stemIndex: number): Record<string, string> {
  const stars = SI_HUA_TABLE[stemIndex];
  if (!stars) return {};
  return {
    [stars[0]]: '禄',
    [stars[1]]: '权',
    [stars[2]]: '科',
    [stars[3]]: '忌',
  };
}

export const LAYER_TO_VIEW: Record<ChartLayer, TimeView> = { ben: 'mingpan', dx: 'daxian', ln: 'liunian' };

interface TimeNavProps {
  chart: ZiweiChart;
  layer: ChartLayer;
  liunianYear: number;
  onLayerChange: (layer: ChartLayer) => void;
  /** 翻年即切到流年层 */
  onYearChange: (year: number) => void;
}

/** F3 命盘层次切换：本命 / 大限 / 流年（流年可前后翻年） */
export default function TimeNav({ chart, layer, liunianYear, onLayerChange, onYearChange }: TimeNavProps) {
  const currentDx = chart.daXians[chart.currentDaXianIndex];
  return (
    <div className="modes" role="group" aria-label="命盘层次">
      <button type="button" className={layer === 'ben' ? 'on' : undefined} aria-pressed={layer === 'ben'}
        onClick={() => onLayerChange('ben')}>本命</button>
      <i>/</i>
      <button type="button" className={layer === 'dx' ? 'on' : undefined} aria-pressed={layer === 'dx'}
        disabled={!currentDx} title={currentDx ? undefined : '尚在童限，未入第一大限'}
        onClick={() => onLayerChange('dx')}>
        大限{currentDx ? <small>{currentDx.startAge}—{currentDx.endAge}</small> : <small>童限</small>}
      </button>
      <i>/</i>
      <button type="button" className={layer === 'ln' ? 'on' : undefined} aria-pressed={layer === 'ln'}
        onClick={() => onLayerChange('ln')}>
        流年<small>{liunianYear}</small>
      </button>
      <span className="yr">
        <button type="button" aria-label="上一年" onClick={() => onYearChange(liunianYear - 1)}>‹</button>
        <button type="button" aria-label="下一年" onClick={() => onYearChange(liunianYear + 1)}>›</button>
      </span>
    </div>
  );
}
