import { Bodoni_Moda, Noto_Serif_SC } from 'next/font/google';

/**
 * F3 字体：构建时由 next/font 下载并自托管，不再外链 Google Fonts CSS。
 * Noto Serif SC 是按 unicode-range 切片的中文字体，切片很多，关闭预加载，按需取用。
 */
export const notoSerifSC = Noto_Serif_SC({
  weight: ['400', '700', '900'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-serif-sc',
});

/** 数字与页码用的 Bodoni Moda（可变字体，含 opsz 光学尺寸轴） */
export const bodoniModa = Bodoni_Moda({
  subsets: ['latin'],
  axes: ['opsz'],
  display: 'swap',
  variable: '--font-bodoni',
});
