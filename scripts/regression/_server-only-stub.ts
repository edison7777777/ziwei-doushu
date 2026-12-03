/**
 * 让 tsx 能加载带 `import 'server-only'` 的模块（这个包只在 Next 构建时存在）。
 * 用法：在测试文件最前面 import 本文件，被测模块一律在 main() 里动态 import。
 * 只挂 resolve 钩子、把 server-only 指到一个空文件（挂 load 钩子会干扰 ESM 依赖如 @react-pdf 的加载）。
 */
import * as nodeModule from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

type HookResult = { url?: string; format?: string; shortCircuit?: boolean };
const { registerHooks } = nodeModule as unknown as {
  registerHooks(hooks: {
    resolve(specifier: string, context: unknown, next: (s: string, c: unknown) => HookResult): HookResult;
  }): void;
};
const EMPTY = pathToFileURL(path.join(__dirname, '_empty.cjs')).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') return { url: EMPTY, format: 'commonjs', shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
