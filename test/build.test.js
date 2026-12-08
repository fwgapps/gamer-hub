import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build/build.js';
import { loadNoticias, parseNoticia, listaNoticias } from '../build/noticias.js';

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
  const pages = [...pairDirs.map(pp), 'index.html', 'sobre/index.html', 'privacidade/index.html'];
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
  assert.equal((sm.match(/<loc>/g) || []).length, 113 + loadNoticias('.').length);
  assert.ok(read('robots.txt').includes(`Sitemap: ${config.baseUrl}/sitemap.xml`));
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

test('home é um portal: notícias, ferramentas e o que vem depois', () => {
  const html = read('index.html');
  for (const s of ['hub gamer da FWG', 'id="noticias"', 'id="ferramentas"', 'Periféricos', 'Pro players']) assert.ok(html.includes(s), s);
  assert.ok(html.includes('class="botao" href="/sensibilidade/cs2-para-valorant/"'));
  assert.ok(!html.includes('id="games-data"'));
});

test('notícias aprovadas ganham página, banner e lugar na home', () => {
  const todas = loadNoticias('.');
  assert.ok(todas.length);
  for (const n of todas.slice(0, 5)) {
    assert.ok(read(`noticias/${n.slug}/index.html`).includes('Fontes'));
    assert.ok(read('index.html').includes(`href="/noticias/${n.slug}/"`));
    assert.ok(existsSync(join(out, n.banner.slice(1))), n.slug);
  }
});

test('notícia: rascunho não conta, HTML é escapado e lista vazia reserva o espaço', () => {
  const n = parseNoticia(['---', 'titulo: "<img>"', 'resumo: "r"', 'data: 2026-12-01', 'status: rascunho', '---', '', 'Texto.'].join(String.fromCharCode(13, 10)), '2026-12-01-x.md');
  assert.equal(n.status, 'rascunho');
  assert.equal(n.slug, 'x');
  assert.ok(listaNoticias([n]).includes('&lt;img&gt;'));
  assert.ok(listaNoticias([]).includes('A redação está chegando'));
});

test('notícias de teste: só com a opção, destaques no topo e o resto na lista', async () => {
  assert.ok(!read('index.html').includes('teste-1'));
  const o = tmp();
  await build({ root: '.', outDir: o, teste: 20 });
  const html = readFileSync(join(o, 'index.html'), 'utf8');
  const [topo, resto] = html.split('<ul class="feed">');
  assert.equal((resto.match(/<li>/g) || []).length >= 6, true);
  const lotes = readdirSync(join(o, 'assets/feed'));
  const lista = resto + lotes.map((f) => readFileSync(join(o, 'assets/feed', f), 'utf8')).join('');
  assert.equal((resto.split('</ul>')[0].match(/<li>/g) || []).length, 6);
  assert.ok(resto.includes(`data-lotes="${lotes.length + 1}"`));
  assert.equal((topo.match(/href="[/]noticias[/]/g) || []).length, 5);
  assert.equal((lista.match(/href="[/]noticias[/]/g) || []).length, loadNoticias('.').length + 20 - 5);
  assert.ok(lista.includes('id="fim-feed"'));
  for (const n of loadNoticias('.').slice(0, 5)) assert.ok(!lista.includes(n.banner) && !lista.includes(`noticias/${n.slug}/`), n.slug);
});
