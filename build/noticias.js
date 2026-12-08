import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { escapeHtml } from './render.js';

// Lê o formato escrito pela skill noticias-games: cabeçalho "chave: valor", lista de fontes e parágrafos.
export function parseNoticia(texto, arquivo) {
  const m = texto.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${arquivo}: falta o cabeçalho entre ---`);
  const campo = (k) => m[1].match(new RegExp(`^${k}: *(.*)$`, 'm'))?.[1].replace(/\s+#.*$/, '').replace(/^"(.*)"$/, '$1') ?? '';
  const n = {
    slug: arquivo.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/, ''),
    titulo: campo('titulo'),
    resumo: campo('resumo'),
    data: campo('data'),
    jogo: campo('jogo'),
    status: campo('status'),
    credito: campo('credito'),
    fontes: [...m[1].matchAll(/^ +- (https?:\/\/\S+)$/gm)].map((f) => f[1]),
    paragrafos: m[2].trim().split(/\n{2,}/),
  };
  for (const k of ['titulo', 'resumo', 'data']) if (!n[k]) throw new Error(`${arquivo}: falta ${k}`);
  return n;
}

// Só o que está aprovado e direto em content/noticias (rascunhos ficam na subpasta). Mais novas primeiro.
export function loadNoticias(root) {
  const dir = join(root, 'content/noticias');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.md'))
    .map((f) => parseNoticia(readFileSync(join(dir, f), 'utf8'), f))
    .filter((n) => n.status === 'aprovado')
    .map((n) => ({ ...n, banner: existsSync(join(root, 'public/noticias', `${n.slug}.jpg`)) ? `/assets/noticias/${n.slug}.jpg` : '' }))
    .sort((a, b) => b.data.localeCompare(a.data) || a.slug.localeCompare(b.slug));
}

const dataBr = (d) => d.split('-').reverse().join('/');
const meta = (n) => `<p class="meta">${n.jogo && n.jogo !== 'geral' ? `${escapeHtml(n.jogo)} · ` : ''}<time datetime="${escapeHtml(n.data)}">${escapeHtml(dataBr(n.data))}</time></p>`;
const img = (n, extra = '') => (n.banner ? `<img src="${n.banner}" alt="" width="920" height="430"${extra}>` : '');

export function listaNoticias(noticias) {
  if (!noticias.length) return '<div class="vazio"><p>A redação está chegando.</p></div>';
  return `<ul class="noticias">${noticias.map((n, i) => `<li><a href="/noticias/${n.slug}/">${img(n, i ? ' loading="lazy"' : '')}<div><h3>${escapeHtml(n.titulo)}</h3><p>${escapeHtml(n.resumo)}</p>${meta(n)}</div></a></li>`).join('')}</ul>`;
}

// Os destaques do topo são as mais novas; o resto vai para a lista com scroll infinito.
export const DESTAQUES = 5;

const LOTE = 6;
const itemFeed = (n) => `<li><a href="/noticias/${n.slug}/">${img(n, ' loading="lazy"')}<div><h3>${escapeHtml(n.titulo)}</h3><p>${escapeHtml(n.resumo)}</p>${meta(n)}</div></a></li>`;

export const lotesFeed = (noticias) => Array.from({ length: Math.ceil(noticias.length / LOTE) }, (_, i) => noticias.slice(i * LOTE, (i + 1) * LOTE).map(itemFeed).join(''));

export function feedNoticias(noticias) {
  const lotes = lotesFeed(noticias);
  if (!lotes.length) return '';
  return `<section class="mais" aria-labelledby="t-mais">
<h2 id="t-mais">Mais notícias</h2>
<ul class="feed">${lotes[0]}</ul>
<div id="fim-feed" role="status" data-lotes="${lotes.length}"></div>
</section>
<script type="module" src="/assets/feed.js"></script>`;
}

// Só para testar o layout (npm run build:teste). Nunca entram no build normal nem no deploy.
export function noticiasDeTeste(quantas) {
  return Array.from({ length: quantas }, (_, i) => ({
    slug: `teste-${i + 1}`,
    titulo: `Notícia de teste ${i + 1}: título para conferir o layout da lista`,
    resumo: 'Texto de exemplo, sem informação real.',
    data: '2026-11-01',
    jogo: 'Teste',
    credito: '',
    banner: '/assets/teste.svg', // imagem própria: repetir as das reais parece notícia duplicada
    fontes: [],
    paragrafos: ['Esta é uma notícia de teste, sem informação real.'],
  }));
}

export const paginaNoticia = (n) => `<article class="textos materia">
<h1>${escapeHtml(n.titulo)}</h1>
${meta(n)}
${img(n)}
${n.banner && n.credito ? `<p class="meta">Imagem: ${escapeHtml(n.credito)}</p>` : ''}
${n.paragrafos.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
<h2>Fontes</h2>
<ul>${n.fontes.map((f) => `<li><a href="${escapeHtml(f)}" rel="noopener" target="_blank">${escapeHtml(new URL(f).hostname.replace(/^www\./, ''))}</a></li>`).join('')}</ul>
<p><a href="/#noticias">Mais notícias</a></p>
</article>`;
