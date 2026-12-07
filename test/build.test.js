import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build/build.js';

const tmp = () => mkdtempSync(join(tmpdir(), 'b-'));
const config = JSON.parse(readFileSync('site.config.json', 'utf8'));
const out = tmp();
await build({ root: '.', outDir: out });
const read = (p) => readFileSync(join(out, p), 'utf8');
const B = config.basePath;
const pairDirs = readdirSync(join(out, 'sensibilidade')).filter((d) => d.includes('-para-'));
const pp = (d) => `sensibilidade/${d}/index.html`;

test('110 páginas de par e home', () => {
  assert.equal(pairDirs.length, 110);
  assert.ok(existsSync(join(out, 'index.html')));
  assert.ok(existsSync(join(out, pp('valorant-para-cs2'))));
});

test('títulos e descrições únicos', () => {
  const pages = [...pairDirs.map(pp), 'index.html', 'sobre/index.html', 'privacidade/index.html', 'sensibilidade/descobrir/index.html'];
  const titles = pages.map((p) => read(p).match(/<title>(.*?)<\/title>/)[1]);
  const descs = pages.map((p) => read(p).match(/<meta name="description" content="(.*?)"/)[1]);
  assert.equal(new Set(titles).size, pages.length);
  assert.equal(new Set(descs).size, pages.length);
});

test('canonical, sitemap e robots', () => {
  for (const d of pairDirs) assert.ok(read(pp(d)).includes(`<link rel="canonical" href="${config.baseUrl}${B}/${d}/">`));
  const sm = read('sitemap.xml');
  for (const d of pairDirs) assert.ok(sm.includes(`<loc>${config.baseUrl}${B}/${d}/</loc>`));
  for (const d of ['sobre', 'privacidade']) assert.ok(sm.includes(`<loc>${config.baseUrl}/${d}/</loc>`));
  assert.ok(sm.includes(`<loc>${config.baseUrl}/</loc>`));
  assert.equal((sm.match(/<loc>/g) || []).length, 114);
  assert.ok(read('robots.txt').includes(`Sitemap: ${config.baseUrl}/sitemap.xml`));
});

test('página descobrir existe, tem canonical e entra no sitemap', () => {
  assert.ok(read('sensibilidade/descobrir/index.html').includes(`<link rel="canonical" href="${config.baseUrl}${B}/descobrir/">`));
  assert.ok(read('sitemap.xml').includes(`<loc>${config.baseUrl}${B}/descobrir/</loc>`));
});

test('descobrir tem os 3 desenhos da pegada e os passos', () => {
  const h = read('sensibilidade/descobrir/index.html');
  for (const g of ['palm', 'claw', 'fingertip']) assert.ok(h.includes(`data-pegada="${g}"`));
  assert.equal((h.match(/data-passo=/g) || []).length, 6);
  assert.ok(h.includes('id="games-data"'));
  assert.ok(h.includes('id="page-defaults"'));
});

test('descobrir mostra o aviso fixo no resultado', () => {
  assert.ok(read('sensibilidade/descobrir/index.html').includes('<p class="aviso-fixo">Ponto de partida recomendado, não uma regra. Teste no treino e ajuste aos poucos.</p>'));
});

test('descobrir não vem com opção marcada nem role spinbutton', () => {
  const h = read('sensibilidade/descobrir/index.html');
  assert.equal(/type="radio"[^>]*checked/.test(h), false);
  assert.equal(h.includes('spinbutton'), false);
});

test('menu aponta para a página nova', () => {
  assert.ok(read('index.html').includes('href="/sensibilidade/descobrir/"'));
});

test('páginas de par embutem games-data', () => {
  assert.ok(read(pp('valorant-para-cs2')).includes('id="games-data"'));
});

test('nenhum host fixo em templates, src ou build', () => {
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const f of [...walk('templates'), ...walk('src'), ...walk('build')]) assert.ok(!readFileSync(f, 'utf8').includes('fwgapps.com'), f);
});

test('nota maliciosa é escapada', async () => {
  const root = tmp();
  for (const p of ['data', 'templates', 'src', 'public', 'shared', 'site.config.json']) cpSync(p, join(root, p), { recursive: true });
  const g = JSON.parse(readFileSync('data/games.json', 'utf8'));
  g[0].nota = '<img src=x onerror=alert(1)>';
  writeFileSync(join(root, 'data/games.json'), JSON.stringify(g));
  const o = tmp();
  await build({ root, outDir: o });
  const html = readFileSync(join(o, pp('valorant-para-cs2')), 'utf8');
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img'));
});

const buildWith = async (patch) => {
  const root = tmp();
  for (const p of ['data', 'templates', 'src', 'public', 'shared']) cpSync(p, join(root, p), { recursive: true });
  writeFileSync(join(root, 'site.config.json'), JSON.stringify({ ...config, ...patch }));
  const o = tmp();
  await build({ root, outDir: o });
  return readFileSync(join(o, pp('valorant-para-cs2')), 'utf8');
};

test('flags desligadas: sem anúncio nem afiliado', () => {
  const html = read(pp('valorant-para-cs2'));
  for (const s of ['adsbygoogle', 'googlesyndication', 'sponsored', 'class="afiliados"']) assert.ok(!html.includes(s), s);
});

test('affiliateEnabled mostra o bloco com rel correto', async () => {
  const html = await buildWith({ affiliateEnabled: true, affiliateLinks: [{ titulo: 'Mouse X', url: 'https://example.com/x' }] });
  assert.ok(html.includes('class="afiliados"'));
  assert.ok(html.includes('rel="sponsored noopener"'));
  assert.ok(html.includes('https://example.com/x'));
});

test('adsEnabled mostra espaços, mas sem script de terceiros no HTML', async () => {
  const html = await buildWith({ adsEnabled: true, adsenseClient: 'ca-pub-1' });
  assert.equal((html.match(/class="anuncio"/g) || []).length, 2);
  assert.ok(!html.includes('googlesyndication'));
  assert.ok(html.includes('data-ads-enabled="true"'));
});

test('/sensibilidade/ redireciona para CS2 → Valorant e fica fora do sitemap', () => {
  const html = read('sensibilidade/index.html');
  assert.ok(html.includes('url=/sensibilidade/cs2-para-valorant/'));
  assert.ok(html.includes(`<link rel="canonical" href="${config.baseUrl}/sensibilidade/cs2-para-valorant/">`));
  assert.ok(html.includes('noindex'));
  assert.ok(!read('sitemap.xml').includes(`${config.baseUrl}/sensibilidade/</loc>`));
});
