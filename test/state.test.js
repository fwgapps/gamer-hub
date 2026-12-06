import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGames } from '../src/games.js';
import { parseState, serializeState } from '../src/state.js';

const games = loadGames('data/games.json');
const defaults = { from: 'valorant', to: 'cs2', sens: 0.4, dpi: 800 };

test('parseState válido, com vírgula', () => {
  assert.deepEqual(parseState('?de=cs2&para=apex&sens=0,4&dpi=1600', games, defaults), { from: 'cs2', to: 'apex', sens: 0.4, dpi: 1600 });
});

test('parseState adulterado cai nos defaults', () => {
  assert.deepEqual(parseState('?de=xx&para=yy&sens=%3Cscript%3E&dpi=0', games, defaults), defaults);
  assert.deepEqual(parseState('?dpi=999999&sens=0', games, defaults), defaults);
  assert.deepEqual(parseState('', games, defaults), defaults);
});

test('ida e volta', () => {
  const s = { from: 'apex', to: 'overwatch-2', sens: 1.5, dpi: 400 };
  assert.deepEqual(parseState(serializeState(s), games, defaults), s);
});
