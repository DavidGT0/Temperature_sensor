import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTheme, PALETTE, THEME_CHOICES } from '../src/theme.js';
import { parseRoute } from '../src/route.js';

test('auto follows the device, an explicit choice wins', () => {
    assert.equal(resolveTheme('auto', true), 'night');
    assert.equal(resolveTheme('auto', false), 'day');
    assert.equal(resolveTheme('day', true), 'day');
    assert.equal(resolveTheme('night', false), 'night');
    assert.equal(resolveTheme('bogus', true), 'night');
});

test('both palettes define the same colors', () => {
    assert.deepEqual(Object.keys(PALETTE.day).sort(), Object.keys(PALETTE.night).sort());
    assert.equal(PALETTE.day.paper, '#f2ede3');
    assert.equal(PALETTE.night.paper, '#16140f');
    assert.deepEqual(THEME_CHOICES, ['auto', 'day', 'night']);
});

test('routes come from the hash', () => {
    assert.equal(parseRoute('#alerts'), 'alerts');
    assert.equal(parseRoute('#settings'), 'settings');
    assert.equal(parseRoute('#chart'), 'home');
    assert.equal(parseRoute(''), 'home');
    assert.equal(parseRoute(undefined), 'home');
});
