import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGames, getGame } from '../src/games.js';
import { pairContent } from '../src/content.js';

const games = loadGames('data/games.json');
const par = (a, b) => pairContent(getGame(games, a), getGame(games, b));

test('texto do par: fórmula, tabela e sem frases repetidas', () => {
  const c = par('valorant', 'cs2');
  assert.match(c.formula, /× 3,1818/);
  assert.equal(c.tabela.length, 5);
  assert.deepEqual(c.tabela[2], ['0,400', '1,273', '40,8']);
  assert.doesNotMatch(JSON.stringify(c), /no CS2 no CS2|no Valorant no CS2/);
});

test('mesmo yaw: manda usar o mesmo número', () => {
  assert.match(par('cs2', 'apex').formula, /mesmo número/);
});
