'use client';
import { createContext, useContext } from 'react';

/**
 * F3 活字排版只有一套纸白主题。
 * 保留 ThemeProvider / useTheme 的接口，供仍在调用它的页面（如合盘页）继续编译运行；
 * theme 恒为 'light'，toggle 为空操作。旧版存的 localStorage 'ziwei-theme' 不再生效。
 */
export type Theme = 'dark' | 'light';

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({
  theme: 'light',
  toggle: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeContext.Provider value={{ theme: 'light', toggle: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
