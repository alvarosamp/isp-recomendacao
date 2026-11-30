import json
import re
import unittest
from pathlib import Path

import export_hoje

DATA = json.loads((Path(__file__).parent / 'data/hoje.json').read_text(encoding='utf-8'))


class HojeTest(unittest.TestCase):
    def test_reasons_add_up_and_nothing_is_synthetic(self):
        for l in DATA['leads']:
            self.assertEqual(sum(m['pts'] for m in l['motivos']), l['nota'])
            self.assertNotIn('dist_m', l)
        self.assertFalse(DATA['meta']['network_synthetic'])

    def test_no_contacts_or_person_ids_published(self):
        banned = {'telefone', 'telefone1', 'telefone2', 'email', 'logradouro', 'numero', 'cep', 'razao_social'}
        for l in DATA['leads']:
            self.assertFalse(banned & set(l))
            self.assertIsNone(re.search(r'\d{11}|@|\d{4,5}-\d{4}', l['nome']), l['nome'])

    def test_individual_entrepreneurs_are_skipped(self):
        row = dict(city_id='serra', segmento='comercial', cnpj='1', nome_fantasia='', matriz_filial='MATRIZ', cnae='4711301',
                   cnae_descricao='x', porte='ME', bairro='b', data_inicio='20200101', lat='-20.0', lng='-40.0', precisao='endereco')
        rows = [dict(row, razao_social=r) for r in ('JOAO DA SILVA 12345678901', 'MARIA SOUZA', 'PADARIA BOA LTDA')]
        self.assertEqual([l['nome'] for l in export_hoje.build(rows)], ['PADARIA BOA LTDA'])


if __name__ == '__main__':
    unittest.main()
