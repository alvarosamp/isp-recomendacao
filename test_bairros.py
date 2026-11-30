import json
import unittest
from pathlib import Path

import export_bairros

DATA = json.loads((Path(__file__).parent / 'data/bairros.json').read_text(encoding='utf-8'))


class BairrosTest(unittest.TestCase):
    def test_published_data_is_aggregate(self):
        for cell in DATA['cells']:
            self.assertEqual(len(cell), 6)
            self.assertLess(cell[0], len(DATA['bairros']))
        self.assertTrue(DATA['meta']['contacts_removed'])

    def test_homes_and_companies_are_counted_per_neighborhood_cell(self):
        p = (-20.0, -40.0)
        cells = export_bairros.aggregate('serra', [(*p, 'Centro', True)] * 3 + [(*p, 'Centro', False)], [(*p, 'comercial'), (-21.0, -40.0, 'industrial')])
        (name, _), values = next(iter(cells.items()))
        self.assertEqual((len(cells), name, values[3], values[4], values[5]), (1, 'CENTRO', 3, 1, 0))


if __name__ == '__main__':
    unittest.main()
