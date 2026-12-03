/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['lunar-javascript'],
  // 命书 PDF：react-pdf 走 Node 原生加载；内嵌字体文件需随函数一起部署
  serverExternalPackages: ['@react-pdf/renderer'],
  outputFileTracingIncludes: {
    '/api/mingshu/pdf': ['./assets/fonts/**/*'],
  },
};

module.exports = nextConfig;
