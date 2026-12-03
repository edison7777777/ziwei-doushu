'use client';
import type { Palace, SiHua, Star } from '@/lib/ziwei/types';
import { ganZhi, palaceTitle, splitStars, type SanFangRole } from '@/lib/ziwei/display';
import { Fn } from './f3/Fn';

interface ShierShenDisplay {
  boshi: string;
  jiangQian: string;
  suiQian: string;
}

interface PalaceCellProps {
  palace: Palace;
  shierShen?: ShierShenDisplay;
  onClick?: () => void;
  isSelected?: boolean;
  /** 相对选中宫的关系：对宫 / 三合（框线 + 角标） */
  relation?: SanFangRole;
  /** 叠加四化：星名 → 四化（大限 / 流年层） */
  overlayStarSiHua?: Record<string, SiHua | string>;
  /** 叠加层：'dx' 大限 / 'ln' 流年 */
  overlayLayer?: 'dx' | 'ln';
  /** 运限宫名简称，如「大命」「流财」 */
  layerName?: string;
  style?: React.CSSProperties;
}

/**
 * F3 排版化宫格：宫名 + 干支、主星大字、辅星、杂曜、大限岁数与十二神。
 * 四化一律写作脚注上标（¹禄 ²权 ³科 ⁴忌）；选中整格群青反白，三方四正群青框线。
 */
export default function PalaceCell({
  palace, shierShen, onClick, isSelected, relation, overlayStarSiHua, overlayLayer, layerName, style,
}: PalaceCellProps) {
  const { major, aux, minor } = splitStars(palace);
  const rel = relation === '对宫' || relation === '三合' ? relation : '';
  const title = palaceTitle(palace.name);
  const marks = (s: Star) => (
    <>
      <Fn h={s.siHua} />
      {overlayLayer && <Fn h={overlayStarSiHua?.[s.name]} layer={overlayLayer} />}
    </>
  );
  const hasMark = (s: Star) => !!s.siHua || !!overlayStarSiHua?.[s.name];

  return (
    <button
      type="button"
      className={['pc', isSelected && 'sel', rel && 'sf'].filter(Boolean).join(' ')}
      onClick={onClick}
      aria-pressed={!!isSelected}
      aria-label={`${title} ${ganZhi(palace)}${rel ? `，${rel}` : ''}`}
      data-branch={palace.branch}
      style={style}
    >
      {palace.isMingGong && !isSelected && <i className="ming-mark" aria-hidden="true" />}
      <div className="pc-h">
        <span>{title}{palace.isShenGong ? '·身' : ''}</span>
        <span className="gz">{ganZhi(palace)}</span>
      </div>

      <div className="pc-mj">
        {major.length === 0 && (
          <div className="empty">
            空宫{palace.borrowedStars?.length ? <><br />借{palace.borrowedStars.join('')}</> : ''}
          </div>
        )}
        {major.map(s => (
          <div key={s.name} className={major.length > 1 ? 'two' : undefined}>
            {s.name}{marks(s)}
            {s.brightnessRaw && <span className="br">{s.brightnessRaw}</span>}
          </div>
        ))}
      </div>

      {aux.length > 0 && (
        <div className="pc-ax">
          {aux.map(s => (
            // 手机上只保留带四化的辅星，保证主星字号
            <span key={s.name} className={hasMark(s) ? undefined : 'plain'}>{s.name}{marks(s)}</span>
          ))}
        </div>
      )}

      {minor.length > 0 && (
        <div className="pc-mn">
          {minor.map(s => (
            <span key={s.name}>{s.name}{s.brightnessRaw ? `[${s.brightnessRaw}]` : ''}{marks(s)}</span>
          ))}
        </div>
      )}

      {layerName && <span className="layer">{layerName}</span>}

      {/* 博士、将前、岁前十二神：由 ChartBoard 按当前视图计算 */}
      {shierShen && (
        <div className="pc-g"><span data-shier-shen="boshi">{shierShen.boshi}</span><span data-shier-shen="jiangQian">{shierShen.jiangQian}</span><span data-shier-shen="suiQian">{shierShen.suiQian}</span></div>
      )}

      <div className="pc-f">
        {palace.daXianAge
          ? <span className={palace.isCurrentDaXian ? 'dx cur' : 'dx'}>{palace.daXianAge[0]}—{palace.daXianAge[1]}</span>
          : <span />}
        {rel && <span className="rel">{rel}</span>}
      </div>
    </button>
  );
}
