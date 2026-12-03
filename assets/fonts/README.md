# 命书 PDF 嵌入字体

服务端生成「个人命书」PDF 时嵌入这些字体（PDF 内只再按实际用到的字形子集化）。

| 文件 | 来源 | 处理 |
| --- | --- | --- |
| `NotoSerifSC-Regular.subset.ttf` | google/fonts `ofl/notoserifsc/NotoSerifSC[wght].ttf` | 实例化 wght=400，子集 = GB2312 全部字符 + ASCII + 常用标点 + 仓库 lib/app/components 里出现过的汉字 |
| `NotoSerifSC-Black.subset.ttf` | 同上 | 实例化 wght=900，子集同上 |
| `BodoniModa-Black.subset.ttf` | `@fontsource/bodoni-moda@5.3.0` 的 `latin-900-normal.woff`（Google Fonts 静态实例，已去重叠轮廓） | WOFF 解包为 TTF，latin 子集 |

许可：SIL Open Font License 1.1（见同目录 `OFL-*.txt`），允许随软件再分发。

子集外的生僻字（例如少见的姓名用字）会在 PDF 里缺字；渲染前 `lib/paid/pdf/glyphs.ts` 会把缺字替换成「□」并在封底注明。
