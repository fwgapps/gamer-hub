// Uso: npm run build && node test/ui-smoke.mjs   (CHROMIUM_PATH=/caminho/do/chromium usa outro navegador em vez do Edge)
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

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' });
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

  // Descubra sua sens
  const wctx = await browser.newContext(); // origem limpa para medir o armazenamento
  const w = await wctx.newPage();
  w.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  w.on('pageerror', (e) => problems.push(String(e)));
  await w.goto(`${base}/sensibilidade/descobrir/`);
  await w.locator('#banner-consentimento button').first().click({ timeout: 1000 }).catch(() => {}); // o banner, se houver, não atrapalha os cliques
  const armazenados = await w.evaluate(() => localStorage.length);
  const passo = () => w.textContent('#d-progresso');
  const proxima = () => w.click('#d-proxima');
  const jogo = async (nome) => { await w.click('#d-jogo-busca'); await w.click(`#d-jogo-lista [data-valor="${nome}"]`); };
  const semLixo = async () => assert.doesNotMatch(await w.evaluate(() => document.body.innerText), /NaN|Infinity/);
  // do passo 1 ao resultado com as escolhas dadas
  const percurso = async ({ jogo: j = 'valorant', dpi = '800', pad = 'grande', pegada = 'palm', movimento = 'ambos', estilo = 'equilibrado' } = {}) => {
    await w.goto(`${base}/sensibilidade/descobrir/`);
    await jogo(j); await proxima();
    await w.fill('#d-dpi', dpi); await proxima();
    await w.check(`input[name="pad"][value="${pad}"]`); await proxima();
    await w.check(`input[name="pegada"][value="${pegada}"]`); await proxima();
    await w.check(`input[name="movimento"][value="${movimento}"]`); await proxima();
    await w.check(`input[name="estilo"][value="${estilo}"]`); await proxima();
    await w.waitForSelector('#d-resultado:not([hidden])');
  };

  await percurso();
  assert.equal(await w.textContent('#d-faixa'), '33 a 50 cm');
  assert.equal(await w.textContent('#d-sens-centro'), '0,393');
  assert.match(await w.getAttribute('#d-link', 'href'), /\/valorant-para-cs2\/\?sens=0\.393&dpi=800$/);
  assert.equal(await w.isVisible('#d-link'), true);
  assert.match(await w.textContent('#d-resultado'), /Ponto de partida recomendado, não uma regra\. Teste no treino e ajuste aos poucos\./);
  assert.match(await w.textContent('#d-pad-legenda'), /^Meia volta ocupa 20,\d cm do seu mousepad de 45 cm\.$/);
  assert.doesNotMatch(await w.textContent('#d-resultado'), /levantar o mouse/);
  await semLixo();

  // erros no passo 2
  await w.goto(`${base}/sensibilidade/descobrir/`);
  await jogo('valorant'); await proxima();
  await w.fill('#d-dpi', '0'); await proxima();
  assert.ok((await w.textContent('#d-erro')).trim().length > 0, 'erro para DPI 0');
  assert.match(await passo(), /Passo 2 de 6/);
  await semLixo();
  await w.fill('#d-dpi', '800'); await w.fill('#d-sens', '99'); await proxima();
  assert.ok((await w.textContent('#d-erro')).trim().length > 0, 'erro para sens 99 no Valorant');
  assert.match(await passo(), /Passo 2 de 6/);
  await semLixo();

  // mousepad pequeno com movimento de braço e mira de precisão
  await percurso({ pad: 'pequeno', movimento: 'braco', estilo: 'precisao' });
  assert.match(await w.textContent('#d-avisos'), /limita a faixa a 50 cm/);
  assert.match(await w.textContent('#d-pad-legenda'), /^Meia volta ocupa 24,9 cm do seu mousepad de 25 cm\.$/);
  assert.doesNotMatch(await w.textContent('#d-resultado'), /levantar o mouse\.?\s*$|Passa de um mousepad/);
  // médio + precisão + pulso e braço no Valorant/800: centro 55 cm, meia volta cabe no pad de 35 cm
  await percurso({ pad: 'medio', movimento: 'ambos', estilo: 'precisao' });
  assert.match(await w.textContent('#d-pad-legenda'), /^Meia volta ocupa 27,5 cm do seu mousepad de 35 cm\.$/);
  assert.doesNotMatch(await w.textContent('#d-pad-legenda'), /Passa de/);

  // DPI extremo
  await percurso({ dpi: '32000' });
  assert.match(await w.textContent('#d-avisos'), /Ajuste o DPI/);
  // 32000 DPI com centro de 60,5 cm: sens central 0,007, abaixo do mínimo do Valorant (0,01)
  await percurso({ dpi: '32000', movimento: 'braco', estilo: 'precisao' });
  assert.equal(await w.isHidden('#d-link'), true, 'sens fora do intervalo esconde o link do conversor');
  await semLixo();

  // Voltar guarda as respostas
  await w.goto(`${base}/sensibilidade/descobrir/`);
  await proxima(); await proxima();
  // nada marcado: erro, foco no primeiro rádio, passo não avança
  await proxima();
  assert.equal((await w.textContent('#d-erro')).trim(), 'Escolha uma opção para continuar.');
  assert.match(await passo(), /Passo 3 de 6/);
  assert.equal(await w.evaluate(() => document.activeElement.value), 'pequeno');
  assert.equal(await w.getAttribute('input[name="pad"][value="pequeno"]', 'aria-invalid'), 'true');
  await w.check('input[name="pad"][value="medio"]');
  await proxima();
  assert.equal(await w.getAttribute('input[name="pad"][value="pequeno"]', 'aria-invalid'), null);
  assert.match(await passo(), /Passo 4 de 6/);
  assert.equal(await w.locator('#d-previa svg[data-pegada]:visible').count(), 0, 'sem escolha, sem desenho');
  await w.check('input[name="pegada"][value="claw"]');
  await w.click('#d-voltar');
  assert.match(await passo(), /Passo 3 de 6/);
  await proxima();
  assert.equal(await w.isChecked('input[name="pegada"][value="claw"]'), true);

  // trocar o jogo revalida a sens atual contra o novo jogo
  await w.goto(`${base}/sensibilidade/descobrir/`);
  await jogo('overwatch-2'); await proxima();
  await w.fill('#d-sens', '50'); // vale no Overwatch 2 (até 100)
  await proxima();
  assert.match(await passo(), /Passo 3 de 6/);
  await w.click('#d-voltar'); await w.click('#d-voltar');
  await jogo('valorant'); await proxima(); // no Valorant o máximo é 10
  assert.equal(await w.inputValue('#d-sens'), '50');
  await proxima();
  assert.ok((await w.textContent('#d-erro')).trim().length > 0, 'erro para sens 50 no Valorant');
  assert.match(await passo(), /Passo 2 de 6/);

  // mouse: passar sobre uma pegada mostra o desenho dela
  await w.goto(`${base}/sensibilidade/descobrir/`);
  await proxima(); await proxima();
  await w.check('input[name="pad"][value="medio"]'); await proxima();
  await w.check('input[name="pegada"][value="palm"]');
  assert.equal(await w.isVisible('#d-previa svg[data-pegada="palm"]'), true);
  await w.hover('label.opcao:has(input[value="fingertip"])');
  assert.equal(await w.isVisible('#d-previa svg[data-pegada="fingertip"]'), true);
  assert.equal(await w.isVisible('#d-previa svg[data-pegada="palm"]'), false);
  await w.mouse.move(0, 0); // sai do grupo: volta ao desenho marcado
  assert.equal(await w.isVisible('#d-previa svg[data-pegada="palm"]'), true);
  assert.equal(await w.evaluate(() => localStorage.length), armazenados, 'o assistente não grava nada');
  await wctx.close();

  // toque: tocar numa pegada mostra só o desenho dela
  const tctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const t = await tctx.newPage();
  t.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  t.on('pageerror', (e) => problems.push(String(e)));
  await t.goto(`${base}/sensibilidade/descobrir/`);
  await t.locator('#banner-consentimento button').first().tap({ timeout: 1000 }).catch(() => {});
  for (let i = 0; i < 2; i++) await t.tap('#d-proxima');
  await t.tap('label.opcao:has(input[value="medio"])'); await t.tap('#d-proxima');
  await t.tap('label.opcao:has(input[value="claw"])');
  assert.equal(await t.isVisible('#d-previa svg[data-pegada="claw"]'), true);
  assert.equal(await t.isVisible('#d-previa svg[data-pegada="palm"]'), false);
  assert.equal(await t.isVisible('#d-previa svg[data-pegada="fingertip"]'), false);
  await tctx.close();

  assert.deepEqual(problems, []);
  console.log('ui-smoke: ok');
} finally {
  await browser.close();
  server.close();
}
