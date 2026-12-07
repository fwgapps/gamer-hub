import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadGames, getGame } from '../src/games.js';
import { pairs, pairSlug } from '../src/pairs.js';
import { convertSens } from '../src/convert.js';

const games = loadGames('data/games.json');

test('carrega 11 jogos', () => assert.equal(games.length, 11));

test('pares: n*(n-1), sem origem igual ao destino, slugs únicos', () => {
  const ps = pairs(games);
  assert.equal(ps.length, 110);
  assert.ok(ps.every((p) => p.from.slug !== p.to.slug));
  assert.equal(new Set(ps.map((p) => pairSlug(p.from, p.to))).size, 110);
});

test('pairSlug', () => {
  assert.equal(pairSlug(getGame(games, 'valorant'), getGame(games, 'cs2')), 'valorant-para-cs2');
});

test('loadGames lança sem yaw', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'g-')), 'g.json');
  writeFileSync(f, JSON.stringify([{ slug: 'a', nome: 'A', sensMin: 0.1, sensMax: 10, decimais: 2, sensExemplo: 1, nota: 'x' }]));
  assert.throws(() => loadGames(f), /yaw/);
});

test('CS2 -> Valorant', () => {
  const cs2 = getGame(games, 'cs2'), val = getGame(games, 'valorant');
  assert.ok(Math.abs(convertSens(cs2.yaw, 1, val.yaw) - 0.3143) < 0.0005);
});
