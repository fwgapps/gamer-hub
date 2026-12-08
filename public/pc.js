// "Meu PC roda?": compara o PC do leitor com a tabela de requisitos da notícia. Tudo só no navegador.
// As pontuações vêm de assets/hardware.json (fonte em docs/fontes-hardware.md); peça fora da lista fica sem cor.
import { comboBusca } from './combo.js';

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

// Faixas publicadas pelo estúdio (da mais leve à mais pesada): a maior que processador, placa e memória alcançam.
// Só Windows, que é para quem as metas valem. null = não dá para prever.
export function preverFps(pc, faixas, hardware) {
  if (!['10', '11'].includes(pc.so)) return null;
  const pontos = (lista, nome) => lista.find((p) => p.nome === nome)?.pontos ?? null;
  const cpu = pontos(hardware.processadores, pc.cpu);
  const gpu = pontos(hardware.placas, pc.gpu);
  const alcanca = (valor, minimo) => valor != null && minimo != null && valor >= minimo;
  return faixas.filter((f) => alcanca(cpu, piso(f.processador, hardware.processadores))
    && alcanca(gpu, piso(f.placa, hardware.placas))
    && alcanca(Number(pc.ram) || null, numero(f.memoria))).at(-1) ?? null;
}

// Nome da placa como o navegador informa (WebGL) → nome na lista.
export function placaDetectada(renderer, placas) {
  const texto = normal(renderer);
  const notebook = texto.includes('laptop gpu');
  const achadas = placas.filter((p) => p.nome.includes('(notebook)') === notebook)
    .filter((p) => new RegExp(`(?<![a-z0-9])${escapar(apelido(p.nome.replace(/ \(.*\)$/, '')))}(?![a-z0-9])(?! (ti|super|xt|xtx)(?![a-z]))`).test(texto));
  return achadas.sort((a, b) => b.nome.length - a.nome.length)[0]?.nome ?? '';
}

const ROTULOS = { bom: ['✓', 'atende o recomendado'], minimo: ['!', 'só o mínimo'], ruim: ['✗', 'não atende'] };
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

const traco = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const DESENHOS = {
  cpu: traco('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
  gpu: traco('<rect x="2" y="6" width="20" height="11" rx="2"/><circle cx="9" cy="11.5" r="2.5"/><path d="M15 9.5h4M15 13.5h4M5 17v3M9 17v3"/>'),
  ram: traco('<rect x="2" y="7" width="20" height="9" rx="1"/><path d="M6 10v3M10 10v3M14 10v3M18 10v3M5 16v3M19 16v3"/>'),
  disco: traco('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 17h.01M12 17h4M8 7h8"/>'),
};

// cartões grandes de escolha (rádios)
const cartoes = (nome, itens) => `<div class="cartoes">${itens.map(([v, t, icone]) => `<label><input type="radio" name="${nome}" value="${v}">${icone ? `<span class="icone-so ${icone}" aria-hidden="true"></span>` : ''}<span>${t}</span></label>`).join('')}</div>`;

// onde achar cada dado: [Windows, Linux]
const ONDE = {
  cpu: ['Aperte Ctrl + Shift + Esc, abra “Desempenho” e clique em “CPU”. O nome aparece no alto.', 'No terminal, digite: lscpu'],
  gpu: ['Aperte Ctrl + Shift + Esc, abra “Desempenho” e clique em “GPU”. O nome aparece no alto.', 'No terminal, digite: lspci | grep -i vga'],
  ram: ['Aperte Ctrl + Shift + Esc, abra “Desempenho” e clique em “Memória”.', 'No terminal, digite: free -h'],
  disco: ['Em “Desempenho”, o disco aparece como SSD ou HDD. O espaço livre está em “Este Computador”.', 'No terminal: lsblk -d -o name,rota (0 é SSD) e df -h'],
};

function formulario(hardware) {
  const d = document.createElement('dialog');
  d.className = 'pc-form';
  d.setAttribute('aria-labelledby', 't-pc');
  const passo = (chave, titulo, dica, campos) => `<fieldset data-passo="${chave}" hidden><legend>${DESENHOS[chave] ?? ''}<span>${titulo}</span></legend>
${dica ? `<p>${dica}</p>` : ''}${campos}
<p class="detectado" hidden>✓ Reconhecemos automaticamente. Confira.</p>
${ONDE[chave] ? `<details><summary>Como descubro?</summary><p data-onde="${chave}"></p></details>` : ''}</fieldset>`;
  const busca = (nome, rotulo, lista) => `<label class="busca">${rotulo}<select id="pc-${nome}" name="${nome}">${pecas(lista)}</select></label>`;
  d.innerHTML = `<form method="dialog" novalidate>
<h2 id="t-pc">Meu PC roda?</h2>
<div class="barra" aria-hidden="true"></div>
<p class="progresso sr-only" aria-live="polite"></p>
${passo('so', 'Onde você vai jogar?', '', cartoes('plataforma', [['windows', 'Windows', 'windows'], ['mac', 'Mac', 'apple'], ['linux', 'Linux', 'linux'], ['deck', 'Steam Deck', 'steamdeck']]))}
${passo('versao', 'Qual Windows?', '', cartoes('versao', [['11', 'Windows 11'], ['10', 'Windows 10'], ['8', 'Mais antigo'], ['', 'Não sei']]))}
${passo('cpu', 'Qual é o processador?', 'É o “cérebro” do PC. Digite parte do nome, como 12400 ou 5600.', busca('cpu', 'Processador', hardware.processadores))}
${passo('gpu', 'Qual é a placa de vídeo?', 'É quem desenha o jogo na tela. Digite parte do nome, como 1660 ou 6600.', busca('gpu', 'Placa de vídeo', hardware.placas))}
${passo('ram', 'Quanta memória RAM?', '', cartoes('ram', [...[4, 8, 12, 16, 32, 64].map((g) => [g, `${g} GB`]), ['', 'Não sei']]))}
${passo('disco', 'E o armazenamento?', 'SSD é o tipo de disco mais rápido.', `${cartoes('ssd', [['sim', 'Tenho SSD'], ['nao', 'Só HD'], ['', 'Não sei']])}<label>Quantos GB livres?<input name="livre" type="number" min="0" inputmode="numeric" placeholder="Ex.: 80"></label>`)}
<p class="aviso" role="alert" hidden>Escolha uma opção para continuar.</p>
<div class="acoes"><button type="button" data-acao="voltar">Voltar</button><button class="principal" value="ok">Próximo</button></div>
</form>`;
  document.body.append(d);
  return d;
}

// Um passo por vez, e só os que fazem sentido para a plataforma. Mac e Steam Deck respondem já no primeiro.
function passoAPasso(dialogo) {
  const form = dialogo.querySelector('form');
  const blocos = Object.fromEntries([...form.querySelectorAll('[data-passo]')].map((p) => [p.dataset.passo, p]));
  const [voltar, seguir] = form.querySelectorAll('.acoes button');
  const aviso = form.querySelector('.aviso');
  let atual = 0;
  const plataforma = () => form.elements.plataforma.value;
  const roteiro = () => {
    if (plataforma() === 'windows') return ['so', 'versao', 'cpu', 'gpu', 'ram', 'disco'];
    if (plataforma() === 'linux') return ['so', 'cpu', 'gpu', 'ram', 'disco'];
    return ['so'];
  };
  const mostrar = () => {
    const passos = roteiro();
    for (const [chave, bloco] of Object.entries(blocos)) bloco.hidden = chave !== passos[atual];
    const total = plataforma() ? passos.length : 6;
    form.querySelector('.progresso').textContent = `Passo ${atual + 1} de ${total}`;
    form.querySelector('.barra').innerHTML = Array.from({ length: total }, (_, i) => `<i${i <= atual ? ' class="feito"' : ''}></i>`).join('');
    voltar.textContent = atual ? 'Voltar' : 'Cancelar';
    seguir.textContent = plataforma() && atual === passos.length - 1 ? 'Ver resultado' : 'Próximo';
    aviso.hidden = true;
    const onde = blocos[passos[atual]].querySelector('[data-onde]');
    if (onde) onde.textContent = ONDE[onde.dataset.onde][plataforma() === 'linux' ? 1 : 0];
  };
  const avancar = () => {
    atual += 1;
    mostrar();
  };
  voltar.addEventListener('click', () => {
    if (!atual) return dialogo.close('cancelar');
    atual -= 1;
    mostrar();
  });
  form.addEventListener('change', (e) => { if (e.target.name === 'plataforma') mostrar(); });
  // tocar num cartão já passa adiante; pelo teclado (detail 0) só o botão avança
  form.addEventListener('click', (e) => {
    if (e.detail && ['plataforma', 'versao', 'ram'].includes(e.target.name) && atual < roteiro().length - 1) setTimeout(avancar, 150);
  });
  form.addEventListener('submit', (e) => {
    if (plataforma() && atual === roteiro().length - 1) return;
    e.preventDefault();
    if (!plataforma()) { aviso.hidden = false; return; }
    avancar();
  });
  return (achado) => {
    for (const [chave, campo] of [['so', 'so'], ['versao', 'so'], ['gpu', 'gpu']]) {
      blocos[chave].querySelector('.detectado').hidden = !achado[campo] || (chave === 'versao' && !['10', '11'].includes(achado.so));
    }
    atual = 0;
    mostrar();
  };
}

// A lista da busca flutua por cima da janela (position:fixed escapa do overflow dela), sem esticá-la.
function flutuar(campo) {
  const input = campo.querySelector('input');
  const lista = campo.querySelector('ul');
  const posicionar = () => {
    if (lista.hidden) return;
    const r = input.getBoundingClientRect();
    const abaixo = innerHeight - r.bottom - 12;
    const sobe = abaixo < 180 && r.top > abaixo;
    Object.assign(lista.style, {
      left: `${r.left}px`, width: `${r.width}px`,
      top: sobe ? 'auto' : `${r.bottom + 4}px`, bottom: sobe ? `${innerHeight - r.top + 4}px` : 'auto',
      maxHeight: `${Math.min(260, sobe ? r.top - 12 : abaixo)}px`,
    });
  };
  for (const tipo of ['focus', 'click', 'input', 'keydown']) input.addEventListener(tipo, posicionar);
  campo.closest('dialog').addEventListener('scroll', posicionar);
  addEventListener('resize', posicionar); // o teclado do celular muda a altura
}

// Clicar fora da janela fecha. Começar o clique dentro e soltar fora não conta.
function fecharNoFundo(dialogo) {
  const fora = (e) => {
    const r = dialogo.getBoundingClientRect();
    return e.target === dialogo && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  };
  let comecouFora = false;
  dialogo.addEventListener('pointerdown', (e) => { comecouFora = fora(e); });
  dialogo.addEventListener('click', (e) => { if (comecouFora && fora(e)) dialogo.close('cancelar'); });
}

// Respostas guardadas: so = '11' | '10' | '8' | 'linux' | 'mac' | 'deck' | ''.
const paraCampos = ({ so, ...resto }) => (so == null ? resto : { ...resto, plataforma: ['linux', 'mac', 'deck'].includes(so) ? so : 'windows', versao: ['11', '10', '8'].includes(so) ? so : '' });
const paraRespostas = ({ plataforma, versao, ...resto }) => ({ ...resto, so: plataforma === 'windows' ? versao ?? '' : plataforma });

async function iniciar(secao) {
  const botao = secao.querySelector('.meu-pc');
  const veredito = secao.querySelector('.veredito');
  const previsao = secao.querySelector('.previsao');
  const faixas = JSON.parse(secao.dataset.fps || '[]');
  const trs = [...secao.querySelectorAll('tbody tr')];
  const itens = trs.map((tr) => tr.cells[0].textContent.trim());
  const linhas = Object.fromEntries(trs.map((tr, i) => [itens[i], [tr.cells[1].textContent, tr.cells[2].textContent]]));
  const hardware = await (await fetch('/assets/hardware.json')).json();
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* sem armazenamento: pergunta de novo */ }

  const marca = (nivel) => Object.assign(document.createElement('span'), { className: 'marca', textContent: ROTULOS[nivel][0], title: ROTULOS[nivel][1] });
  const pintar = () => {
    const r = ['mac', 'deck'].includes(salvo.so) ? {} : avaliar(salvo, linhas, hardware);
    trs.forEach((tr, i) => {
      const n = r[itens[i]];
      tr.className = n ? `nivel-${n}` : '';
      tr.cells[0].replaceChildren(itens[i]);
      if (n) {
        tr.cells[0].prepend(marca(n));
        tr.cells[0].append(Object.assign(document.createElement('span'), { className: 'sr-only', textContent: `: ${ROTULOS[n][1]}` }));
      }
    });
    secao.classList.toggle('avaliado', Object.values(r).some(Boolean));
    const geral = resumo(salvo, r, secao.dataset);
    veredito.className = `veredito ${geral.nivel ? `nivel-${geral.nivel}` : ''}`;
    veredito.replaceChildren(...(geral.nivel ? [marca(geral.nivel)] : []), geral.texto);
    const faixa = geral.nivel === 'ruim' ? null : preverFps(salvo, faixas, hardware);
    previsao.textContent = faixa
      ? `Deve rodar a ${faixa.fps} FPS em ${faixa.cena}, com upscaling em Qualidade. É a meta do estúdio; o FPS real varia.`
      : faixas.length && ['10', '11'].includes(salvo.so) ? 'Não dá para prever o FPS com esses dados.' : '';
    botao.textContent = 'Refazer';
    botao.classList.remove('principal');
  };

  const dialogo = formulario(hardware);
  const form = dialogo.querySelector('form');
  const buscas = [...form.querySelectorAll('.busca select')];
  for (const s of buscas) {
    comboBusca(s, {}, 'Não achamos. Escolha “Não sei”.');
    flutuar(s.closest('label'));
  }
  fecharNoFundo(dialogo);
  const recomecar = passoAPasso(dialogo);
  botao.addEventListener('click', async () => {
    const achado = salvo ? {} : await detectar(hardware);
    form.reset();
    for (const [k, v] of Object.entries(paraCampos(salvo ?? achado))) if (form.elements[k]) form.elements[k].value = v;
    for (const s of buscas) s.dispatchEvent(new Event('change')); // atualiza o texto dos campos de busca
    recomecar(achado);
    dialogo.returnValue = '';
    dialogo.showModal();
  });
  dialogo.addEventListener('close', () => {
    if (dialogo.returnValue !== 'ok') return;
    salvo = paraRespostas(Object.fromEntries([...new FormData(form)]));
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
