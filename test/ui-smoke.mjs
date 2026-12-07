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

  for (const [s, d] of [['0,4', '0'], ['', '800'], ['0', '800'], ['-1', '800']]) {
    await page.fill('#sens', s); await page.fill('#dpi', d);
    assert.ok((await page.textContent('#erro')).trim().length > 0, `erro para ${s}/${d}`);
    for (const id of ['#res-sens', '#res-cm', '#res-in']) assert.equal(await page.textContent(id), '??');
    assert.doesNotMatch(await bodyText(), /NaN|Infinity/);
  }

  for (const id of ['#sens', '#dpi', '#cm']) {
    await page.fill(id, '');
    await page.locator(id).pressSequentially('a4e0x,5'); // letras não entram
    assert.equal(await page.inputValue(id), '40,5');
  }

  for (const [id, de, cima] of [['#dpi', '800', '850'], ['#sens', '0,4', '0,41'], ['#cm', '40', '41']]) {
    await page.fill(id, de);
    await page.press(id, 'ArrowUp');
    assert.equal(await page.inputValue(id), cima);
    await page.press(id, 'ArrowDown');
    assert.equal(await page.inputValue(id), de.replace('.', ','));
  }
  await page.fill('#dpi', '100');
  await page.press('#dpi', 'ArrowDown'); // não passa do mínimo
  assert.equal(await page.inputValue('#dpi'), '100');

  // leitor de tela: erro ligado ao campo, setas descritas, resultado só no valor final
  await page.fill('#sens', '0');
  assert.equal(await page.getAttribute('#sens', 'aria-invalid'), 'true');
  assert.equal(await page.getAttribute('#sens', 'aria-describedby'), 'erro');
  await page.fill('#sens', '0,4');
  assert.equal(await page.getAttribute('#sens', 'aria-invalid'), 'false');
  assert.equal(await page.getAttribute('#sens', 'aria-valuenow'), '0.4');
  assert.equal(await page.textContent('#res-final'), '1,273');
  await page.click('#copiar');
  await page.waitForFunction(() => document.getElementById('aviso').textContent !== '');

  // menu do celular prende o foco e o devolve ao botão
  await page.setViewportSize({ width: 390, height: 800 });
  await page.click('#fwg-menu-btn');
  const focado = () => page.evaluate(() => document.activeElement.id);
  assert.equal(await focado(), 'fwg-menu-close');
  assert.equal(await page.evaluate(() => document.querySelector('main').inert), true);
  await page.keyboard.press('Escape');
  assert.equal(await focado(), 'fwg-menu-btn');
  assert.equal(await page.evaluate(() => document.querySelector('main').inert), false);
  await page.click('#fwg-menu-btn');
  await page.setViewportSize({ width: 1280, height: 800 }); // virou desktop com o menu aberto
  await page.waitForFunction(() => !document.querySelector('main').inert);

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
  assert.match(await page.textContent('h1'), /Counter Strike 2 para o Valorant/);
  assert.equal(await page.inputValue('#de'), 'cs2');
  assert.equal(await page.inputValue('#para'), 'valorant');

  // pesquisa: filtra, ignora maiúsculas, Esc e texto sem resultado não trocam o jogo
  await page.fill('#para-busca', 'zzz');
  assert.match(await page.textContent('#para-lista'), /Nenhum jogo encontrado/);
  await page.press('#para-busca', 'Enter');
  await page.press('#para-busca', 'Escape');
  assert.equal(await page.inputValue('#para-busca'), 'Valorant');
  assert.equal(await page.inputValue('#para'), 'valorant');
  assert.equal(await page.isVisible('#para-lista'), false);
  await page.click('#para-busca');
  assert.equal(await page.locator('#para-lista [data-valor]').count(), 11);
  await page.fill('#para-busca', 'csgo'); // apelido
  assert.deepEqual(await page.locator('#para-lista li').allTextContents(), ['Counter Strike 2']);
  await page.fill('#para-busca', 'APE');
  assert.deepEqual(await page.locator('#para-lista li').allTextContents(), ['Apex Legends']);
  await page.press('#para-busca', 'Enter');
  await page.waitForURL(/\/sensibilidade\/cs2-para-apex\//);
  assert.match(await page.textContent('h1'), /Counter Strike 2 para o Apex Legends/);
  assert.equal(await page.inputValue('#sens'), '0,4');

  await page.click('#de-busca'); // com o mouse
  await page.click('#de-lista [data-valor="overwatch-2"]');
  await page.waitForURL(/\/sensibilidade\/overwatch-2-para-apex\//);
  assert.equal(await page.inputValue('#de-busca'), 'Overwatch 2');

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
