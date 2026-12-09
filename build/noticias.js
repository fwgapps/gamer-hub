import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { escapeHtml } from './render.js';

// Lê o formato escrito pela skill noticias-games: cabeçalho "chave: valor", listas (fontes, placar, requisitos, lojas) e blocos de texto.
export function parseNoticia(texto, arquivo) {
  const m = texto.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${arquivo}: falta o cabeçalho entre ---`);
  const campo = (k) => m[1].match(new RegExp(`^${k}: *(.*)$`, 'm'))?.[1].replace(/\s+#.*$/, '').replace(/^"(.*)"$/, '$1') ?? '';
  // itens "  - x" logo abaixo da própria chave, para item do placar não virar fonte nem o contrário;
  // linha em branco ou "#" no meio não encerra a lista, senão uma fonte sumiria sem aviso
  const lista = (k) => m[1].match(new RegExp(`^${k}:.*\n((?:(?: +- .*|[ \t]*(?:#.*)?)(?:\n|$))*)`, 'm'))?.[1]
    .match(/(?<=^ +- ).*$/gm)?.map((v) => v.trim().replace(/^"(.*)"$/, '$1')) ?? [];
  // colunas separadas por " | " (com espaços, para "Xbox Series X|S" não quebrar)
  const colunas = (k, nomes, minimo = nomes.length) => lista(k).map((item) => {
    const v = item.split(/\s+\|\s+/).map((c) => c.trim());
    if (v.length < minimo || v.length > nomes.length || v.some((c) => !c)) throw new Error(`${arquivo}: item de ${k} sem "${nomes.join(' | ')}": ${item}`);
    return Object.fromEntries(v.map((c, i) => [nomes[i], c]));
  });
  const n = {
    slug: arquivo.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/, ''),
    titulo: campo('titulo'),
    resumo: campo('resumo'),
    data: campo('data'),
    jogo: campo('jogo'),
    status: campo('status'),
    credito: campo('credito'),
    fontes: lista('fontes').filter((f) => /^https?:\/\/\S+$/.test(f)),
    placar: colunas('placar', ['valor', 'legenda', 'icone'], 2),
    requisitos: colunas('requisitos', ['item', 'minimo', 'recomendado']),
    lojas: colunas('lojas', ['plataforma', 'loja', 'url']),
    fps: colunas('fps', ['fps', 'cena', 'processador', 'placa', 'memoria']),
    steamdeck: campo('steamdeck'),
    steamos: campo('steamos'),
    macos: campo('macos'),
    paragrafos: m[2].trim().split(/\n{2,}/),
  };
  for (const p of n.placar) if (p.icone && !ICONES[p.icone] && !FIGURAS[p.icone]) throw new Error(`${arquivo}: ícone do placar desconhecido: ${p.icone}`);
  for (const l of n.lojas) if (!/^https:\/\/\S+$/.test(l.url)) throw new Error(`${arquivo}: loja sem link https: ${l.url}`);
  for (const [k, valores] of Object.entries(SISTEMAS)) if (n[k] && !valores[n[k]]) throw new Error(`${arquivo}: ${k} deve ser ${Object.keys(valores).join(' ou ')}`);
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
const temJogo = (n) => Boolean(n.jogo) && n.jogo !== 'geral';
const dataHtml = (n) => `<time datetime="${escapeHtml(n.data)}">${escapeHtml(dataBr(n.data))}</time>`;
const meta = (n) => `<p class="meta">${temJogo(n) ? `${escapeHtml(n.jogo)} · ` : ''}${dataHtml(n)}</p>`;
const img = (n, extra = '') => (n.banner ? `<img src="${n.banner}" alt="" width="920" height="430"${extra}>` : '');

export function listaNoticias(noticias) {
  if (!noticias.length) return '<div class="vazio"><p>A redação está chegando.</p></div>';
  return `<ul class="noticias">${noticias.map((n, i) => `<li><a href="/noticias/${n.slug}/">${img(n, i ? ' loading="lazy"' : '')}<div><h3>${escapeHtml(n.titulo)}</h3><p>${escapeHtml(n.resumo)}</p>${meta(n)}</div></a></li>`).join('')}</ul>`;
}

// Os destaques do topo são as mais novas; o resto vai para a lista com scroll infinito.
export const DESTAQUES = 5;

const LOTE = 6;
const itemFeed = (n, attrs = '') => `<li${attrs}><a href="/noticias/${n.slug}/">${img(n, ' loading="lazy"')}<div><h3>${escapeHtml(n.titulo)}</h3><p>${escapeHtml(n.resumo)}</p>${meta(n)}</div></a></li>`;

export const lotesFeed = (noticias) => Array.from({ length: Math.ceil(noticias.length / LOTE) }, (_, i) => noticias.slice(i * LOTE, (i + 1) * LOTE).map((n) => itemFeed(n)).join(''));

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
    placar: [],
    requisitos: [],
    lojas: [],
    paragrafos: ['Esta é uma notícia de teste, sem informação real.'],
  }));
}

// Outros sistemas além do Windows: só aparece o que a notícia informa. [texto, nível (cor e marca)]
const SISTEMAS = {
  macos: { 'sem-versao': ['Sem versão', 'ruim'] },
  steamos: { compativel: ['Compatível', 'bom'], 'sem-suporte': ['Sem suporte', 'ruim'] },
  steamdeck: { verificado: ['Verificado', 'bom'], jogavel: ['Com ressalvas', 'minimo'], 'sem-suporte': ['Sem suporte', 'ruim'] },
};
// [nome exibido, ícone em public/sistemas]
const NOMES_SISTEMAS = { macos: ['macOS', 'apple'], steamos: ['Linux', 'linux'], steamdeck: ['Steam Deck', 'steamdeck'] };

const ICONES = {
  pessoas: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-4 3.2-6 6.5-6s5.7 2 6.5 6M16 5a3.5 3.5 0 010 6.5M18 14c2 .8 3.2 2.8 3.5 6"/>',
  preco: '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  musica: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
};
// Figuras feitas da arte de um jogo (recortes e posições em src/style.css): nome → quantos círculos.
const FIGURAS = { 'rayman-pessoas': 4, 'rayman-preco': 1, 'rayman-fases': 4 };
const icone = (nome) => {
  if (!nome) return '';
  if (FIGURAS[nome]) return `<span class="figura ${nome}" aria-hidden="true">${'<i></i>'.repeat(FIGURAS[nome])}</span>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`;
};

const PLATAFORMAS = { PC: 'pc', 'PlayStation 5': 'ps', 'Xbox Series X|S': 'xbox', 'Nintendo Switch 2': 'switch' };

// Plataforma citada no texto: com uma loja vira link (↗); com várias abre um menu (popover, funciona sem JavaScript).
function plataforma(nome, itens, id) {
  const classe = `plataforma ${PLATAFORMAS[nome]}`;
  const da = itens.filter((l) => l.plataforma === nome);
  if (!da.length) return `<span class="${classe}">${nome}</span>`;
  const link = (l, atributos, texto) => `<a${atributos} href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${texto}<sup aria-hidden="true">↗</sup></a>`;
  if (da.length === 1) return link(da[0], ` class="${classe}"`, nome);
  return `<button type="button" class="${classe}" popovertarget="${id}">${nome}<sup aria-hidden="true">▾</sup></button><span class="menu-lojas" id="${id}" popover>${da.map((l) => link(l, '', escapeHtml(l.loja))).join('')}</span>`;
}

// No texto: "**trecho**" vira negrito, "~Nome do jogo~" ganha sublinhado tracejado, "[nome](https://...)" vira link e "{PlayStation 5}" vira o nome da plataforma, com as lojas dela.
const inline = (texto, itens, proximoId) => escapeHtml(texto)
  .replace(/\[([^\]]+)\]\((https:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/~([^~<>"/]+)~/g, '<cite class="jogo">$1</cite>')
  .replace(/\{([^{}]+)\}/g, (tudo, nome) => (PLATAFORMAS[nome] ? plataforma(nome, itens, proximoId()) : tudo));

function outrosSistemas(n) {
  const itens = Object.keys(SISTEMAS).filter((k) => n[k]);
  if (!itens.length) return '';
  const item = (nome, icone, [texto, nivel]) => `<div class="nivel-${nivel}"><dt><span class="icone-so ${icone}" aria-hidden="true"></span>${nome}</dt><dd>${texto}</dd></div>`;
  return `<dl class="sistemas">${item('Windows', 'windows', ['Compatível', 'bom'])}${itens.map((k) => item(...NOMES_SISTEMAS[k], SISTEMAS[k][n[k]])).join('')}</dl>
${n.steamos || n.steamdeck ? '<p class="meta">Linux e Steam Deck: avaliação da Valve (SteamOS).</p>' : ''}`;
}

const requisitos = ({ requisitos: linhas, ...n }) => (linhas.length ? `<section class="requisitos" data-steamdeck="${n.steamdeck ?? ''}" data-steamos="${n.steamos ?? ''}" data-macos="${n.macos ?? ''}" data-fps="${escapeHtml(JSON.stringify(n.fps ?? []))}">
<h2>Requisitos no PC</h2>
${outrosSistemas(n)}
<div class="rolagem"><table><thead><tr><td></td><th scope="col">Mínimos</th><th scope="col">Recomendados</th></tr></thead>
<tbody>${linhas.map((r) => `<tr><th scope="row">${escapeHtml(r.item)}</th><td>${escapeHtml(r.minimo)}</td><td>${escapeHtml(r.recomendado)}</td></tr>`).join('')}</tbody></table></div>
<p class="legenda meta" aria-hidden="true"><span class="nivel-bom">✓ recomendado</span><span class="nivel-minimo">! só o mínimo</span><span class="nivel-ruim">✗ não atende</span></p>
<p class="veredito" role="status"></p>
<p class="previsao" role="status"></p>
<button type="button" class="meu-pc principal" hidden>Meu PC roda?</button>
<p class="meta">Estimativa, com pontuações do <a href="https://technical.city" target="_blank" rel="noopener">Technical.city</a>.</p>
</section>
<script type="module" src="/assets/pc.js"></script>` : '');

// Um botão por loja, só com o logo (public/lojas); loja sem logo aparece pelo nome.
const LOGOS = { Steam: 'steam', 'Epic Games': 'epicgames', 'Ubisoft Store': 'ubisoft', 'Microsoft Store': 'microsoftstore', 'PlayStation Store': 'playstation', Xbox: 'xbox', 'Nintendo eShop': 'nintendoswitch' };

function lojas(itens) {
  if (!itens.length) return '';
  const botao = (l) => {
    const nome = escapeHtml(`${l.loja} (${l.plataforma})`);
    const dentro = LOGOS[l.loja] ? `<img class="${LOGOS[l.loja]}" src="/assets/lojas/${LOGOS[l.loja]}.svg" alt="" width="32" height="32">` : escapeHtml(l.loja);
    return `<li><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" aria-label="${nome}" title="${nome}">${dentro}</a></li>`;
  };
  return `<section class="lojas">
<h2>Onde comprar</h2>
<ul>${itens.map(botao).join('')}</ul>
</section>`;
}

// "::imagem arquivo.jpg | legenda" (arquivo em public/noticias) e "::trailer idDoYouTube | título | capa.jpg" (capa opcional).
// O trailer nasce como link (com a capa, se houver): o YouTube só é carregado no clique (public/leia.js).
function midia(linha) {
  const img = linha.match(/^::imagem ([\w-]+\.jpg) *\| *(.+)$/);
  if (img) return `<figure><img src="/assets/noticias/${img[1]}" alt="${escapeHtml(img[2])}" width="1920" height="1080" loading="lazy"><figcaption class="meta">${escapeHtml(img[2])}</figcaption></figure>`;
  const video = linha.match(/^::trailer ([\w-]{11}) *\| *([^|]+?) *(?:\| *([\w-]+\.jpg))?$/);
    if (video) return `<figure class="trailer"><a href="https://www.youtube.com/watch?v=${video[1]}" data-video="${video[1]}" data-titulo="${escapeHtml(video[2])}" target="_blank" rel="noopener">${video[3] ? `<img src="/assets/noticias/${video[3]}" alt="" width="1920" height="1080" loading="lazy">` : ''}<span>▶ Assistir ao vídeo</span></a><figcaption class="meta">${escapeHtml(video[2])} · YouTube</figcaption></figure>`;
  return `<p>${escapeHtml(linha)}</p>`;
}

// Só "## ", "- " e "::" viram marcação, mesmo sem linha em branco em volta; o resto é parágrafo.
function corpo(blocos, itens) {
  let n = 0;
  const proximoId = () => `lojas-${++n}`;
  const em = (texto) => inline(texto, itens, proximoId);
  return (blocos.join('\n\n').match(/^## .*$|^::.*$|^- .*(?:\n- .*)*|^(?!## |- |::).*\S.*(?:\n(?!## |- |::).*\S.*)*/gm) ?? [])
  .map((b) => {
    if (b.startsWith('::')) return midia(b.trimEnd());
    if (b.startsWith('## ')) return `<h2>${escapeHtml(b.slice(3))}</h2>`;
    if (b.startsWith('- ')) return `<ul>${b.split('\n').map((l) => `<li>${em(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${em(b)}</p>`;
  }).join('\n');
}

const minutos = (blocos) => Math.max(1, Math.round((blocos.join('\n').replace(/^::.*$/gm, '').replace(/^(## |- )/gm, '').match(/\S+/g)?.length ?? 0) / 200));

export const slugJogo = (jogo) => jogo.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Uma entrada por jogo (as "geral" ficam de fora), mantendo a ordem das notícias.
export const porJogo = (noticias) => noticias.filter(temJogo).reduce((m, n) => m.set(slugJogo(n.jogo), [...(m.get(slugJogo(n.jogo)) ?? []), n]), new Map());

export const paginaJogo = (noticias) => `<div class="inicio">
<h1>Notícias de ${escapeHtml(noticias[0].jogo)}</h1>
<h2 class="sr-only">Lista de notícias</h2>
${listaNoticias(noticias)}
</div>`;

// Mostra 3: as do mesmo jogo e depois as mais novas. As demais vão ocultas para public/leia.js reordenar pelo gosto do leitor.
// shortcut: só 12 candidatas por página; com muitas notícias, o jogo preferido pode ficar de fora.
function leiaTambem(n, noticias) {
  const mesmo = (o) => Number(temJogo(n) && o.jogo === n.jogo);
  const outras = noticias.filter((o) => o.slug !== n.slug).sort((a, b) => mesmo(b) - mesmo(a)).slice(0, 12);
  if (!outras.length) return '';
  return `<section class="leia">
<h2>Leia também</h2>
<ul class="relacionadas">${outras.map((o, i) => itemFeed(o, ` data-jogo="${temJogo(o) ? slugJogo(o.jogo) : ''}" data-rel="${mesmo(o)}"${i < 3 ? '' : ' hidden'}`)).join('')}</ul>
</section>`;
}

export const paginaNoticia = (n, noticias = []) => `<article class="textos materia" data-jogo="${temJogo(n) ? slugJogo(n.jogo) : ''}">
${n.banner ? `<figure class="topo" style="--capa:url('${n.banner}')">${img(n)}${n.credito ? `<figcaption class="meta">Imagem: ${escapeHtml(n.credito)}</figcaption>` : ''}</figure>` : ''}
${temJogo(n) ? `<p class="etiqueta"><a href="/jogos/${slugJogo(n.jogo)}/">${escapeHtml(n.jogo)}</a></p>` : ''}
<h1>${escapeHtml(n.titulo)}</h1>
<p class="abertura">${escapeHtml(n.resumo)}</p>
<p class="meta">${dataHtml(n)} · ${minutos(n.paragrafos)} min de leitura</p>
${n.placar.length ? `<ul class="placar" aria-label="Números da notícia">${n.placar.map((p) => `<li>${icone(p.icone)}<b>${escapeHtml(p.valor)}</b> <span>${escapeHtml(p.legenda)}</span></li>`).join('')}</ul>` : ''}
<div class="corpo">
${corpo(n.paragrafos, n.lojas)}
</div>
${requisitos(n)}
${lojas(n.lojas)}
<section class="fontes">
<h2>Fontes</h2>
<ul>${n.fontes.map((f) => `<li><a href="${escapeHtml(f)}" rel="noopener" target="_blank">${escapeHtml(new URL(f).hostname.replace(/^www\./, ''))}</a></li>`).join('')}</ul>
</section>
${leiaTambem(n, noticias)}
</article>
<script type="module" src="/assets/leia.js"></script>`;
