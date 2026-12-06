import { readFileSync } from 'node:fs';

const shared = (f) => readFileSync(new URL(`../shared/${f}`, import.meta.url), 'utf8');

export const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// {{chave}} é escapado; {{{chave}}} é HTML já seguro.
export function fill(tpl, vars) {
  return tpl
    .replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => vars[k] ?? '')
    .replace(/\{\{(\w+)\}\}/g, (_, k) => escapeHtml(vars[k] ?? ''));
}

// Cabeçalho, menu do celular e rodapé do FWG (shared/). As cores vêm do tema em src/tailwind.css.
function chrome(config) {
  const nav = config.nav ?? [];
  const brand = fill(shared('brand.html'), { segment: shared('segment.html') });
  const cta = config.cta ?? nav[0] ?? { href: '/', label: 'Início' };
  return {
    header: fill(shared('header.html'), {
      brand,
      ctaHref: cta.href, ctaLabel: cta.label, ctaIndex: String(nav.length),
      linksDesktop: nav.map((l) => `<a href="${escapeHtml(l.href)}" class="font-medium text-sm lg:text-base text-[#8B92A6] hover:text-white transition-colors">${escapeHtml(l.label)}</a>`).join(''),
      linksMobile: nav.map((l, i) => `<li class="fx" style="--i:${i}"><a href="${escapeHtml(l.href)}" class="group flex items-center gap-4 py-4 text-[32px] font-bold leading-tight tracking-[-0.02em] text-white transition-colors hover:text-setor-claro"><span class="h-2 w-2 shrink-0 rounded-full bg-setor transition-transform duration-300 group-hover:scale-150" style="box-shadow: 0 0 10px var(--color-setor);"></span>${escapeHtml(l.label)}</a></li>`).join(''),
    }),
    footer: fill(shared('footer.html'), {
      segmentLg: shared('segment-lg.html'), about: config.about ?? '', year: String(new Date().getFullYear()),
      linksFooter: nav.map((l) => `<a href="${escapeHtml(l.href)}" class="font-normal text-base text-[#C9CEDB] hover:text-setor transition-colors">${escapeHtml(l.label)}</a>`).join(''),
    }),
  };
}

export function renderPage({ layout, config, path, title, description, bodyHtml, extraHead = '' }) {
  return fill(layout, {
    title,
    description,
    canonical: config.baseUrl + path,
    siteName: config.siteName,
    adsEnabled: String(config.adsEnabled),
    adsenseClient: config.adsenseClient,
    ...chrome(config),
    body: bodyHtml,
    head: extraHead,
    analytics: config.analyticsScript ? `<script defer src="${escapeHtml(config.analyticsScript)}"></script>` : '',
  });
}

export function renderSitemap(baseUrl, paths) {
  const urls = paths.map((p) => `  <url><loc>${baseUrl}${p}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const renderRobots = (baseUrl) => `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
