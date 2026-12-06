import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldLoadThirdParty } from '../src/consent.js';

test('shouldLoadThirdParty', () => {
  assert.equal(shouldLoadThirdParty({ adsEnabled: true, consent: null }), false);
  assert.equal(shouldLoadThirdParty({ adsEnabled: true, consent: 'denied' }), false);
  assert.equal(shouldLoadThirdParty({ adsEnabled: false, consent: 'granted' }), false);
  assert.equal(shouldLoadThirdParty({ adsEnabled: true, consent: 'granted' }), true);
});
