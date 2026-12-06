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
  $('erro').textContent = v.ok ? '' : v.error;
  // o campo de cm acompanha a sensibilidade, menos enquanto se digita nele
  if (document.activeElement !== $('cm')) $('cm').value = v.ok ? fmt(cmPer360(from.yaw, sens, dpi), 1) : '';
  if (!v.ok) { last = ''; $('pad-legenda').textContent = padLegend(0); animate({ res: 0, cm: 0, pol: 0 }, 0, false); return; }
  const res = convertSens(from.yaw, sens, to.yaw);
  const cm = cmPer360(from.yaw, sens, dpi);
  last = fmt(res, to.decimais);
  $('pad-legenda').textContent = padLegend(cm);
  $('nome-de').textContent = from.nome;
  $('nome-para').textContent = to.nome;
  animate({ res, cm, pol: inchesPer360(cm) }, to.decimais, true);
  try { localStorage.setItem(KEY, JSON.stringify({ from: from.slug, to: to.slug, sens, dpi })); } catch { /* sem armazenamento */ }
}

const copy = async (text) => { try { await navigator.clipboard.writeText(text); } catch { /* sem permissão de área de transferência */ } };

// Cada par de jogos tem a sua página (texto, FAQ e URL próprios): trocar o jogo leva até ela.
function goToPair() {
  const de = $('de').value, para = $('para').value;
  if (de === para) return render();
  const sens = parseNumber($('sens').value), dpi = parseNumber($('dpi').value);
  const q = Number.isFinite(sens) && Number.isFinite(dpi) ? `?sens=${sens}&dpi=${dpi}` : '';
  location.assign(`${defaults.base}${de}-para-${para}/${q}`);
}

for (const id of ['sens', 'dpi']) $(id).addEventListener('input', render);
$('cm').addEventListener('input', () => {
  const cm = parseNumber($('cm').value), dpi = parseNumber($('dpi').value), from = game($('de').value);
  if (!(cm > 0 && dpi > 0)) return; // incompleto: mantém a sensibilidade atual
  $('sens').value = fmt(sensFromCm(from.yaw, cm, dpi), from.decimais);
  render();
});
// ao sair do campo, mostra o valor real (a sensibilidade é arredondada às casas que o jogo aceita)
$('cm').addEventListener('blur', render);
for (const b of document.querySelectorAll('[data-dpi]')) b.addEventListener('click', () => { $('dpi').value = b.dataset.dpi; render(); });
for (const id of ['de', 'para']) $(id).addEventListener('change', goToPair);
$('inverter').addEventListener('click', () => {
  [$('de').value, $('para').value] = [$('para').value, $('de').value];
  goToPair();
});
$('copiar').addEventListener('click', () => last && copy(last));
$('link').addEventListener('click', () => {
  const sens = parseNumber($('sens').value), dpi = parseNumber($('dpi').value);
  if (Number.isFinite(sens) && Number.isFinite(dpi)) copy(location.origin + location.pathname + serializeState({ from: $('de').value, to: $('para').value, sens, dpi }));
});
render();
