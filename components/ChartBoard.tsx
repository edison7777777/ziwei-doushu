'use client';
import { useState } from 'react';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { BRANCHES } from '@/lib/ziwei/constants';
import { boshiShenName, jiangQianShenName, suiQianShenName } from '@/lib/ziwei/shier-shen';
import {
  BOARD_ORDER, BRANCH_GRID_POS, SIHUA_LIST, genderZao, layerInfo, layerPalaceShort, lunarText,
  palaceByBranch, sanFangRole, shichenText, type ChartLayer,
} from '@/lib/ziwei/display';
import PalaceCell from './PalaceCell';
import { Fn } from './f3/Fn';

interface ChartBoardProps {
  chart: ZiweiChart;
  /** 本命 / 大限 / 流年；不传则为本命 */
  layer?: ChartLayer;
  liunianYear?: number;
  /** 受控选中宫（地支）；不传则组件内部管理，默认选中当前层命宫 */
  selectedBranch?: number;
  onSelect?: (branch: number) => void;
  /** 中宫第二行：公历与出生地（由页面按用户输入拼好） */
  solarLine?: string;
}

/**
 * F3 排版化方盘：4×4 网格，中宫 2×2 放命主信息、四柱、五行局与当前层四化。
 * 点宫：整格群青反白，三方四正（对宫、三合）加群青框与角标。
 */
export default function ChartBoard({
  chart, layer = 'ben', liunianYear = new Date().getFullYear(), selectedBranch, onSelect, solarLine,
}: ChartBoardProps) {
  const info = layerInfo(chart, layer, liunianYear);
  const [innerSel, setInnerSel] = useState<number>(info.mingBranch);
  const sel = selectedBranch ?? innerSel;
  const pick = (b: number) => { if (selectedBranch === undefined) setInnerSel(b); onSelect?.(b); };

  // 十二神只在展示层计算：岁前/将前按当前视图支，博士始终按生年干与性别。
  const currentDx = chart.daXians[chart.currentDaXianIndex];
  const shierShenAnchor = layer === 'ln'
    ? (((liunianYear - 4) % 12) + 12) % 12
    : layer === 'dx' && currentDx
      ? currentDx.palaceBranch
      : chart.lunarInfo.yearBranch;

  const overlayLayer = layer === 'ben' ? undefined : layer;
  const sihuaStars = info.layer === 'ben'
    ? (['禄', '权', '科', '忌'] as const).map(h => chart.palaces.flatMap(p => p.stars).find(s => s.siHua === h)?.name ?? '')
    : SIHUA_LIST.map(h => Object.keys(info.overlay).find(k => info.overlay[k] === h) ?? '');
  const pillars = chart.lunarInfo.fourPillars;
  const name = chart.birthInfo.name;

  return (
    <div className="board" role="group" aria-label="十二宫方盘">
      {BOARD_ORDER.map(branch => {
        const palace = palaceByBranch(chart, branch);
        if (!palace) return null;
        const [row, col] = BRANCH_GRID_POS[branch];
        return (
          <PalaceCell
            key={branch}
            palace={palace}
            style={{ gridRow: row, gridColumn: col }}
            isSelected={sel === branch}
            relation={sanFangRole(sel, branch)}
            overlayStarSiHua={info.overlay}
            overlayLayer={overlayLayer}
            layerName={layerPalaceShort(info, branch)}
            onClick={() => pick(branch)}
            shierShen={{
              boshi: boshiShenName(chart.lunarInfo.yearStem, chart.birthInfo.gender, branch),
              jiangQian: jiangQianShenName(shierShenAnchor, branch),
              suiQian: suiQianShenName(shierShenAnchor, branch),
            }}
          />
        );
      })}

      <div className="board-c">
        <div>
          <div className="nm">
            {name || genderZao(chart.birthInfo.gender)}
            <small>{name ? `${genderZao(chart.birthInfo.gender)} · ` : ''}{chart.yinYangGender}</small>
          </div>
          <div className="sol">
            {solarLine && <>{solarLine}<br /></>}
            {lunarText(chart)} {shichenText(chart.birthInfo.hour)}
          </div>
        </div>
        {pillars && (
          <div className="pillars">
            {pillars.map((p, i) => <div key={i}>{p}<small>{['年', '月', '日', '时'][i]}柱</small></div>)}
          </div>
        )}
        <div className="kv">
          <span><b>{chart.wuxingJuName}</b></span>
          <span>命 <b>{BRANCHES[chart.mingGongBranch]}</b> 身 <b>{BRANCHES[chart.shenGongBranch]}</b></span>
          <span className="hide-s">命主 <b>{chart.mingZhu}</b> · 身主 <b>{chart.shenZhu}</b></span>
        </div>
        <div className="layer-sh">
          <div className="lb">{info.label}</div>
          <div className="row">
            {SIHUA_LIST.map((h, i) => sihuaStars[i]
              ? <span key={h}>{sihuaStars[i]}<Fn h={h} layer={overlayLayer} /></span>
              : null)}
          </div>
        </div>
      </div>
    </div>
  );
}
