import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGames, getGame } from '../src/games.js';
import { pairs, pairSlug } from '../src/pairs.js';
import { pairContent } from '../src/content.js';
import { convertSens, cmPer360, inchesPer360, padPercent, padLegend } from '../src/convert.js';
import { escapeHtml, fill, renderPage, renderSitemap, renderRobots } from './render.js';

// "<" escapado para o JSON não fechar o <script> nem virar HTML
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

export async function build({ root, outDir }) {
  const config = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
  const games = loadGames(join(root, 'data/games.json'));
  const layout = readFileSync(join(root, 'templates/layout.html'), 'utf8');
  const tool = readFileSync(join(root, 'templates/tool.html'), 'utf8');
  const descobrir = readFileSync(join(root, 'templates/descobrir.html'), 'utf8');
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

  write('', page('', `${config.siteName}: ferramentas para gamers`, 'Ferramentas gratuitas para jogadores, em português.',
    `<h1>${escapeHtml(config.siteName)}</h1><section class="textos"><h2>Conversor de sensibilidade entre jogos</h2><p><a href="${defHref}">Abrir o conversor</a></p><ul>${pairs(games).map((p) => `<li><a href="${href(pairSlug(p.from, p.to))}">${escapeHtml(p.from.nome)} para ${escapeHtml(p.to.nome)}</a></li>`).join('')}</ul></section>`));
  write('sobre', page('sobre', `Sobre o ${config.siteName}`, 'O que é este conversor e de onde vêm as fórmulas.', readFileSync(join(root, 'templates/sobre.html'), 'utf8')));
  write(under('descobrir'), page(under('descobrir'), 'Descubra sua sensibilidade: ponto de partida recomendado', 'Responda 6 perguntas rápidas e receba uma faixa de cm por volta e a sensibilidade equivalente no seu jogo.',
    fill(descobrir, { heading: 'Descubra sua sensibilidade', optionsJogo: options(defFrom.slug), gamesJson: safeJson(games), defaultsJson: safeJson({ from: defFrom.slug, to: defTo.slug, base: href('') }) })));
  write('privacidade', page('privacidade', `Política de privacidade do ${config.siteName}`, 'Como tratamos dados, cookies e anúncios.', readFileSync(join(root, 'templates/privacidade.html'), 'utf8')));

  writeFileSync(join(outDir, 'sitemap.xml'), renderSitemap(config.baseUrl, paths));
  writeFileSync(join(outDir, 'robots.txt'), renderRobots(config.baseUrl));

  const assets = join(outDir, 'assets');
  mkdirSync(assets, { recursive: true });
  for (const [f, as] of [['convert.js', 'convert.js'], ['state.js', 'state.js'], ['consent.js', 'consent-logic.js'], ['recomendar.js', 'recomendar.js']]) cpSync(join(root, 'src', f), join(assets, as));
  cpSync(join(root, 'shared/menu.js'), join(assets, 'fwg-menu.js'));
  if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), assets, { recursive: true });
  if (existsSync(join(root, 'cloudflare/_headers'))) cpSync(join(root, 'cloudflare/_headers'), join(outDir, '_headers'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build({ root: '.', outDir: 'dist' });
