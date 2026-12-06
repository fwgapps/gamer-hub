export const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// {{chave}} é escapado; {{{chave}}} é HTML já seguro.
export function fill(tpl, vars) {
  return tpl
    .replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => vars[k] ?? '')
    .replace(/\{\{(\w+)\}\}/g, (_, k) => escapeHtml(vars[k] ?? ''));
}

export function renderPage({ layout, config, path, title, description, bodyHtml, extraHead = '' }) {
  return fill(layout, {
    title,
    description,
    canonical: config.baseUrl + path,
    siteName: config.siteName,
    adsEnabled: String(config.adsEnabled),
    adsenseClient: config.adsenseClient,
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
