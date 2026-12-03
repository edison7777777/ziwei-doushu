import Link from 'next/link';
import { SihuaNotes } from './Fn';

/** F3 页脚：四化脚注说明 + 版权、条款 */
export default function Colophon({ folio, notes = true }: { folio?: string; notes?: boolean }) {
  return (
    <footer className="colophon">
      <div className="wrap colophon-in">
        {notes && <SihuaNotes />}
        <small>
          紫微斗数 · 基于倪海厦体系的开源排盘引擎 · 仅供传统文化学习参考，不构成医疗、投资、法律或重大决策建议
          {' · '}<Link href="/terms">服务条款</Link>{' · '}<Link href="/privacy">隐私政策</Link>
        </small>
        {folio && <small className="num" style={{ fontSize: 14, color: 'var(--ink)' }}>— {folio} —</small>}
      </div>
    </footer>
  );
}
