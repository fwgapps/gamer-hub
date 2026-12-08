import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGames, getGame } from '../src/games.js';
import { pairs, pairSlug } from '../src/pairs.js';
import { pairContent } from '../src/content.js';
import { convertSens, cmPer360, inchesPer360, padPercent, padLegend } from '../src/convert.js';
import { loadNoticias, listaNoticias, feedNoticias, lotesFeed, noticiasDeTeste, paginaNoticia, porJogo, paginaJogo, DESTAQUES } from './noticias.js';
import { escapeHtml, fill, renderPage, renderSitemap, renderRobots } from './render.js';

// "<" escapado para o JSON não fechar o <script> nem virar HTML
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

export async function build({ root, outDir, teste = 0 }) {
  const config = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
  const games = loadGames(join(root, 'data/games.json'));
  const layout = readFileSync(join(root, 'templates/layout.html'), 'utf8');
  const tool = readFileSync(join(root, 'templates/tool.html'), 'utf8');
  rmSync(outDir, { recursive: true, force: true });
  const B = (config.basePath ?? '').replace(/^\/+|\/+$/g, '');
  const under = (p) => [B, p].filter(Boolean).join('/');
  const href = (p) => `/${under(p)}${under(p) ? '/' : ''}`;
  const paths = [];
  const write = (path, html) => {
    const dir = join(outDir, path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
    paths.push(`/${path}${path ? '/' : ''}`.replace('//', '/'));
  };
  const page = (path, title, description, bodyHtml) =>
    renderPage({ layout, config, path: `/${path}${path ? '/' : ''}`, title, description, bodyHtml });
  const slot = config.adsEnabled ? '<aside class="anuncio" aria-label="Publicidade"></aside>' : '';
  const afiliados = config.affiliateEnabled && config.affiliateLinks.length
    ? `<section class="afiliados"><h2>Equipamentos populares</h2><ul>${config.affiliateLinks.map((l) => `<li><a href="${escapeHtml(l.url)}" rel="sponsored noopener" target="_blank">${escapeHtml(l.titulo)}</a></li>`).join('')}</ul></section>`
    : '';
  const fmt = (n, dec) => n.toFixed(dec).replace('.', ',');
  const options = (sel) => games.map((g) => `<option value="${g.slug}"${g.slug === sel ? ' selected' : ''}>${escapeHtml(g.nome)}</option>`).join('');
  const toolHtml = (heading, d, extra) => {
    // resultado já calculado no build: a página nasce completa, sem salto de layout quando o JS roda
    const from = getGame(games, d.from), to = getGame(games, d.to);
    const cm = cmPer360(from.yaw, d.sens, d.dpi);
    return fill(tool, {
      heading,
      optionsDe: options(d.from),
      optionsPara: options(d.to),
      resSens: fmt(convertSens(from.yaw, d.sens, to.yaw), to.decimais),
      resCm: fmt(cm, 1),
      resIn: fmt(inchesPer360(cm), 1),
      barra: String(padPercent(cm)),
      padLegenda: padLegend(cm),
      nomeDe: from.nome,
      nomePara: to.nome,
      sensDefault: String(d.sens).replace('.', ','),
      extra,
      ad1: slot,
      ad2: slot,
      afiliados,
      gamesJson: safeJson(games),
      defaultsJson: safeJson({ ...d, base: href('') }),
    });
  };

  const dp = config.defaultPair ?? {};
  const defFrom = getGame(games, dp.from) ?? games[0];
  const defTo = getGame(games, dp.to) ?? games.find((g) => g !== defFrom);
  const defHref = href(pairSlug(defFrom, defTo));
  // o menu aponta direto para o par padrão: passar por /sensibilidade/ (redirecionamento) faz a tela piscar
  const direct = (l) => (l.href === href('') ? { ...l, href: defHref } : l);
  config.nav = config.nav?.map(direct);
  if (config.cta) config.cta = direct(config.cta);
  // /sensibilidade/ não tem conteúdo próprio: leva ao par padrão e não entra no sitemap
  mkdirSync(join(outDir, under('')), { recursive: true });
  writeFileSync(join(outDir, under(''), 'index.html'), renderPage({ layout, config, path: href(''), title: `${config.siteName}: conversor de sensibilidade`, description: 'Conversor de sensibilidade entre jogos.',
    extraHead: `<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${defHref}">`,
    bodyHtml: `<p><a href="${defHref}">Ir para o conversor</a></p>` }).replace(`href="${config.baseUrl}${href('')}"`, `href="${config.baseUrl}${defHref}"`));

  for (const { from, to } of pairs(games)) {
    const c = pairContent(from, to);
    const links = pairs(games).filter((p) => p.from === from || p.to === to).filter((p) => !(p.from === from && p.to === to));
    const extra = `<section class="textos">
<h2>Como a conta funciona</h2><p>${escapeHtml(c.conta)}</p><p class="formula">${escapeHtml(c.formula)}</p>
<table><caption>Valores prontos com 800 DPI</caption>
<thead><tr><th scope="col">${escapeHtml(from.nome)}</th><th scope="col">${escapeHtml(to.nome)}</th><th scope="col">cm por volta</th></tr></thead>
<tbody>${c.tabela.map((l) => `<tr>${l.map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>
<h2>Dicas</h2>${c.dicas.map((d) => `<p>${escapeHtml(d)}</p>`).join('')}
<h2>Perguntas frequentes</h2>${c.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}
<h2>Outras conversões</h2><ul class="pares">${links.map((p) => `<li><a href="${href(pairSlug(p.from, p.to))}">${escapeHtml(p.from.nome)} para ${escapeHtml(p.to.nome)}</a></li>`).join('')}</ul></section>`;
    write(under(pairSlug(from, to)), page(under(pairSlug(from, to)), c.title, c.description,
      toolHtml(c.title, { from: from.slug, to: to.slug, sens: from.sensExemplo, dpi: 800 }, extra)));
  }

  const reais = loadNoticias(root);
  const noticias = [...reais, ...noticiasDeTeste(teste)];
  write('', page('', `${config.siteName}: notícias, ferramentas e setups`, 'O hub gamer da FWG, em português: notícias, ferramentas e setups para quem joga.',
    fill(readFileSync(join(root, 'templates/home.html'), 'utf8'), { conversor: defHref, noticias: listaNoticias(noticias.slice(0, DESTAQUES)), mais: feedNoticias(noticias.slice(DESTAQUES)) })));
  for (const n of noticias) write(`noticias/${n.slug}`, page(`noticias/${n.slug}`, n.titulo, n.resumo, paginaNoticia(n, noticias)));
  // poucas notícias por jogo ainda: noindex e fora do sitemap, para não virar conteúdo fino
  for (const [slug, lista] of porJogo(noticias)) {
    const dir = join(outDir, 'jogos', slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), renderPage({ layout, config, path: `/jogos/${slug}/`, title: `Notícias de ${lista[0].jogo}`, description: `As notícias de ${lista[0].jogo} no ${config.siteName}.`, extraHead: '<meta name="robots" content="noindex">', bodyHtml: paginaJogo(lista) }));
  }
  write('sobre', page('sobre', `Sobre o ${config.siteName}`, 'O que é este conversor e de onde vêm as fórmulas.', readFileSync(join(root, 'templates/sobre.html'), 'utf8')));
  write('privacidade', page('privacidade', `Política de privacidade do ${config.siteName}`, 'Como tratamos dados, cookies e anúncios.', readFileSync(join(root, 'templates/privacidade.html'), 'utf8')));

  writeFileSync(join(outDir, 'sitemap.xml'), renderSitemap(config.baseUrl, paths));
  writeFileSync(join(outDir, 'robots.txt'), renderRobots(config.baseUrl));

  const assets = join(outDir, 'assets');
  mkdirSync(join(assets, 'feed'), { recursive: true });
  // lotes 2 em diante do scroll infinito; o primeiro já vai na home
  lotesFeed(noticias.slice(DESTAQUES)).forEach((html, i) => { if (i) writeFileSync(join(assets, 'feed', `${i + 1}.html`), html); });
  for (const [f, as] of [['convert.js', 'convert.js'], ['state.js', 'state.js'], ['consent.js', 'consent-logic.js']]) cpSync(join(root, 'src', f), join(assets, as));
  cpSync(join(root, 'shared/menu.js'), join(assets, 'fwg-menu.js'));
  if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), assets, { recursive: true });
  if (existsSync(join(root, 'cloudflare/_headers'))) cpSync(join(root, 'cloudflare/_headers'), join(outDir, '_headers'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build({ root: '.', outDir: 'dist', teste: process.argv.includes('--teste') ? 20 : 0 });
