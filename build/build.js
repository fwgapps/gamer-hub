import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGames } from '../src/games.js';
import { pairs, pairSlug } from '../src/pairs.js';
import { pairContent } from '../src/content.js';
import { escapeHtml, fill, renderPage, renderSitemap, renderRobots } from './render.js';

// "<" escapado para o JSON não fechar o <script> nem virar HTML
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

export async function build({ root, outDir }) {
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
  const toolHtml = (heading, d, extra) =>
    fill(tool, {
      heading,
      sensDefault: String(d.sens).replace('.', ','),
      extra,
      ad1: slot,
      ad2: slot,
      afiliados,
      gamesJson: safeJson(games),
      defaultsJson: safeJson({ ...d, base: href('') }),
    });

  const first = games[0], second = games[1];
  write(under(''), page(under(''), `${config.siteName}: conversor de sensibilidade entre jogos`,
    `Converta a sensibilidade do mouse entre ${games.map((g) => g.nome).join(', ')} mantendo o mesmo cm/360.`,
    toolHtml('Conversor de sensibilidade entre jogos', { from: first.slug, to: second.slug, sens: first.sensExemplo, dpi: 800 },
      `<section class="textos"><h2>Conversões disponíveis</h2><ul>${pairs(games).map((p) => `<li><a href="${href(pairSlug(p.from, p.to))}">${escapeHtml(p.from.nome)} para ${escapeHtml(p.to.nome)}</a></li>`).join('')}</ul></section>`)));

  for (const { from, to } of pairs(games)) {
    const c = pairContent(from, to);
    const links = pairs(games).filter((p) => p.from === from || p.to === to).filter((p) => !(p.from === from && p.to === to));
    const extra = `<section class="textos">${c.sections.map((s) => `<h2>${escapeHtml(s.h)}</h2><p>${escapeHtml(s.p)}</p>`).join('')}
<h2>Perguntas frequentes</h2>${c.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}
<h2>Outras conversões</h2><ul>${links.map((p) => `<li><a href="${href(pairSlug(p.from, p.to))}">${escapeHtml(p.from.nome)} para ${escapeHtml(p.to.nome)}</a></li>`).join('')}</ul></section>`;
    write(under(pairSlug(from, to)), page(under(pairSlug(from, to)), c.title, c.description,
      toolHtml(c.title, { from: from.slug, to: to.slug, sens: from.sensExemplo, dpi: 800 }, extra)));
  }

  write('', page('', `${config.siteName}: ferramentas para gamers`, 'Ferramentas gratuitas para jogadores, em português.',
    `<h1>${escapeHtml(config.siteName)}</h1><section class="textos"><h2>Ferramentas</h2><ul><li><a href="${href('')}">Conversor de sensibilidade entre jogos</a></li></ul></section>`));
  write('sobre', page('sobre', `Sobre o ${config.siteName}`, 'O que é este conversor e de onde vêm as fórmulas.', readFileSync(join(root, 'templates/sobre.html'), 'utf8')));
  write('privacidade', page('privacidade', `Política de privacidade do ${config.siteName}`, 'Como tratamos dados, cookies e anúncios.', readFileSync(join(root, 'templates/privacidade.html'), 'utf8')));

  writeFileSync(join(outDir, 'sitemap.xml'), renderSitemap(config.baseUrl, paths));
  writeFileSync(join(outDir, 'robots.txt'), renderRobots(config.baseUrl));

  const assets = join(outDir, 'assets');
  mkdirSync(assets, { recursive: true });
  for (const [f, as] of [['convert.js', 'convert.js'], ['state.js', 'state.js'], ['consent.js', 'consent-logic.js']]) cpSync(join(root, 'src', f), join(assets, as));
  if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), assets, { recursive: true });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build({ root: '.', outDir: 'dist' });
