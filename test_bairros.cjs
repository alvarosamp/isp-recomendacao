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
