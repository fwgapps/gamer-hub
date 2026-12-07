import { parseNumber, validateInputs } from './convert.js';
import { recomendar, padMeiaVolta } from './recomendar.js';
import { comboBusca } from './combo.js';

const $ = (id) => document.getElementById(id);
const games = JSON.parse($('games-data').textContent);
const defaults = JSON.parse($('page-defaults').textContent);
const fmt = (n, d) => n.toFixed(d).replace('.', ',');
const game = (slug) => games.find((g) => g.slug === slug);
const TOTAL = 6;
const passos = [...document.querySelectorAll('.passo')];
const marcado = (name) => document.querySelector(`input[name="${name}"]:checked`);

let atual = 1;

$('d-jogo').value = defaults.from;
comboBusca($('d-jogo'), Object.fromEntries(games.map((g) => [g.slug, g.apelidos ?? []])));

function mostrarErro(msg, campo) {
  $('d-erro').textContent = msg;
  $('d-erro').hidden = false;
  if (campo) {
    campo.setAttribute('aria-invalid', 'true');
    campo.setAttribute('aria-describedby', 'd-erro');
    campo.focus();
  }
}
function limparErro() {
  $('d-erro').hidden = true;
  $('d-erro').textContent = '';
  for (const el of [$('d-dpi'), $('d-sens'), ...document.querySelectorAll('.passo input[type="radio"]')]) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
}

function irPara(n, focar = true) {
  atual = n;
  limparErro();
  $('d-resultado').hidden = true;
  for (const p of passos) p.hidden = Number(p.dataset.passo) !== n;
  $('d-progresso').textContent = `Passo ${n} de ${TOTAL}`;
  $('d-voltar').hidden = n === 1;
  $('d-proxima').textContent = n === TOTAL ? 'Ver resultado' : 'Próxima';
  document.querySelector('.acoes').hidden = false;
  $('d-progresso').hidden = false;
  if (n === 4) mostrarPegada(marcado('pegada')?.value);
  if (focar) focarTitulo(passos[n - 1].querySelector('h2'));
}
function focarTitulo(h) { h.tabIndex = -1; h.focus(); }

// Passo 2: DPI obrigatório; sens atual opcional, mas validada contra o jogo escolhido.
function sensAtual() {
  const texto = $('d-sens').value.trim();
  if (!texto) return { ok: true, valor: undefined };
  const j = game($('d-jogo').value);
  const sens = parseNumber(texto);
  const v = validateInputs({ sens, dpi: 800 }, { sensMin: j.sensMin, sensMax: j.sensMax });
  return v.ok ? { ok: true, valor: sens } : { ok: false, error: v.error };
}

function validar(n) {
  if (n === 2) {
    const j = game($('d-jogo').value);
    const dpi = parseNumber($('d-dpi').value);
    const v = validateInputs({ sens: j.sensMin, dpi }, { sensMin: j.sensMin, sensMax: j.sensMax });
    if (!v.ok) { mostrarErro(v.error, $('d-dpi')); return false; }
    const s = sensAtual();
    if (!s.ok) { mostrarErro(s.error, $('d-sens')); return false; }
  }
  if (n >= 3) {
    const nome = ['pad', 'pegada', 'movimento', 'estilo'][n - 3];
    const r = marcado(nome);
    if (!r) { mostrarErro('Escolha uma opção para continuar.', document.querySelector(`input[name="${nome}"]`)); return false; }
  }
  limparErro();
  return true;
}

// Pegada: o desenho acompanha a opção em foco, sob o mouse ou marcada.
function mostrarPegada(valor) {
  for (const svg of $('d-previa').querySelectorAll('svg[data-pegada]')) svg.toggleAttribute('hidden', svg.dataset.pegada !== valor); // SVGElement não tem a propriedade .hidden
}
const pegadas = document.querySelector('input[name="pegada"]')?.closest('fieldset');
const valorDe = (e) => e.target.closest?.('label.opcao')?.querySelector('input')?.value;
pegadas.addEventListener('mouseover', (e) => { const v = valorDe(e); if (v) mostrarPegada(v); });
pegadas.addEventListener('focusin', (e) => { const v = valorDe(e) ?? e.target.value; if (v) mostrarPegada(v); });
pegadas.addEventListener('change', (e) => mostrarPegada(e.target.value));
pegadas.addEventListener('mouseleave', () => mostrarPegada(marcado('pegada')?.value));
pegadas.addEventListener('focusout', () => mostrarPegada(marcado('pegada')?.value));

function resultado() {
  const j = game($('d-jogo').value);
  const dpi = parseNumber($('d-dpi').value);
  const s = sensAtual();
  const r = recomendar({ jogo: j, dpi, pad: marcado('pad').value, pegada: marcado('pegada').value, movimento: marcado('movimento').value, estilo: marcado('estilo').value, sensAtual: s.valor });
  const [min, max] = r.faixaCm;
  const cm = (n) => (Number.isInteger(n) ? String(n) : fmt(n, 1));
  $('d-faixa').textContent = `${cm(min)} a ${cm(max)} cm`;
  $('d-centro').textContent = fmt(r.centroCm, 1);
  $('d-sens-centro').textContent = fmt(r.sens.centro, j.decimais);
  $('d-sens-lenta').textContent = fmt(r.sens.lenta, j.decimais);
  $('d-sens-rapida').textContent = fmt(r.sens.rapida, j.decimais);
  $('d-avisos').replaceChildren(...r.avisos.map((a) => { const li = document.createElement('li'); li.textContent = a; return li; }));
  const c = r.comparacao;
  $('d-comparacao').textContent = !c ? '' : c.posicao === 'dentro' ? 'Sua sens atual está dentro da faixa'
    : `Você está ${c.percent}% ${c.posicao === 'mais-rapida' ? 'mais rápido(a)' : 'mais lento(a)'} que o centro da faixa`;
  const mv = padMeiaVolta(r.centroCm, marcado('pad').value);
  $('d-barra').style.width = `${mv.percent}%`;
  $('d-pad-legenda').textContent = mv.legenda;
  const outro = defaults.to === j.slug ? defaults.from : defaults.to;
  const dentro = r.sens.centro >= j.sensMin && r.sens.centro <= j.sensMax;
  $('d-link').hidden = !dentro; // fora do intervalo do jogo, o conversor trocaria a sens por um exemplo
  $('d-link').href = `${defaults.base}${j.slug}-para-${outro}/?sens=${r.sens.centro}&dpi=${dpi}`;
  for (const p of passos) p.hidden = true;
  document.querySelector('.acoes').hidden = true;
  $('d-progresso').hidden = true;
  limparErro();
  $('d-resultado').hidden = false;
  focarTitulo($('d-tr'));
}

$('d-proxima').addEventListener('click', () => {
  if (!validar(atual)) return;
  if (atual === TOTAL) return resultado();
  irPara(atual + 1);
});
$('d-voltar').addEventListener('click', () => { if (atual > 1) irPara(atual - 1); });
$('d-refazer').addEventListener('click', () => irPara(1));

for (const id of ['d-dpi', 'd-sens']) {
  $(id).addEventListener('beforeinput', (e) => { if (/[^\d.,]/.test(e.data ?? '')) e.preventDefault(); });
  $(id).addEventListener('input', () => { limparErro(); if (id === 'd-dpi') syncDpi(); });
}
function syncDpi() {
  for (const b of document.querySelectorAll('[data-dpi]')) b.setAttribute('aria-pressed', String(Number(b.dataset.dpi) === parseNumber($('d-dpi').value)));
}
for (const b of document.querySelectorAll('[data-dpi]')) b.addEventListener('click', () => { $('d-dpi').value = b.dataset.dpi; limparErro(); syncDpi(); });
// Enter nos campos avança, como um formulário
for (const id of ['d-dpi', 'd-sens']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('d-proxima').click(); } });
$('d-jogo').addEventListener('change', limparErro);

irPara(1, false);
