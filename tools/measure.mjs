// 逐页精确量测可见面板的卷签栏，并截图
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';

const BASE = process.env.BASE || 'http://127.0.0.1:4199';
const OUT = '.preview/shots';
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844, dpr: 2, mobile: true },
  { name: 'desktop', width: 1440, height: 900, dpr: 1, mobile: false },
];
const PAGES = ['#home', '#tarot', '#liuyao', '#qizheng', '#settings'];

let nextId = 0;
const pending = new Map();
const ws = new WebSocket((await (await fetch('http://127.0.0.1:9223/json/version')).json()).webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
ws.onmessage = ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
  }
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});

const MEASURE = `(() => {
  const px = n => Math.round(n * 10) / 10;
  const scope = document.querySelector('.space-panel:not([hidden])') || document.body;
  const out = { vw: innerWidth, vh: innerHeight };

  const rail = document.querySelector('.atlas-navigation');
  const rr = rail.getBoundingClientRect();
  out.rail = { h: px(rr.height), top: px(rr.top), bottomGap: px(innerHeight - rr.bottom) };
  out.vols = [...rail.querySelectorAll('.vol')].map(v => ({
    t: v.querySelector('.lbl').textContent,
    on: v.hasAttribute('aria-current'),
    sealH: px(v.querySelector('.seal').getBoundingClientRect().height),
  }));
  out.ends = [...rail.querySelectorAll('.rail-end')].map(a => ({
    n: a.getAttribute('aria-label'), on: a.hasAttribute('aria-current'),
  }));

  const tabs = scope.querySelector('.volume-tabs');
  if (tabs) {
    const tr = tabs.getBoundingClientRect();
    out.tabsBox = { h: px(tr.height), top: px(tr.top), sticky: getComputedStyle(tabs).position,
      scrollW: tabs.scrollWidth, clientW: tabs.clientWidth, clipped: tabs.scrollWidth > tabs.clientWidth + 1 };
    out.tabs = [...tabs.querySelectorAll('.tab')].map(t => {
      const label = [...t.querySelectorAll('span')].filter(s => !s.hasAttribute('aria-hidden')).pop();
      const icon = t.querySelector('svg, span[aria-hidden]');
      const ir = icon ? icon.getBoundingClientRect() : null;
      const lr = label ? label.getBoundingClientRect() : null;
      const tbr = t.getBoundingClientRect();
      return {
        text: label ? label.textContent : '?',
        on: t.hasAttribute('aria-current'),
        gap: ir && lr ? px(lr.top - ir.bottom) : null,
        icon: ir ? px(ir.width) + 'x' + px(ir.height) : null,
        w: px(tbr.width), h: px(tbr.height),
        left: px(tbr.left), right: px(tbr.right),
      };
    });
    // 卷签是否被底轨遮挡 / 是否有元素压住
    out.tabsClippedByRail = tr.bottom > rr.top;
  }

  out.docOverflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  out.fixedBars = [...document.querySelectorAll('nav')]
    .filter(n => !n.classList.contains('atlas-navigation'))
    .filter(n => getComputedStyle(n).position === 'fixed')
    .map(n => (n.getAttribute('aria-label') || '') + '@' + px(n.getBoundingClientRect().bottom));
  return JSON.stringify(out);
})()`;

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);

const report = {};
for (const vp of VIEWPORTS) {
  await send('Emulation.setDeviceMetricsOverride', {
    width: vp.width, height: vp.height, deviceScaleFactor: vp.dpr, mobile: vp.mobile,
  }, sessionId);
  report[vp.name] = {};
  for (const p of PAGES) {
    await send('Page.navigate', { url: BASE + '/' + p }, sessionId);
    await wait(1600);
    const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    writeFileSync(`${OUT}/${vp.name}${p.replace('#', '-')}.png`, Buffer.from(shot.data, 'base64'));
    const r = await send('Runtime.evaluate', { expression: MEASURE, returnByValue: true }, sessionId);
    try { report[vp.name][p] = JSON.parse(r.result.value); }
    catch { report[vp.name][p] = { err: String(r.result.value).slice(0, 160) }; }
  }
}
writeFileSync(`${OUT}/report2.json`, JSON.stringify(report, null, 2));

// 精简打印
for (const [vp, pages] of Object.entries(report)) {
  console.log('\n===== ' + vp + ' =====');
  for (const [p, d] of Object.entries(pages)) {
    console.log(p, 'rail=' + JSON.stringify(d.rail), 'ovf=' + d.docOverflowX);
    if (d.vols) console.log('   vols:', d.vols.map(v => v.t + (v.on ? '★' : '') + '(' + v.sealH + ')').join(' '),
      '| ends:', d.ends.map(e => e.n + (e.on ? '★' : '')).join(','));
    if (d.tabs) {
      console.log('   tabsBox:', JSON.stringify(d.tabsBox), 'clippedByRail=' + d.tabsClippedByRail);
      console.log('   tabs:', d.tabs.map(t => `${t.text}${t.on ? '★' : ''} gap=${t.gap} icon=${t.icon} w=${t.w}`).join(' | '));
    }
    if (d.fixedBars && d.fixedBars.length) console.log('   FIXED:', d.fixedBars.join(','));
  }
}
ws.close();
process.exit(0);
