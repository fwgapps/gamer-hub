import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, cmPer360, inchesPer360, convertSens, validateInputs, padPercent, padLegend, PAD_CM, sensFromCm } from '../src/convert.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} não está a ${tol} de ${b}`);
const YAWS = [0.022, 0.07, 0.0066];

test('convertSens valores de referência', () => {
  near(convertSens(0.022, 1, 0.07), 0.3143, 0.0005);
  near(convertSens(0.022, 1, 0.0066), 3.333, 0.0005);
});

test('ida e volta', () => {
  for (const a of YAWS) for (const b of YAWS) near(convertSens(b, convertSens(a, 0.8, b), a), 0.8, 1e-9);
});

test('cm/360 e polegadas/360', () => {
  near(cmPer360(0.022, 1, 800), 51.96, 0.01);
  near(inchesPer360(51.96), 20.45, 0.01);
});

test('parseNumber', () => {
  assert.equal(parseNumber('0,35'), 0.35);
  assert.equal(parseNumber('0.35'), 0.35);
  assert.ok(Number.isNaN(parseNumber('')));
  assert.ok(Number.isNaN(parseNumber('abc')));
  assert.ok(Number.isNaN(parseNumber('1,2.3')));
  assert.ok(Number.isNaN(parseNumber('1,2,3')));
  assert.ok(Number.isNaN(parseNumber('Infinity')));
});

test('validateInputs', () => {
  const limits = { sensMin: 0.01, sensMax: 10 };
  for (const sens of [0, -1, NaN, 11]) {
    const r = validateInputs({ sens, dpi: 800 }, limits);
    assert.equal(r.ok, false);
    assert.ok(r.error);
  }
  for (const dpi of [0, NaN, 50, 99999]) {
    const r = validateInputs({ sens: 1, dpi }, limits);
    assert.equal(r.ok, false);
    assert.ok(r.error);
  }
  assert.equal(validateInputs({ sens: 1, dpi: 800 }, limits).ok, true);
});

test('RangeError para valores <= 0', () => {
  assert.throws(() => cmPer360(0, 1, 800), RangeError);
  assert.throws(() => cmPer360(0.022, -1, 800), RangeError);
  assert.throws(() => cmPer360(0.022, 1, 0), RangeError);
  assert.throws(() => convertSens(0, 1, 0.07), RangeError);
  assert.throws(() => convertSens(0.022, 0, 0.07), RangeError);
  assert.throws(() => convertSens(0.022, 1, 0), RangeError);
});

test('mousepad: percentual limitado e aviso quando passa do tamanho', () => {
  assert.equal(padPercent(0), 0);
  assert.equal(padPercent(PAD_CM / 2), 50);
  assert.equal(padPercent(200), 100);
  assert.match(padLegend(PAD_CM), /representa/);
  assert.match(padLegend(PAD_CM + 1), /levantar/);
});

test('sensFromCm é o inverso de cmPer360', () => {
  near(sensFromCm(0.022, cmPer360(0.022, 1.24, 800), 800), 1.24, 1e-9);
  assert.throws(() => sensFromCm(0.022, 0, 800), RangeError);
});
