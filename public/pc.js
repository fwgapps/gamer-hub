// "Meu PC roda?": compara o PC do leitor com a tabela de requisitos da notícia. Tudo só no navegador.
// As pontuações vêm de assets/hardware.json (fonte em docs/fontes-hardware.md); peça fora da lista fica sem cor.
const normal = (s) => s.toLowerCase().replace(/\((r|tm)\)/g, '').replace(/\s+/g, ' ');
const apelido = (nome) => normal(nome).replace(/^(geforce|radeon) /, '');
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Peças da lista citadas num texto como "GTX 1660, RX 5500 XT ou Arc A580". A mais longa vence ("RX 5700 XT" não vira "RX 5700").
export function pecasCitadas(texto, pecas) {
  let resto = normal(texto);
  return [...pecas].filter((p) => !p.nome.includes('('))
    .sort((a, b) => apelido(b.nome).length - apelido(a.nome).length)
    .filter((p) => {
      const re = new RegExp(`(?<![a-z0-9])${escapar(apelido(p.nome))}(?![a-z0-9])`);
      if (!re.test(resto)) return false;
      resto = resto.replace(re, ' ');
      return true;
    });
}

// bom = atende o recomendado; minimo = só o mínimo; ruim = não atende; null = faltou informação.
export const nivel = (valor, min, rec) => (valor == null || min == null || rec == null ? null : valor >= rec ? 'bom' : valor >= min ? 'minimo' : 'ruim');

// Os requisitos citam peças equivalentes: basta alcançar a de menor pontuação entre elas.
const piso = (texto, pecas) => {
  const p = pecasCitadas(texto, pecas).map((x) => x.pontos);
  return p.length ? Math.min(...p) : null;
};
const numero = (texto) => Number(texto.match(/\d+/)?.[0]) || null;

// linhas: { 'Processador': [textoMinimo, textoRecomendado], ... }; pc: respostas do formulário.
export function avaliar(pc, linhas, hardware) {
  const pontos = (lista, nome) => lista.find((p) => p.nome === nome)?.pontos ?? null;
  const r = {};
  for (const [item, [min, rec]] of Object.entries(linhas)) {
    if (item === 'Processador') r[item] = nivel(pontos(hardware.processadores, pc.cpu), piso(min, hardware.processadores), piso(rec, hardware.processadores));
    if (item === 'Placa de vídeo') r[item] = nivel(pontos(hardware.placas, pc.gpu), piso(min, hardware.placas), piso(rec, hardware.placas));
    if (item === 'Memória') r[item] = nivel(Number(pc.ram) || null, numero(min), numero(rec));
    if (item === 'Sistema') r[item] = nivel(pc.so ? Number(pc.so) : null, numero(min), numero(rec));
    if (item === 'Armazenamento') {
      const serve = (texto) => Number(pc.livre) >= numero(texto) && (!/ssd/i.test(texto) || pc.ssd === 'sim');
      r[item] = !pc.ssd || !pc.livre ? null : serve(rec) ? 'bom' : serve(min) ? 'minimo' : 'ruim';
    }
  }
  return r;
}

// Nome da placa como o navegador informa (WebGL) → nome na lista.
export function placaDetectada(renderer, placas) {
  const texto = normal(renderer);
  const notebook = texto.includes('laptop gpu');
  const achadas = placas.filter((p) => p.nome.includes('(notebook)') === notebook)
    .filter((p) => new RegExp(`(?<![a-z0-9])${escapar(apelido(p.nome.replace(/ \(.*\)$/, '')))}(?![a-z0-9])(?! (ti|super|xt|xtx)(?![a-z]))`).test(texto));
  return achadas.sort((a, b) => b.nome.length - a.nome.length)[0]?.nome ?? '';
}

const ROTULOS = { bom: '✓ recomendado', minimo: '~ só o mínimo', ruim: '✗ não atende' };
const CHAVE = 'fwg-pc';

async function detectar(hardware) {
  const achado = {};
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) return achado; // no celular não há o que detectar do PC
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  if (info) achado.gpu = placaDetectada(gl.getParameter(info.UNMASKED_RENDERER_WEBGL), hardware.placas);
  try {
    const ua = await navigator.userAgentData?.getHighEntropyValues(['platformVersion']);
    if (navigator.userAgentData?.platform === 'Windows') achado.so = Number(ua.platformVersion.split('.')[0]) >= 13 ? '11' : '10';
  } catch { /* navegador sem essa informação */ }
  return achado;
}

const opcoes = (pares) => `<option value="">Não sei</option>${pares.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}`;
const pecas = (lista) => opcoes(lista.map((p) => p.nome).sort((a, b) => a.localeCompare(b, 'pt', { numeric: true })).map((n) => [n, n]));

function formulario(hardware) {
  const d = document.createElement('dialog');
  d.className = 'pc-form';
  d.setAttribute('aria-labelledby', 't-pc');
  d.innerHTML = `<form method="dialog">
<h2 id="t-pc">Meu PC roda?</h2>
<p>Preencha com os dados do seu PC. No Windows, Ctrl+Shift+Esc → Desempenho mostra processador, placa e memória.</p>
<label>Processador<select name="cpu">${pecas(hardware.processadores)}</select></label>
<label>Placa de vídeo<select name="gpu">${pecas(hardware.placas)}</select></label>
<label>Memória RAM<select name="ram">${opcoes([4, 6, 8, 12, 16, 24, 32, 64].map((g) => [g, `${g} GB`]))}</select></label>
<label>Sistema<select name="so">${opcoes([['11', 'Windows 11'], ['10', 'Windows 10'], ['8', 'Windows mais antigo']])}</select></label>
<label>Tem SSD?<select name="ssd">${opcoes([['sim', 'Sim'], ['nao', 'Não']])}</select></label>
<label>Espaço livre (GB)<input name="livre" type="number" min="0" inputmode="numeric"></label>
<div><button value="cancelar">Cancelar</button> <button value="ok" class="principal">Comparar</button></div>
</form>`;
  document.body.append(d);
  return d;
}

async function iniciar(secao) {
  const botao = secao.querySelector('.meu-pc');
  const veredito = secao.querySelector('.veredito');
  const trs = [...secao.querySelectorAll('tbody tr')];
  const linhas = Object.fromEntries(trs.map((tr) => [tr.cells[0].textContent.trim(), [tr.cells[1].textContent, tr.cells[2].textContent]]));
  const itens = trs.map((tr) => tr.cells[0].textContent.trim());
  const hardware = await (await fetch('/assets/hardware.json')).json();
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* sem armazenamento: pergunta de novo */ }

  const pintar = () => {
    const r = avaliar(salvo, linhas, hardware);
    trs.forEach((tr, i) => {
      const n = r[itens[i]];
      tr.className = n ? `nivel-${n}` : '';
      tr.cells[0].querySelector('small')?.remove();
      if (n) tr.cells[0].append(Object.assign(document.createElement('small'), { textContent: ROTULOS[n] }));
    });
    const vistos = Object.values(r);
    const incompleto = vistos.includes(null);
    const geral = vistos.includes('ruim') ? 'ruim' : incompleto ? null : vistos.includes('minimo') ? 'minimo' : 'bom';
    veredito.className = `veredito ${geral ? `nivel-${geral}` : ''}`;
    veredito.textContent = {
      bom: 'Seu PC atende os requisitos recomendados.',
      minimo: 'Seu PC roda, mas fica abaixo do recomendado em algum item.',
      ruim: 'Seu PC não atende o mínimo em algum item.',
    }[geral] ?? 'Faltou informação para dar a resposta completa.';
    botao.textContent = 'Refazer';
  };

  const dialogo = formulario(hardware);
  const form = dialogo.querySelector('form');
  const preencher = (dados) => {
    for (const [k, v] of Object.entries(dados)) if (form.elements[k]) form.elements[k].value = v;
  };
  botao.addEventListener('click', async () => {
    form.reset();
    preencher(salvo ?? await detectar(hardware));
    dialogo.returnValue = '';
    dialogo.showModal();
  });
  dialogo.addEventListener('close', () => {
    if (dialogo.returnValue !== 'ok') return;
    salvo = Object.fromEntries(new FormData(form));
    try { localStorage.setItem(CHAVE, JSON.stringify(salvo)); } catch { /* sem armazenamento: vale só nesta visita */ }
    pintar();
  });
  botao.hidden = false;
  if (salvo) pintar();
}

if (globalThis.document) {
  const secao = document.querySelector('.requisitos');
  if (secao) iniciar(secao);
}
