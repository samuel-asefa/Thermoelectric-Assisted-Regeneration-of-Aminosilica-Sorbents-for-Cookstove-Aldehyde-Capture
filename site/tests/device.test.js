import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { params, simulate } from '../js/core/device.js';
const ref = JSON.parse(readFileSync(new URL('../data/reference.json', import.meta.url)));
ref.forEach(({ inputs, ...want }, i) => test(`case ${i + 1} matches the Python model`, () => {
  const got = simulate(params(inputs), { cycles: 3, nx: 12, dt: 120 });
  for (const [k, v] of Object.entries(want)) assert.ok(Math.abs(got[k] - v) <= 1e-6 * Math.max(Math.abs(v), 1e-6), `${k}: ${got[k]} vs ${v}`);
}));
