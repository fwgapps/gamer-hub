import { parseNumber, convertSens, cmPer360, inchesPer360, validateInputs } from './convert.js';
import { parseState, serializeState } from './state.js';

const $ = (id) => document.getElementById(id);
const games = JSON.parse($('games-data').textContent);
const defaults = JSON.parse($('page-defaults').textContent);
const KEY = 'ultimo-estado';
const fmt = (n, d) => n.toFixed(d).replace('.', ',');
const game = (slug) => games.find((g) => g.slug === slug);

for (const sel of [$('de'), $('para')]) {
  for (const g of games) {
    const o = document.createElement('option');
    o.value = g.slug;
    o.textContent = g.nome;
    sel.append(o);
  }
}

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

function render() {
  const from = game($('de').value), to = game($('para').value);
  const sens = parseNumber($('sens').value), dpi = parseNumber($('dpi').value);
  const v = validateInputs({ sens, dpi }, { sensMin: from.sensMin, sensMax: from.sensMax });
  $('erro').hidden = v.ok;
  $('erro').textContent = v.ok ? '' : v.error;
  $('resultado').hidden = !v.ok;
  if (!v.ok) { last = ''; return; }
  const res = convertSens(from.yaw, sens, to.yaw);
  const cm = cmPer360(from.yaw, sens, dpi);
  last = fmt(res, to.decimais);
  $('res-sens').textContent = last;
  $('res-cm').textContent = fmt(cm, 1);
  $('res-in').textContent = fmt(inchesPer360(cm), 1);
  $('barra-cm').style.width = `${Math.min(100, (cm / 80) * 100)}%`;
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
