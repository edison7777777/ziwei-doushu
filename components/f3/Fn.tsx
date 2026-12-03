import type { SiHua } from '@/lib/ziwei/types';
import { SIHUA_NO } from '@/lib/ziwei/display';

/**
 * 四化脚注上标：禄¹ 权² 科³ 忌⁴。
 * layer = 'dx' / 'ln' 时为群青上标并带「限」「年」小字；读屏读出四化字本身。
 */
export function Fn({ h, layer }: { h?: SiHua | string; layer?: 'dx' | 'ln' }) {
  if (!h || !(h in SIHUA_NO)) return null;
  const no = SIHUA_NO[h as SiHua];
  return (
    <sup className={layer ? `fn ${layer}` : 'fn'} title={`${layer === 'dx' ? '大限' : layer === 'ln' ? '流年' : ''}化${h}`}>
      {layer && <small aria-hidden="true">{layer === 'dx' ? '限' : '年'}</small>}
      <span aria-hidden="true">{no}</span>
      <span className="sr-only">{h}</span>
    </sup>
  );
}

/** 页脚 / 盘底的四化注释行 */
export function SihuaNotes() {
  return (
    <div className="notes">
      {(['禄', '权', '科', '忌'] as const).map(h => (
        <span key={h}><sup className="fn">{SIHUA_NO[h]}</sup>化{h}</span>
      ))}
    </div>
  );
}
