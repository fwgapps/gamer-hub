import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recomendar, padMeiaVolta } from '../src/recomendar.js';

const VAL = { nome: 'Valorant', yaw: 0.07, sensMin: 0.01, sensMax: 10, decimais: 3 };
const BASE = { jogo: VAL, dpi: 800, pad: 'grande', pegada: 'palm', movimento: 'ambos', estilo: 'equilibrado' };

test('faixa equilibrado/ambos/grande', () => {
  assert.deepEqual(recomendar(BASE), {
    faixaCm: [33, 50],
    centroCm: 41.5,
    sens: { lenta: 0.327, centro: 0.393, rapida: 0.495 },
    avisos: [],
    comparacao: null,
  });
});

test('pulso encurta e braço alonga', () => {
  assert.deepEqual(recomendar({ ...BASE, estilo: 'agressivo', movimento: 'pulso' }).faixaCm, [18.7, 29.8]);
  assert.deepEqual(recomendar({ ...BASE, estilo: 'precisao', movimento: 'braco' }).faixaCm, [49.5, 71.5]);
});

test('mousepad pequeno corta o máximo', () => {
  const r = recomendar({ ...BASE, estilo: 'precisao', movimento: 'braco', pad: 'pequeno' });
  assert.deepEqual(r.faixaCm, [49.5, 50]);
  assert.equal(r.centroCm, 49.8);
  assert.ok(r.avisos.includes('Seu mousepad limita a faixa a 50 cm por volta; acima disso você teria que levantar o mouse.'));
});

test('pegada não altera a faixa', () => {
  const [a, b, c] = ['palm', 'claw', 'fingertip'].map((pegada) => recomendar({ ...BASE, pegada }));
  assert.deepEqual(a, b);
  assert.deepEqual(b, c);
});

test('comparacao', () => {
  assert.deepEqual(recomendar({ ...BASE, sensAtual: 0.4 }).comparacao, { posicao: 'dentro', percent: 2 });
  assert.deepEqual(recomendar({ ...BASE, sensAtual: 0.8 }).comparacao, { posicao: 'mais-rapida', percent: 51 });
  assert.deepEqual(recomendar({ ...BASE, sensAtual: 0.2 }).comparacao, { posicao: 'mais-lenta', percent: 97 });
});

test('DPI extremo avisa', () => {
  const r = recomendar({ ...BASE, dpi: 32000 });
  const av = r.avisos.filter((a) => a.includes('Ajuste o DPI') && a.includes('Valorant'));
  assert.equal(av.length, 1);
  assert.deepEqual(recomendar({ ...BASE, dpi: 800 }).avisos, []);
});

test('entradas inválidas', () => {
  for (const o of [{ pad: 'xl' }, { estilo: 'x' }, { movimento: 'x' }, { pegada: 'x' }, { dpi: 0 }, { dpi: NaN }]) {
    assert.throws(() => recomendar({ ...BASE, ...o }), RangeError);
  }
});

test('padMeiaVolta usa meia volta contra a largura do pad', () => {
  assert.deepEqual(padMeiaVolta(60.5, 'grande'), { percent: 67.2, legenda: 'Meia volta ocupa 30,3 cm do seu mousepad de 45 cm.' });
  assert.equal(padMeiaVolta(49.8, 'pequeno').percent, 99.6);
  assert.equal(padMeiaVolta(200, 'pequeno').percent, 100);
  assert.doesNotMatch(padMeiaVolta(60.5, 'grande').legenda, /levantar/);
});
