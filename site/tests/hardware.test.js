import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spec } from '../js/core/spec.js';
const root = new URL('../../', import.meta.url), read = (f) => JSON.parse(readFileSync(new URL(f, root)));
const s = spec(read('results/device_study.json').design), dim = read('hardware/dimensions.json');
test('the files match the chosen design', () => { for (const [k, v] of Object.entries(s)) assert.deepEqual(dim[k], v, k); });
test('the flat hood rolls up to the right edges', () => { const lap = 10 / dim.hood_flat_outer_radius * 180 / Math.PI, a = (dim.hood_flat_sweep_deg - lap) * Math.PI / 180; assert.ok(Math.abs(a * dim.hood_flat_inner_radius - 2 * Math.PI * s.duct) < 1); assert.ok(Math.abs(a * dim.hood_flat_outer_radius - 2 * Math.PI * s.hoodR) < 1); });
test('the moving parts clear each other', () => { assert.ok(s.ro + 3 < s.shell - 2); assert.ok(s.X - s.shell > s.stoveR + 5); assert.ok(s.boxY >= s.y1 + 11); });
