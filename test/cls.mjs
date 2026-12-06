// Mede o layout shift (CLS) da página do conversor. Uso: npm run build && node test/cls.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { chromium } from 'playwright-core';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  await new Promise((r) => setTimeout(r, 60)); // latência simulada
  try { res.setHeader('content-type', TYPES[extname(p)] ?? 'text/plain'); res.end(await readFile(join('dist', p))); }
  catch { res.statusCode = 404; res.end('nf'); }
}).listen(0);
const url = `http://localhost:${server.address().port}/sensibilidade/valorant-para-cs2/`;

const browser = await chromium.launch({ channel: 'msedge' });
const rows = [];
for (let i = 0; i < 5; i++) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.addInitScript(() => {
    window.__cls = 0; window.__shifts = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => {
      if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push((e.sources ?? []).map((s) => s.node?.id || s.node?.nodeName).join(',')); }
    })).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  rows.push(await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts })));
  await page.close();
}
console.table(rows.map((r) => ({ cls: r.cls.toFixed(4), quem: r.shifts.join(' | ') })));
console.log('CLS médio:', (rows.reduce((a, r) => a + r.cls, 0) / rows.length).toFixed(4));
await browser.close(); server.close();
