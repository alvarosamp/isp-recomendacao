const test = require('node:test');
const assert = require('node:assert');
const I = require('./web/import-engine.js');

test('network CSV accepts ; or , and decimal comma, and reports bad rows', () => {
  const r = I.parseRede('id;lat;lng;portas_total;portas_usadas\nA;-20,1;-40,2;16;10\nB;x;y;16;1\n', 'rede.csv');
  assert.deepStrictEqual(r.ctos, [{ id: 'A', lat: -20.1, lng: -40.2, livres: 6 }]);
  assert.strictEqual(r.ignoradas, 1);
  assert.strictEqual(I.parseRede('id,latitude,longitude\n"C,1",-20.1,-40.2\n', 'r.csv').ctos[0].livres, null);
});
test('KML points are read as lng,lat', () => {
  const kml = '<kml><Placemark><name>CTO 7</name><Point><coordinates>-40.2,-20.1,0</coordinates></Point></Placemark><Placemark><LineString/></Placemark></kml>';
  assert.deepStrictEqual(I.parseRede(kml, 'rede.kml').ctos, [{ id: 'CTO 7', lat: -20.1, lng: -40.2, livres: null }]);
});
test('files without usable rows are rejected', () => {
  assert.throws(() => I.parseRede('nome;endereco\nx;y\n', 'a.csv'), /latitude/);
  assert.throws(() => I.parseContatos('nome;fone\na;1\n'), /cnpj/);
});
test('contacts are keyed by CNPJ digits and need a phone', () => {
  assert.deepStrictEqual(I.parseContatos('CNPJ;Telefone\n12.345.678/0001-90;(27) 99999-1111\n11111111000111;\n'), { '12345678000190': '(27) 99999-1111' });
});
test('applying a network recomputes distance, ports and score', () => {
  const lead = { id: '1', lat: -20.1, lng: -40.2, nota: 5, motivos: [{ texto: 'Pequeno porte', pts: 2 }, { texto: 'A 400 m da rede', pts: 1 }, { texto: 'CTO mais próxima sem porta livre', pts: -3 }] };
  const far = { ...lead, id: '2', lat: -20.2 };
  const out = I.applyNetwork([lead, far], [{ id: 'A', lat: -20.1005, lng: -40.2, livres: 3 }]);
  assert.strictEqual(out.length, 1);
  assert.deepStrictEqual([out[0].dist_m, out[0].portas_livres, out[0].nota], [56, 3, 5]);
  assert.deepStrictEqual(out[0].motivos.map(m => m.texto), ['Pequeno porte', 'A 56 m da rede']);
  assert.strictEqual(I.applyNetwork([lead], [{ id: 'A', lat: -20.1, lng: -40.2, livres: 0 }])[0].nota, 2);
});
test('company base file is validated', () => {
  assert.throws(() => I.parseBase('{"leads":[{"id":"1"}]}'), /base/i);
  assert.throws(() => I.parseBase('oi'), /base/i);
});
