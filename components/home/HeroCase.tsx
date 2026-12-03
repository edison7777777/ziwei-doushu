'use client';
import { useEffect, useRef, useState } from 'react';
import { Fn } from '@/components/f3/Fn';
import type { SiHua } from '@/lib/ziwei/types';

export interface CaseTile {
  name: string;
  siHua?: SiHua;
  /** 「迁移宫 · 申」 */
  where: string;
}

/**
 * 首屏字盘：十四块活字按安星顺序依次落入 14 个槽位，计数随动画完成递增，可重新排版。
 * 减少动态效果时直接显示排好的结果。
 */
export default function HeroCase({ tiles }: { tiles: CaseTile[] }) {
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setDone(tiles.length);
  }, [run, tiles.length]);

  return (
    <div className="case" aria-label="十四主星落入字盘">
      <div className="case-grid" ref={gridRef} key={run}>
        {tiles.map((t, i) => (
          <div className="slot" key={t.name}>
            <div
              className="tile"
              style={{ '--i': i } as React.CSSProperties}
              onAnimationEnd={() => setDone(n => Math.min(n + 1, tiles.length))}
            >
              <b>{t.name}<Fn h={t.siHua} /></b>
              <i>{t.where}</i>
            </div>
          </div>
        ))}
        <div className="case-count-cell" aria-hidden="true"><span className="count">{done}/{tiles.length}</span>安星完成</div>
      </div>
      <div className="case-foot">
        <span>先安紫微星系六星，再安天府星系八星；每块下方是它落入的宫位</span>
        <span>
          安星 <span className="count" aria-live="polite">{done}</span> / {tiles.length} ·{' '}
          <button type="button" onClick={() => { setDone(0); setRun(r => r + 1); }}>重新排版</button>
        </span>
      </div>
    </div>
  );
}
