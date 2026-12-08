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
    if (item === 'Sistema' && pc.so !== 'linux') r[item] = nivel(pc.so ? Number(pc.so) : null, numero(min), numero(rec));
    if (item === 'Armazenamento') {
      const serve = (texto) => Number(pc.livre) >= numero(texto) && (!/ssd/i.test(texto) || pc.ssd === 'sim');
      r[item] = !pc.ssd || !pc.livre ? null : serve(rec) ? 'bom' : serve(min) ? 'minimo' : 'ruim';
    }
  }
  return r;
}

// Resposta geral. suporte: { steamdeck, steamos, macos } como anotado na notícia.
export function resumo(pc, resultado, suporte = {}) {
  if (pc.so === 'mac') {
    return suporte.macos === 'sem-versao'
      ? { nivel: 'ruim', texto: 'Este jogo não tem versão para macOS.' }
      : { nivel: null, texto: 'Não temos informação sobre macOS para este jogo.' };
  }
  if (pc.so === 'deck') {
    return {
      verificado: { nivel: 'bom', texto: 'Verificado pela Valve para o Steam Deck: pode jogar.' },
      jogavel: { nivel: 'minimo', texto: 'Roda no Steam Deck, com ressalvas apontadas pela Valve.' },
      'sem-suporte': { nivel: 'ruim', texto: 'A Valve marca o jogo como sem suporte no Steam Deck.' },
    }[suporte.steamdeck] ?? { nivel: null, texto: 'Não temos avaliação do Steam Deck para este jogo.' };
  }
  const vistos = Object.values(resultado);
  const geral = vistos.includes('ruim') ? 'ruim' : vistos.includes(null) || !vistos.length ? null : vistos.includes('minimo') ? 'minimo' : 'bom';
  const texto = {
    bom: 'Seu PC atende os requisitos recomendados.',
    minimo: 'Seu PC roda, mas fica abaixo do recomendado em algum item.',
    ruim: 'Seu PC não atende o mínimo em algum item.',
  }[geral] ?? 'Faltou informação para dar a resposta completa.';
  const aviso = pc.so === 'linux' ? ' No Linux não há versão própria: o jogo roda por compatibilidade (Proton).' : '';
  return { nivel: geral, texto: texto + aviso };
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
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad/i.test(ua)) return achado; // no celular não há o que detectar do PC
  if (/Mac OS X/.test(ua)) return { so: 'mac' };
  if (/Linux/.test(ua)) achado.so = 'linux';
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  if (info) achado.gpu = placaDetectada(gl.getParameter(info.UNMASKED_RENDERER_WEBGL), hardware.placas);
  try {
    if (navigator.userAgentData?.platform === 'Windows') {
      const { platformVersion } = await navigator.userAgentData.getHighEntropyValues(['platformVersion']);
      achado.so = Number(platformVersion.split('.')[0]) >= 13 ? '11' : '10';
    }
  } catch { /* navegador sem essa informação */ }
  return achado;
}

const opcoes = (pares) => `<option value="">Não sei</option>${pares.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}`;
const pecas = (lista) => opcoes(lista.map((p) => p.nome).sort((a, b) => a.localeCompare(b, 'pt', { numeric: true })).map((n) => [n, n]));

const SISTEMAS = [['11', 'Windows 11'], ['10', 'Windows 10'], ['8', 'Windows mais antigo'], ['linux', 'Linux'], ['deck', 'Steam Deck'], ['mac', 'macOS']];

// onde achar cada dado, por sistema
const ONDE = {
  cpu: ['Ctrl+Shift+Esc → Desempenho → CPU.', 'No terminal: lscpu'],
  gpu: ['Ctrl+Shift+Esc → Desempenho → GPU.', 'No terminal: lspci | grep -i vga'],
  ram: ['Ctrl+Shift+Esc → Desempenho → Memória.', 'No terminal: free -h'],
  disco: ['Ctrl+Shift+Esc → Desempenho → Disco mostra se é SSD. O espaço livre está em Este Computador.', 'No terminal: lsblk -d -o name,rota (0 é SSD) e df -h'],
};

function formulario(hardware) {
  const d = document.createElement('dialog');
  d.className = 'pc-form';
  d.setAttribute('aria-labelledby', 't-pc');
  const passo = (chave, titulo, campos) => `<fieldset data-passo="${chave}" hidden><legend>${titulo}</legend>${campos}<p data-onde="${chave}"></p></fieldset>`;
  d.innerHTML = `<form method="dialog" novalidate>
<h2 id="t-pc">Meu PC roda?</h2>
<p class="progresso" aria-live="polite"></p>
<fieldset data-passo="so"><legend>Onde você vai jogar?</legend>
<div class="sistemas-escolha">${SISTEMAS.map(([v, t]) => `<label><input type="radio" name="so" value="${v}">${t}</label>`).join('')}</div></fieldset>
${passo('cpu', 'Qual é o processador?', `<select name="cpu" aria-label="Processador">${pecas(hardware.processadores)}</select>`)}
${passo('gpu', 'Qual é a placa de vídeo?', `<select name="gpu" aria-label="Placa de vídeo">${pecas(hardware.placas)}</select>`)}
${passo('ram', 'Quanta memória RAM?', `<select name="ram" aria-label="Memória RAM">${opcoes([4, 6, 8, 12, 16, 24, 32, 64].map((g) => [g, `${g} GB`]))}</select>`)}
${passo('disco', 'E o armazenamento?', `<label>Tem SSD?<select name="ssd">${opcoes([['sim', 'Sim'], ['nao', 'Não']])}</select></label><label>Espaço livre (GB)<input name="livre" type="number" min="0" inputmode="numeric"></label>`)}
<div class="acoes"><button type="button" data-acao="voltar">Voltar</button><button class="principal" value="ok">Próximo</button></div>
</form>`;
  document.body.append(d);
  return d;
}

// Um passo por vez. Mac e Steam Deck não têm o que comparar peça a peça: respondem já no primeiro.
function passoAPasso(dialogo) {
  const form = dialogo.querySelector('form');
  const passos = [...form.querySelectorAll('[data-passo]')];
  const [voltar, seguir] = form.querySelectorAll('.acoes button');
  let atual = 0;
  const direto = () => ['mac', 'deck'].includes(form.elements.so.value);
  const mostrar = () => {
    passos.forEach((p, i) => { p.hidden = i !== atual; });
    const total = direto() ? 1 : passos.length;
    form.querySelector('.progresso').textContent = `Passo ${atual + 1} de ${total}`;
    voltar.textContent = atual ? 'Voltar' : 'Cancelar';
    seguir.textContent = atual === total - 1 ? 'Ver resultado' : 'Próximo';
    const onde = passos[atual].querySelector('[data-onde]');
    if (onde) onde.textContent = ONDE[onde.dataset.onde][form.elements.so.value === 'linux' ? 1 : 0];
  };
  voltar.addEventListener('click', () => {
    if (!atual) return dialogo.close('cancelar');
    atual -= 1;
    mostrar();
  });
  form.addEventListener('change', (e) => { if (e.target.name === 'so') mostrar(); });
  form.addEventListener('submit', (e) => {
    if (!form.elements.so.value || atual === (direto() ? 0 : passos.length - 1)) {
      if (form.elements.so.value) return;
      e.preventDefault();
      form.querySelector('.progresso').textContent = 'Escolha um sistema para continuar.';
      return;
    }
    e.preventDefault();
    atual += 1;
    mostrar();
    passos[atual].querySelector('select, input').focus();
  });
  return () => { atual = 0; mostrar(); };
}

async function iniciar(secao) {
  const botao = secao.querySelector('.meu-pc');
  const veredito = secao.querySelector('.veredito');
  const trs = [...secao.querySelectorAll('tbody tr')];
  const itens = trs.map((tr) => tr.cells[0].textContent.trim());
  const linhas = Object.fromEntries(trs.map((tr, i) => [itens[i], [tr.cells[1].textContent, tr.cells[2].textContent]]));
  const hardware = await (await fetch('/assets/hardware.json')).json();
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* sem armazenamento: pergunta de novo */ }

  const pintar = () => {
    const r = ['mac', 'deck'].includes(salvo.so) ? {} : avaliar(salvo, linhas, hardware);
    trs.forEach((tr, i) => {
      const n = r[itens[i]];
      tr.className = n ? `nivel-${n}` : '';
      tr.cells[0].querySelector('small')?.remove();
      if (n) tr.cells[0].append(Object.assign(document.createElement('small'), { textContent: ROTULOS[n] }));
    });
    const geral = resumo(salvo, r, secao.dataset);
    veredito.className = `veredito ${geral.nivel ? `nivel-${geral.nivel}` : ''}`;
    veredito.textContent = geral.texto;
    botao.textContent = 'Refazer';
  };

  const dialogo = formulario(hardware);
  const form = dialogo.querySelector('form');
  const recomecar = passoAPasso(dialogo);
  botao.addEventListener('click', async () => {
    const dados = salvo ?? await detectar(hardware);
    form.reset();
    for (const [k, v] of Object.entries(dados)) if (form.elements[k]) form.elements[k].value = v;
    recomecar();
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
