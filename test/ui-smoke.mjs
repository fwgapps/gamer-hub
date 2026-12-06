// Uso: npm run build && node test/ui-smoke.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    res.setHeader('content-type', TYPES[extname(p)] ?? 'text/plain');
    res.end(await readFile(join('dist', p)));
  } catch { res.statusCode = 404; res.end('nf'); }
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext();
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
page.on('pageerror', (e) => problems.push(String(e)));
const bodyText = () => page.evaluate(() => document.body.innerText);

try {
  await page.goto(`${base}/sensibilidade/valorant-para-cs2/`);
  await page.fill('#sens', '0,4');
  await page.waitForFunction(() => document.getElementById('res-sens').textContent.startsWith('1,27')); // o número anima até o valor

  for (const [s, d] of [['abc', '800'], ['0,4', '0'], ['', '800'], ['0', '800'], ['-1', '800']]) {
    await page.fill('#sens', s); await page.fill('#dpi', d);
    assert.ok((await page.textContent('#erro')).trim().length > 0, `erro para ${s}/${d}`);
    for (const id of ['#res-sens', '#res-cm', '#res-in']) assert.equal(await page.textContent(id), '??');
    assert.doesNotMatch(await bodyText(), /NaN|Infinity/);
  }

  await page.fill('#sens', '0,4');
  await page.click('[data-dpi="1600"]');
  assert.equal(await page.inputValue('#dpi'), '1600');
  assert.equal(await page.getAttribute('[data-dpi="1600"]', 'aria-pressed'), 'true');
  await page.fill('#dpi', '950'); // valor livre: nenhum atalho marcado
  assert.equal(await page.locator('[data-dpi][aria-pressed="true"]').count(), 0);
  await page.click('[data-dpi="800"]');
  await page.fill('#cm', '40'); // Valorant, 800 DPI: 40 cm = 0,408
  assert.equal(await page.inputValue('#sens'), '0,408');
  await page.fill('#cm', ''); // campo incompleto não apaga a sensibilidade
  assert.equal(await page.inputValue('#sens'), '0,408');
  await page.fill('#sens', '0,4');
  assert.equal(await page.inputValue('#cm'), '40,8');
  await page.click('#inverter');
  await page.waitForURL(/\/sensibilidade\/cs2-para-valorant\//);
  assert.equal(await page.inputValue('#sens'), '0,4');
  assert.match(await page.textContent('h1'), /CS2 para o Valorant/);
  assert.equal(await page.inputValue('#de'), 'cs2');
  assert.equal(await page.inputValue('#para'), 'valorant');

  await page.selectOption('#para', 'apex');
  await page.waitForURL(/\/sensibilidade\/cs2-para-apex\//);
  assert.match(await page.textContent('h1'), /CS2 para o Apex Legends/);
  assert.equal(await page.inputValue('#sens'), '0,4');

  await page.goto(`${base}/sensibilidade/valorant-para-cs2/?de=cs2&para=valorant&sens=%3Cscript%3E&dpi=0`);
  assert.equal(await page.inputValue('#sens'), '0,4');
  assert.equal(await page.inputValue('#dpi'), '800');
  assert.equal(await page.locator('#resultado script, #erro script').count(), 0);

  await page.goto(`${base}/sensibilidade/valorant-para-cs2/`);
  await page.fill('#sens', '0,7');
  await page.goto(`${base}/sensibilidade/valorant-para-cs2/`);
  assert.equal(await page.inputValue('#sens'), '0,7');

  assert.deepEqual(problems, []);
  console.log('ui-smoke: ok');
} finally {
  await browser.close();
  server.close();
}
