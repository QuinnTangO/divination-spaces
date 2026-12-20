// Loopback-only development preview. Only emitted browser assets and the
// typed action endpoint are served; Muse clients/builds never import this.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const bin = '.preview/deps/node_modules/.bin/';
if (!existsSync(bin + 'esbuild')) await import('./setup.mjs');
const { build } = await import('../.preview/deps/node_modules/esbuild/lib/main.js');
const tsconfig = './tsconfig.local.json';
await build({
  entryPoints: ['tools/local/runtime.ts'], bundle: true, platform: 'node', format: 'esm',
  packages: 'external', alias: { '@hatch/space-sdk': './tools/local/sdk.ts' },
  outfile: '.preview/runtime.mjs', tsconfig,
});
const { createLocalRuntime } = await import('../.preview/runtime.mjs');
const runtime = await createLocalRuntime('file:.preview/preview.sqlite');
const assets = new Map();
const { outputFiles } = await build({
  entryPoints: ['client/src/main.tsx'], bundle: true, tsconfig, jsx: 'automatic',
  write: false, splitting: true, format: 'esm', target: 'es2022', outdir: '.preview/web',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.svg': 'dataurl', '.webp': 'dataurl', '.png': 'dataurl' },
  plugins: [{
    name: 'local-muse-fields',
    setup(builder) {
      // Keep the production macro import unchanged on disk. The local field
      // shim supplies form field names without any Muse build-time APIs.
      builder.onLoad({ filter: /\.tsx$/ }, ({ path }) => ({
        loader: 'tsx',
        contents: readFileSync(path, 'utf8').replace(/with\s*\{\s*type:\s*["']macro["']\s*\}/g, ''),
      }));
      // Tailwind owns the single stylesheet; compile its @imports and sources below.
      builder.onLoad({ filter: /\/theme\.css$/ }, () => ({ loader: 'js', contents: '' }));
    },
  }],
});
for (const file of outputFiles) {
  assets.set('/' + basename(file.path), [file.path.endsWith('.css') ? 'text/css' : 'text/javascript', file.contents]);
}
execFileSync(bin + 'tailwindcss', ['-i', 'client/src/theme.css', '-o', '.preview/theme.css', '--minify'], { stdio: 'inherit' });
assets.set('/theme.css', ['text/css', readFileSync('.preview/theme.css')]);
const html = readFileSync('client/index.html', 'utf8')
  .replace('./src/main.tsx', './main.js')
  .replace('</head>', '<link rel="stylesheet" href="./theme.css">' +
    (assets.has('/main.css') ? '<link rel="stylesheet" href="./main.css">' : '') + '</head>');
assets.set('/', ['text/html', html]);
assets.set('/index.html', assets.get('/'));

const port = Number(process.env.PORT || 4173);
const host = '127.0.0.1:' + port;
const server = createServer(async (req, res) => {
  const reply = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
  };
  const path = req.url.split('?')[0];
  if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host)) {
    return reply(403, 'text/plain', '本地预览仅限同源访问');
  }
  if (req.method === 'GET' && assets.has(path)) return reply(200, ...assets.get(path));
  if (req.method !== 'POST' || path !== '/actions') return reply(404, 'text/plain', 'Not found');
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    return reply(415, 'application/json', JSON.stringify({ error: '仅支持 JSON' }));
  }
  try {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 16 * 1024 * 1024) return reply(413, 'application/json', JSON.stringify({ error: '请求过大，请分批导入' }));
      chunks.push(chunk);
    }
    const { action, args } = JSON.parse(Buffer.concat(chunks).toString());
    if (typeof action !== 'string') throw new Error('未知操作');
    const data = await runtime.call(action, args);
    reply(200, 'application/json', JSON.stringify(data));
  } catch (error) {
    // Never log an RPC payload. Don't expose database diagnostics or parse
    // errors (both may include the entire request or a third-party response).
    const message = !(error instanceof Error) || error instanceof SyntaxError || !error.message || /SQLITE|Failed query|params:|\n/.test(error.message)
      ? '操作失败，请检查输入及记录格式' : error.message.slice(0, 220);
    reply(400, 'application/json', JSON.stringify({ error: message }));
  }
});
server.listen(port, '127.0.0.1', () => {
  console.log('本地预览 http://' + host + ' · 独立 SQLite · Muse 推理和联网搜索不可用');
});
