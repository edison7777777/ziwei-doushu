/**
 * Regression for #90. Diagnosis and responsive-height proposal: @maryjeck.
 * Exercise the real generated-chart page and components without the private AI API.
 * SSR/CSS checks do not replace the multi-viewport browser scroll regression.
 *
 * F3 改版后 /chart 是服务端组件：带起盘参数时服务端排盘，交给 ChartView 渲染。
 * 这里直接调用页面组件（传入与分享链接同格式的参数），再把返回的元素树做 SSR。
 */
import assert from 'node:assert/strict';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import ChartPage from '../../app/chart/page';

Object.assign(globalThis, { React });

async function main() {
  const params = { y: '1990', m: '6', d: '15', h: '8', mi: '0', g: 'm' };
  const element = await ChartPage({ searchParams: Promise.resolve(params) });
  const html = renderToStaticMarkup(element);

  assert.equal((html.match(/>本命<\/button>/g) ?? []).length, 1,
    'generated chart must expose exactly one natal/time navigation, owned by TimeNav');
  assert.equal((html.match(/class="pc[ "]/g) ?? []).length, 12, 'board must render twelve palace cells');

  const panelClass = html.match(/class="([^"]*card-glass[^"]*)"/g)?.find(x => x.includes('flex-col')) ?? '';
  assert.ok(panelClass.includes('h-[min(44rem,80dvh)]'), 'panel must have a viewport-bounded height');
  assert.ok(panelClass.includes('min-h-0') && panelClass.includes('min-w-0'));
  assert.match(html, /class="[^"]*overflow-y-auto[^"]*overscroll-contain[^"]*min-h-0/,
    'history must remain the scrollable flex child');
  assert.equal((html.match(/class="flex-shrink-0 /g) ?? []).length, 2,
    'topic and input bars must not shrink with the message history');

  // 无参数时显示起盘表单，而不是命盘
  // 起盘表单用 useRouter 提交，SSR 时给一个空路由
  const noop = () => {};
  const router = { back: noop, forward: noop, refresh: noop, push: noop, replace: noop, prefetch: noop };
  const entry = renderToStaticMarkup(React.createElement(
    AppRouterContext.Provider,
    { value: router as unknown as React.ContextType<typeof AppRouterContext> },
    await ChartPage({ searchParams: Promise.resolve({}) }),
  ));
  assert.ok(!entry.includes('class="board"'), 'entry page must not render a board');
  assert.ok(entry.includes('立即排盘'), 'entry page must render the birth form');

  console.log('Chart demo has one real time navigation and bounded-panel/scroll-child styles');
}

main().catch(e => { console.error(e); process.exit(1); });
