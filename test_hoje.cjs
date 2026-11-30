const test = require('node:test');
const assert = require('node:assert');
const H = require('./web/hoje-engine.js');
const leads = [
  { id: '1', city_id: 'serra', segmento: 'comercial' },
  { id: '2', city_id: 'serra', segmento: 'industrial' },
  { id: '3', city_id: 'vitoria', segmento: 'comercial' },
];
const at = '2026-11-29T10:00:00Z';

test('closed and uninterested leads leave the queue', () => {
  let s = H.record({}, '1', { result: 'fechou' }, at);
  s = H.record(s, '2', { result: 'sem_interesse' }, at);
  assert.deepStrictEqual(H.filter(leads, { city: 'all', segment: 'all', status: 'abordar' }, s).map(l => l.id), ['3']);
  assert.deepStrictEqual(H.filter(leads, { city: 'serra', segment: 'all', status: 'feitos' }, s).map(l => l.id), ['1', '2']);
});
test('city and segment filters combine', () => {
  assert.deepStrictEqual(H.filter(leads, { city: 'serra', segment: 'industrial', status: 'abordar' }, {}).map(l => l.id), ['2']);
});
test('record keeps next contact date and history, and rejects unknown result', () => {
  let s = H.record({}, '1', { result: 'ligou', next: '2026-12-02' }, at);
  s = H.record(s, '1', { result: 'interessado' }, at);
  assert.strictEqual(s['1'].result, 'interessado');
  assert.strictEqual(s['1'].history.length, 2);
  assert.throws(() => H.record({}, '1', { result: 'x' }, at));
});
test('damaged storage yields empty state', () => {
  for (const raw of [null, 'nao-json', '[1]', '{"1":{"result":"x"}}', '"a"']) assert.deepStrictEqual(H.load(raw), {});
});
