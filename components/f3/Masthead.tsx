import Link from 'next/link';

export type MastSection = 'chart' | 'heming' | 'knowledge' | 'library' | 'home';

const NAV: { key: MastSection; href: string; label: string }[] = [
  { key: 'chart', href: '/chart', label: '排盘' },
  { key: 'heming', href: '/heming', label: '合盘' },
  { key: 'knowledge', href: '/knowledge', label: '命理百科' },
  { key: 'library', href: '/library', label: '古籍库' },
];

/** F3 刊头：左刊名，右栏目；当前栏目下划粗线 */
export default function Masthead({ active }: { active?: MastSection }) {
  return (
    <header className="mast">
      <div className="wrap mast-in">
        <Link className="logo" href="/">紫微斗数</Link>
        <nav aria-label="主导航">
          {NAV.map(n => (
            <Link key={n.key} href={n.href} className={active === n.key ? 'on' : undefined}
              aria-current={active === n.key ? 'page' : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
