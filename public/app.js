import { parseNumber, convertSens, cmPer360, inchesPer360, sensFromCm, padPercent, padLegend, validateInputs } from './convert.js';
import { parseState, serializeState } from './state.js';

const $ = (id) => document.getElementById(id);
const games = JSON.parse($('games-data').textContent);
const defaults = JSON.parse($('page-defaults').textContent);
const KEY = 'ultimo-estado';
const fmt = (n, d) => n.toFixed(d).replace('.', ',');
const game = (slug) => games.find((g) => g.slug === slug);

function initialState() {
  if (location.search) return parseState(location.search, games, defaults);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    // a página define o par de jogos; só sens e DPI vêm do último uso
    if (saved) return parseState(serializeState({ ...defaults, sens: saved.sens, dpi: saved.dpi }), games, defaults);
  } catch { /* armazenamento indisponível ou corrompido: usa os padrões */ }
  return defaults;
}

const s0 = initialState();
$('de').value = s0.from;
$('para').value = s0.to;
$('sens').value = String(s0.sens).replace('.', ',');
$('dpi').value = String(s0.dpi);

let last = '';
let shown = { res: 0, cm: 0, pol: 0 };
let raf = 0;

// Números e barra sobem ou descem do valor atual até o novo; entrada inválida vira "??" e a barra esvazia.
// Só texto e uma barra curta, em 0,5 s: roda também com movimento reduzido.
function animate(target, decimals, valid) {
  cancelAnimationFrame(raf);
  const start = { ...shown }, t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, Math.max(0, (now - t0) / 500));
    const ease = 1 - (1 - p) ** 3;
    for (const k in shown) shown[k] = start[k] + (target[k] - start[k]) * ease;
    $('res-sens').textContent = valid ? fmt(shown.res, decimals) : '??';
    $('res-cm').textContent = valid ? fmt(shown.cm, 1) : '??';
    $('res-in').textContent = valid ? fmt(shown.pol, 1) : '??';
    $('barra-cm').style.width = `${padPercent(shown.cm)}%`;
    if (p < 1) raf = requestAnimationFrame(step);
  };
  step(t0);
}

function render() {
  for (const b of document.querySelectorAll('[data-dpi]')) b.setAttribute('aria-pressed', String(Number(b.dataset.dpi) === parseNumber($('dpi').value)));
  const from = game($('de').value), to = game($('para').value);
  const sens = parseNumber($('sens').value), dpi = parseNumber($('dpi').value);
  const v = validateInputs({ sens, dpi }, { sensMin: from.sensMin, sensMax: from.sensMax });
  $('erro').hidden = v.ok;
  const erro = v.ok ? '' : v.error;
  if ($('erro').textContent !== erro) $('erro').textContent = erro; // não repete o alerta a cada tecla
  for (const id of ['sens', 'dpi']) {
    const ruim = v.campo === id;
    $(id).setAttribute('aria-invalid', String(ruim));
    if (ruim) $(id).setAttribute('aria-describedby', 'erro'); else $(id).removeAttribute('aria-describedby');
  }
  // o campo de cm acompanha a sensibilidade, menos enquanto se digita nele
  if (document.activeElement !== $('cm')) $('cm').value = v.ok ? fmt(cmPer360(from.yaw, sens, dpi), 1) : '';
  descreverCampos();
  if (!v.ok) { last = ''; $('res-final').textContent = ''; $('pad-legenda').textContent = padLegend(0); animate({ res: 0, cm: 0, pol: 0 }, 0, false); return; }
  const res = convertSens(from.yaw, sens, to.yaw);
  const cm = cmPer360(from.yaw, sens, dpi);
  last = fmt(res, to.decimais);
  if ($('res-final').textContent !== last) $('res-final').textContent = last;
  $('pad-legenda').textContent = padLegend(cm);
  $('nome-de').textContent = from.nome;
  $('nome-para').textContent = to.nome;
  animate({ res, cm, pol: inchesPer360(cm) }, to.decimais, true);
  try { localStorage.setItem(KEY, JSON.stringify({ from: from.slug, to: to.slug, sens, dpi })); } catch { /* sem armazenamento */ }
}

let limparAviso = 0;
async function copy(text) {
  let aviso = 'Corrija os campos antes de copiar.';
  if (text) {
    try { await navigator.clipboard.writeText(text); aviso = 'Copiado!'; } catch { aviso = 'Não foi possível copiar.'; }
  }
  clearTimeout(limparAviso);
  $('aviso').textContent = aviso;
  limparAviso = setTimeout(() => { $('aviso').textContent = ''; }, 3000);
}

// o que o leitor de tela diz de cada campo com setas (role="spinbutton")
function descreverCampos() {
  for (const id in passos) {
    const el = $(id), v = parseNumber(el.value), [, min, max] = passos[id]();
    el.setAttribute('aria-valuemin', min);
    if (Number.isFinite(max)) el.setAttribute('aria-valuemax', max);
    if (Number.isNaN(v)) el.removeAttribute('aria-valuenow'); else el.setAttribute('aria-valuenow', v);
    el.setAttribute('aria-valuetext', el.value || 'vazio');
  }
}

// Cada par de jogos tem a sua página (texto, FAQ e URL próprios): trocar o jogo leva até ela.
function goToPair() {
  const de = $('de').value, para = $('para').value;
  if (de === para) return render();
  const sens = parseNumber($('sens').value), dpi = parseNumber($('dpi').value);
  const q = Number.isFinite(sens) && Number.isFinite(dpi) ? `?sens=${sens}&dpi=${dpi}` : '';
  location.assign(`${defaults.base}${de}-para-${para}/${q}`);
}

// beforeinput barra letras digitadas, coladas ou arrastadas sem mexer no cursor
for (const id of ['sens', 'dpi', 'cm']) $(id).addEventListener('beforeinput', (e) => { if (/[^\d.,]/.test(e.data ?? '')) e.preventDefault(); });
for (const id of ['sens', 'dpi']) $(id).addEventListener('input', render);
$('cm').addEventListener('input', () => {
  const cm = parseNumber($('cm').value), dpi = parseNumber($('dpi').value), from = game($('de').value);
  if (!(cm > 0 && dpi > 0)) return descreverCampos(); // incompleto: mantém a sensibilidade atual
  $('sens').value = fmt(sensFromCm(from.yaw, cm, dpi), from.decimais);
  render();
});
// setas ↑/↓ como num campo numérico; type="number" não serve porque recusa a vírgula
const passos = {
  sens: () => { const g = game($('de').value); return [0.01, g.sensMin, g.sensMax]; },
  dpi: () => [50, 100, 32000],
  cm: () => [1, 1, Infinity],
};
for (const id in passos) $(id).addEventListener('keydown', (e) => {
  const dir = { ArrowUp: 1, ArrowDown: -1 }[e.key], v = parseNumber($(id).value);
  if (!dir || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || Number.isNaN(v)) return;
  e.preventDefault();
  const [passo, min, max] = passos[id]();
  $(id).value = String(Number(Math.min(max, Math.max(min, v + dir * passo)).toFixed(4))).replace('.', ',');
  $(id).dispatchEvent(new Event('input'));
});
// ao sair do campo, mostra o valor real (a sensibilidade é arredondada às casas que o jogo aceita)
$('cm').addEventListener('blur', render);
for (const b of document.querySelectorAll('[data-dpi]')) b.addEventListener('click', () => { $('dpi').value = b.dataset.dpi; render(); });
for (const id of ['de', 'para']) $(id).addEventListener('change', goToPair);
// digitar no seletor de jogo acha pelo nome ou por apelido (ex.: "CS2" abre "Counter Strike 2")
const norm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
let busca = '', limparBusca = 0;
for (const id of ['de', 'para']) $(id).addEventListener('keydown', (e) => {
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || !norm(e.key)) return;
  e.preventDefault();
  clearTimeout(limparBusca);
  busca += norm(e.key);
  limparBusca = setTimeout(() => { busca = ''; }, 1000);
  const achado = games.find((g) => [g.nome, ...(g.apelidos ?? [])].some((n) => norm(n).startsWith(busca)));
  if (achado && achado.slug !== e.target.value) { e.target.value = achado.slug; e.target.dispatchEvent(new Event('change')); }
});
$('inverter').addEventListener('click', () => {
  [$('de').value, $('para').value] = [$('para').value, $('de').value];
  goToPair();
});
$('copiar').addEventListener('click', () => copy(last));
$('link').addEventListener('click', () => {
  const sens = parseNumber($('sens').value), dpi = parseNumber($('dpi').value);
  const ok = Number.isFinite(sens) && Number.isFinite(dpi);
  copy(ok ? location.origin + location.pathname + serializeState({ from: $('de').value, to: $('para').value, sens, dpi }) : '');
});
render();
