const test = require('node:test');
const assert = require('node:assert');
const B = require('./web/bairros.js');
const rows = [
  { city_id: 'serra', bairro: 'A', domicilios_alcance: 10, comercial_alcance: 9, industrial_alcance: 0 },
  { city_id: 'vitoria', bairro: 'B', domicilios_alcance: 20, comercial_alcance: 1, industrial_alcance: 0 },
];
test('ranks by homes or companies and filters by city', () => {
  assert.deepStrictEqual(B.rank(rows, 'all', 'domicilios').map(r => r.bairro), ['B', 'A']);
  assert.deepStrictEqual(B.rank(rows, 'all', 'empresas').map(r => r.bairro), ['A', 'B']);
  assert.deepStrictEqual(B.rank(rows, 'serra', 'domicilios').map(r => r.bairro), ['A']);
});
test('csv escapes quotes and spreadsheet formulas', () => {
  const out = B.csv([{ ...rows[0], bairro: '=X"Y', lat: -20.1, lng: -40.2, raio_km: 0.5, domicilios: 12 }], () => 'Serra');
  assert.ok(out.includes('"\'=X""Y"'));
  assert.ok(out.includes('"-20.1"'));
});

test('compute counts only cells near the given network', () => {
  const data = { meta: { reach_m: 300, min_homes: 50 }, bairros: [['serra', 'A'], ['serra', 'B']],
    cells: [[0, -20.1, -40.2, 60, 4, 1], [0, -20.15, -40.2, 40, 9, 9], [1, -20.1, -40.2, 10, 1, 0]] };
  const [r, ...rest] = B.compute(data, [{ lat: -20.1005, lng: -40.2 }]);
  assert.strictEqual(rest.length, 0);
  assert.deepStrictEqual([r.bairro, r.domicilios, r.domicilios_alcance, r.comercial_alcance, r.cobertura_pct, r.raio_km], ['A', 100, 60, 4, 60, 0.2]);
  assert.deepStrictEqual(B.compute(data, []), []);
});

test('without a network the whole neighborhood counts', () => {
  const data = { meta: { reach_m: 300, min_homes: 50 }, bairros: [['serra', 'A']], cells: [[0, -20.1, -40.2, 60, 4, 1], [0, -20.11, -40.2, 40, 1, 0]] };
  const [r] = B.compute(data, null);
  assert.deepStrictEqual([r.domicilios_alcance, r.comercial_alcance, r.cobertura_pct], [100, 5, 100]);
});
