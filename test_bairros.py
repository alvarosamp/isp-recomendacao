import json
import unittest
from pathlib import Path

import export_bairros

DATA = json.loads((Path(__file__).parent / 'data/bairros.json').read_text(encoding='utf-8'))


class BairrosTest(unittest.TestCase):
    def test_published_data_is_aggregate_and_consistent(self):
        for r in DATA['bairros']:
            self.assertLessEqual(r['domicilios_alcance'], r['domicilios'])
            self.assertGreaterEqual(r['domicilios_alcance'], export_bairros.MIN_HOMES)
            self.assertNotIn('_pts', r)

    def test_only_homes_and_companies_in_reach_count(self):
        near, far = (-20.0, -40.0), (-20.05, -40.0)
        addresses = [(*near, 'Centro', True)] * 60 + [(*far, 'Centro', True)] * 10
        r, = export_bairros.aggregate('serra', addresses, [near], [(*near, 'comercial'), (*far, 'industrial')])
        self.assertEqual((r['domicilios'], r['domicilios_alcance'], r['comercial_alcance'], r['industrial_alcance']), (70, 60, 1, 0))


if __name__ == '__main__':
    unittest.main()
