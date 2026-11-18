import json
import unittest
from pathlib import Path

DATA = json.loads((Path(__file__).parent / 'data/leads.json').read_text(encoding='utf-8'))


class LeadsTest(unittest.TestCase):
    def test_every_score_is_explained_by_its_reasons(self):
        for lead in DATA['leads']:
            self.assertEqual(sum(m['pts'] for m in lead['motivos']), lead['prioridade'])
            self.assertTrue(all(m['texto'] for m in lead['motivos']))

    def test_no_contact_fields_are_published(self):
        banned = {'telefone', 'phone', 'email', 'site', 'website', 'endereco', 'address'}
        for lead in DATA['leads']:
            self.assertFalse(banned & set(lead))
        self.assertTrue(DATA['meta']['contacts_removed'])

    def test_list_is_sorted_by_priority(self):
        pts = [l['prioridade'] for l in DATA['leads']]
        self.assertEqual(pts, sorted(pts, reverse=True))


if __name__ == '__main__':
    unittest.main()
