const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const CH = require('./web/churn-engine.js');

const base = { id: 'A', city_id: 'serra', cto_id: 'C1', street: 'Rua X', status: 'active', installed_at: '2026-01-01', cancelled_at: null, monthly_price: 99.9, speed_mbps: 500, optical_dbm: -20 };
const ctos = [{ id: 'C1', status: 'operational' }, { id: 'C2', status: 'offline' }];

test('cancelled clients are not scored', () => {
  assert.strictEqual(CH.rank([{ ...base, status: 'cancelled', cancelled_at: '2026-10-01' }], ctos, '2026-10-18').length, 0);
});
test('healthy client is low risk with no action', () => {
  const [r] = CH.rank([base], ctos, '2026-10-18');
  assert.strictEqual(r.level, 'baixo'); assert.strictEqual(r.signals.length, 0); assert.strictEqual(r.action, null);
});
test('signals add up and the first one drives the action', () => {
  const [r] = CH.rank([{ ...base, status: 'suspended', optical_dbm: -26, cto_id: 'C2' }], ctos, '2026-10-18');
  assert.deepStrictEqual(r.signals.map(s => s.id), ['suspended', 'optical_critical', 'cto_incident']);
  assert.strictEqual(r.score, 90); assert.strictEqual(r.level, 'alto'); assert.match(r.action, /débito/);
});
test('two recent cancellations on the same CTO flag neighbours', () => {
  const gone = d => ({ ...base, id: 'X' + d, status: 'cancelled', cancelled_at: d });
  const rows = CH.rank([base, gone('2026-10-01'), gone('2026-09-20')], ctos, '2026-10-18');
  assert.ok(rows[0].signals.some(s => s.id === 'neighbors_cancelled'));
});
test('contract anniversary window and early life', () => {
  assert.ok(CH.rank([{ ...base, installed_at: '2025-11-10' }], ctos, '2026-10-18')[0].signals.some(s => s.id === 'contract_end'));
  assert.ok(CH.rank([{ ...base, installed_at: '2026-09-01' }], ctos, '2026-10-18')[0].signals.some(s => s.id === 'early_life'));
});
test('real snapshot: ES base produces a ranked, bounded result', () => {
  const db = JSON.parse(fs.readFileSync(__dirname + '/data/simulation.json', 'utf8'));
  const es = new Set(['vila-velha', 'vitoria', 'serra']);
  const rows = CH.rank(db.clients.filter(c => es.has(c.city_id)), db.ctos.filter(c => es.has(c.city_id)), db.meta.as_of);
  const s = CH.summary(rows);
  assert.strictEqual(s.base, db.clients.filter(c => es.has(c.city_id) && c.status !== 'cancelled').length);
  assert.ok(rows.every((r, i) => r.score <= 100 && (i === 0 || rows[i - 1].score >= r.score)));
  assert.ok(s.alto + s.medio > 0 && s.alto + s.medio < s.base);
});
