import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build/build.js';
import { loadNoticias, parseNoticia, listaNoticias, paginaNoticia } from '../build/noticias.js';
import { ordenar } from '../public/leia.js';
import { pecasCitadas, avaliar, placaDetectada, resumo, preverFps } from '../public/pc.js';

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

const md = (cabecalho, corpo) => ['---', 'titulo: "t"', 'resumo: "r"', 'data: 2026-12-01', ...cabecalho, '---', '', ...corpo].join('\r\n');

test('matéria: placar, subtítulo e lista, tudo escapado', () => {
  const n = parseNoticia(md(['placar:', '  - https://valor | <b>', '  - <u>1 | dois', 'fontes:', '  - https://fonte.com/a'],
    ['Abre.', '## <i>Sub', '- um', '- <u>']), '2026-12-01-x.md');
  assert.deepEqual(n.placar, [{ valor: 'https://valor', legenda: '<b>' }, { valor: '<u>1', legenda: 'dois' }]);
  assert.throws(() => parseNoticia(md(['placar:', '  - sem legenda'], ['x']), 'w.md'), /placar/);
  assert.deepEqual(n.fontes, ['https://fonte.com/a']);
  const html = paginaNoticia(n);
  for (const s of ['class="placar"', '&lt;b&gt;', '&lt;u&gt;1', '<h2>&lt;i&gt;Sub</h2>', '<li>um</li><li>&lt;u&gt;</li>', '1 min de leitura']) assert.ok(html.includes(s), s);
  assert.ok(!html.includes('Leia também'));
  assert.deepEqual(parseNoticia(md(['fontes:', '  - https://a.com', '', '# nota', '  - https://b.com'], ['x']), 'z.md').fontes, ['https://a.com', 'https://b.com']);
  assert.ok(!paginaNoticia(parseNoticia(md([], ['Só texto.']), '2026-12-01-y.md')).includes('class="placar"'));
});

test('matéria: ícones, plataformas, links no texto, requisitos e lojas', () => {
  const n = parseNoticia(md(['placar:', '  - 4 | juntos | pessoas',
    'requisitos:', '  - Memória | 8 GB | <16> GB',
    'lojas:', '  - PC | Steam | https://a.com/x', '  - PC | Epic | https://b.com', '  - Xbox Series X|S | Xbox | https://c.com'],
    ['{PC} e {Xbox Series X|S} e {Outra} com [Rayman](https://pt.wikipedia.org/wiki/Rayman_(jogo)) e [mau](javascript:alert(1)).']), 'k.md');
  assert.deepEqual(n.lojas[2], { plataforma: 'Xbox Series X|S', loja: 'Xbox', url: 'https://c.com' });
  const html = paginaNoticia(n);
  for (const s of ['<svg', 'class="plataforma pc" popovertarget="lojas-1">PC<sup aria-hidden="true">▾</sup></button>', 'id="lojas-1" popover><a href="https://a.com/x"', '<a class="plataforma xbox" href="https://c.com"', 'Xbox Series X|S<sup aria-hidden="true">↗</sup></a>', '{Outra}',
    'href="https://pt.wikipedia.org/wiki/Rayman_(jogo)"', '[mau](javascript:alert(1))', '&lt;16&gt; GB', 'class="meu-pc principal" hidden', 'aria-label="Steam (PC)"', 'src="/assets/lojas/xbox.svg"', '>Epic</a>']) assert.ok(html.includes(s), s);
  const figura = paginaNoticia(parseNoticia(md(['placar:', '  - 4 | juntos | rayman-pessoas'], ['x']), 'k.md'));
  assert.ok(figura.includes('<span class="figura rayman-pessoas" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'));
  assert.throws(() => parseNoticia(md(['placar:', '  - 1 | a | nada'], ['x']), 'k.md'), /ícone/);
  assert.throws(() => parseNoticia(md(['lojas:', '  - PC | Steam | javascript:x'], ['x']), 'k.md'), /https/);
});

test('meu PC roda: acha as peças citadas, compara e detecta a placa', () => {
  const hw = JSON.parse(readFileSync('public/hardware.json', 'utf8'));
  const citadas = (t, l) => pecasCitadas(t, l).map((p) => p.nome).sort();
  assert.deepEqual(citadas('RTX 2060 Super, RX 5700 ou Arc A750', hw.placas), ['Arc A750', 'GeForce RTX 2060 Super', 'Radeon RX 5700']);
  assert.deepEqual(citadas('Core i3-8100 ou Ryzen 3 3100', hw.processadores), ['Core i3-8100', 'Ryzen 3 3100']);
  const rayman = loadNoticias('.').find((n) => n.slug === 'rayman-legends-retold');
  const linhas = Object.fromEntries(rayman.requisitos.map((r) => [r.item, [r.minimo, r.recomendado]]));
  for (const [min, rec] of [linhas.Processador, linhas['Placa de vídeo']]) assert.ok(min && rec);
  const forte = { cpu: 'Ryzen 7 7800X3D', gpu: 'GeForce RTX 4070', ram: '32', so: '11', ssd: 'sim', livre: '100' };
  assert.deepEqual([...new Set(Object.values(avaliar(forte, linhas, hw)))], ['bom']);
  const fraco = avaliar({ cpu: 'Core i3-8100', gpu: 'GeForce GTX 1050', ram: '8', so: '10', ssd: 'nao', livre: '100' }, linhas, hw);
  assert.deepEqual([fraco.Processador, fraco['Placa de vídeo'], fraco['Memória'], fraco.Sistema, fraco.Armazenamento], ['minimo', 'ruim', 'minimo', 'minimo', 'ruim']);
  assert.equal(avaliar({}, linhas, hw).Processador, null);
  assert.equal(placaDetectada('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x2503) Direct3D11)', hw.placas), 'GeForce RTX 3060');
  assert.equal(placaDetectada('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Ti Direct3D11)', hw.placas), 'GeForce RTX 3060 Ti');
  assert.equal(placaDetectada('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11)', hw.placas), 'GeForce RTX 3060 (notebook)');
  assert.equal(placaDetectada('ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11)', hw.placas), 'Arc A750');
  assert.equal(placaDetectada('Apple GPU', hw.placas), '');
  const suporte = { steamdeck: rayman.steamdeck, macos: rayman.macos };
  assert.equal(resumo({ so: 'mac' }, {}, suporte).nivel, 'ruim');
  assert.equal(resumo({ so: 'mac' }, {}, {}).nivel, null);
  assert.equal(resumo({ so: 'deck' }, {}, suporte).nivel, 'bom');
  const linux = avaliar({ ...forte, so: 'linux' }, linhas, hw);
  assert.ok(!('Sistema' in linux));
  assert.match(resumo({ so: 'linux' }, linux, suporte).texto, /recomendados.*Proton/);
  const meta = (pc) => preverFps(pc, rayman.fps, hw)?.cena ?? null;
  assert.equal(meta(forte), '1440p no Alto'); // RTX 4070 não chega à 4080 do 4K
  assert.equal(meta({ ...forte, gpu: 'GeForce RTX 4090' }), '4K no Ultra');
  assert.equal(meta({ ...forte, ram: '8' }), '1080p no Baixo');
  assert.equal(meta({ ...forte, gpu: 'GeForce GTX 1050' }), null);
  assert.equal(meta({ ...forte, so: 'linux' }), null);
  assert.equal(meta({ ...forte, cpu: '' }), null);
  for (const f of rayman.fps) for (const [t, l] of [[f.processador, hw.processadores], [f.placa, hw.placas]]) assert.equal(pecasCitadas(t, l).length, t.split(/, | ou /).length, t);
  const pagina = paginaNoticia(rayman);
  for (const s of ['class="icone-so steamdeck" aria-hidden="true"></span>Steam Deck</dt><dd>Verificado</dd>', '<div class="nivel-ruim"><dt><span class="icone-so apple"']) assert.ok(pagina.includes(s), s);
  assert.throws(() => parseNoticia(md(['macos: talvez'], ['x']), 'k.md'), /macos/);
});

test('matéria: leia também traz 3, mesmo jogo primeiro e "geral" não conta', () => {
  const n = (slug, jogo) => ({ ...parseNoticia(md([`jogo: ${jogo}`], ['x']), `2026-12-01-${slug}.md`), banner: '' });
  const links = (atual, todas) => [...paginaNoticia(atual, todas).split('Leia também')[1].matchAll(/<li(?![^>]* hidden)[^>]*><a href="\/noticias\/(\w+)\//g)].map((m) => m[1]);
  const a = n('a', 'CS2');
  assert.deepEqual(links(a, [a, n('b', 'geral'), n('c', 'Dota'), n('d', 'CS2'), n('e', 'Dota')]), ['d', 'b', 'c']);
  const g = n('g', 'geral');
  assert.deepEqual(links(g, [g, n('c', 'Dota'), n('h', 'geral')]), ['c', 'h']);
});

test('jogo: etiqueta leva à página só dele, fora do sitemap', () => {
  const n = loadNoticias('.').find((x) => x.jogo === 'Valorant');
  const materia = read(`noticias/${n.slug}/index.html`);
  assert.ok(materia.includes('href="/jogos/valorant/"'));
  assert.ok(!materia.includes('>Mais notícias</a>'));
  const pagina = read('jogos/valorant/index.html');
  assert.ok(pagina.includes('noindex') && pagina.includes(`href="/noticias/${n.slug}/"`));
  for (const o of loadNoticias('.').filter((x) => x.jogo !== 'Valorant')) assert.ok(!pagina.includes(`noticias/${o.slug}/`), o.slug);
  assert.ok(!read('sitemap.xml').includes('/jogos/'));
});

test('leia também: mesmo jogo primeiro, depois o gosto do leitor, e o empate mantém a ordem', () => {
  const item = (id, jogo, rel = 0) => ({ id, dataset: { jogo, rel: String(rel) } });
  const itens = [item('a', ''), item('b', 'cs2'), item('c', 'dota'), item('d', 'x', 1), item('e', 'dota')];
  assert.deepEqual(ordenar(itens, { dota: 3, cs2: 1 }).map((i) => i.id), ['d', 'c', 'e', 'b', 'a']);
});

test('matéria: imagem e trailer no texto; o YouTube não carrega sem clique e as imagens existem', () => {
  const html = paginaNoticia({ ...parseNoticia(md([], ['a', '::imagem x-2.jpg | <b>', '::trailer abcdefghijk | T', '::imagem ../x.jpg | não', '::trailer ABCDEFGHIJK | U | c-2.jpg']), 'm.md'), banner: '/b.jpg' });
  for (const s of ['src="/assets/noticias/x-2.jpg"', 'alt="&lt;b&gt;"', 'data-video="abcdefghijk"', '<p>::imagem ../x.jpg', 'src="/assets/noticias/c-2.jpg"']) assert.ok(html.includes(s), s);
  assert.ok(!html.includes('<iframe'));
  assert.equal(html.split('src="/b.jpg"').length, 2); // a imagem do topo não se repete na capa do vídeo
  for (const n of loadNoticias('.')) {
    for (const [, f] of n.paragrafos.join('\n').matchAll(/^::(?:imagem |trailer .*\| *(?=[\w-]+\.jpg))([\w-]+\.jpg)/gm)) assert.ok(existsSync(join('public/noticias', f)), f);
  }
});

test('negrito e nome de jogo no texto', () => {
  const n = parseNoticia(md([], ['~Jogo X~ sai **hoje**, veja [Ana](https://pt.wikipedia.org/wiki/~ana).']), '2026-12-01-x.md');
  const html = paginaNoticia({ ...n, banner: '' });
  assert.ok(html.includes('<cite class="jogo">Jogo X</cite> sai <strong>hoje</strong>'));
  assert.ok(html.includes('href="https://pt.wikipedia.org/wiki/~ana"'));
});
