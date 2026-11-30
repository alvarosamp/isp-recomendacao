"""Gera data/bairros.json: domicílios (IBGE CNEFE 2022) e empresas por bairro, em quadras de ~100 m; o navegador cruza com a rede.
Só contagens agregadas. Entradas locais fora do git: CNEFE e CSV privado de empresas."""
import csv, json, unicodedata, zipfile
from datetime import date
from pathlib import Path
from export_hoje import is_person

ROOT = Path(__file__).resolve().parent
BASE = Path.home() / 'dados_rfb_cnpj'
CITIES = {'serra': '3205002', 'vila-velha': '3205200', 'vitoria': '3205309'}
REACH, MIN_HOMES = 300, 50


def key(name):
    s = unicodedata.normalize('NFKD', name or '').encode('ascii', 'ignore').decode().upper()
    return ' '.join(s.split())


def grid(lat, lng):
    return (round(lat / .001), round(lng / .001))


def aggregate(city, addresses, companies):
    """addresses: [(lat,lng,localidade,é_domicílio)]; companies: [(lat,lng,segmento)] já filtradas.
    Devolve {(bairro, quadra de ~100 m): [soma_lat, soma_lng, n, domicílios, comércio, indústria]}."""
    cells, where = {}, {}
    def cell(name, lat, lng):
        return cells.setdefault((name, grid(lat, lng)), [0, 0, 0, 0, 0, 0])
    for lat, lng, loc, home in addresses:
        name = key(loc)
        if not name:
            continue
        where.setdefault(grid(lat, lng), name)
        if home:
            c = cell(name, lat, lng)
            c[0] += lat; c[1] += lng; c[2] += 1; c[3] += 1
    for lat, lng, seg in companies:
        name = where.get(grid(lat, lng))
        if name:
            c = cell(name, lat, lng)
            c[0] += lat; c[1] += lng; c[2] += 1; c[4 if seg == 'comercial' else 5] += 1
    return cells


if __name__ == '__main__':
    with open(BASE / 'saida/empresas_es_geo.csv', encoding='utf-8') as f:
        comp = {}
        for r in csv.DictReader(f):
            if r['lat'] and r['precisao'] != 'cep' and not r['cnae'].startswith('84') and not is_person(r['razao_social']):
                comp.setdefault(r['city_id'], []).append((float(r['lat']), float(r['lng']), r['segmento']))
    names, cells = [], []
    for city, code in CITIES.items():
        z = zipfile.ZipFile(BASE / f'cnefe/qg_810_endereco_Munic{code}.json.zip')
        feats = json.loads(z.read(next(n for n in z.namelist() if n.endswith('.json'))))['features']
        seen, addr = set(), []
        for f in feats:
            p = f['properties']
            if int(p['NV_GEO_COORD']) == 1 and p['COD_UNICO_ENDERECO'] not in seen:
                seen.add(p['COD_UNICO_ENDERECO'])
                lng, lat = f['geometry']['coordinates'][:2]
                addr.append((lat, lng, p['DSC_LOCALIDADE'], str(p['COD_ESPECIE']) == '1'))
        index = {}
        for (name, _), c in sorted(aggregate(city, addr, comp.get(city, [])).items()):
            if name not in index:
                index[name] = len(names); names.append([city, name])
            cells.append([index[name], round(c[0] / c[2], 4), round(c[1] / c[2], 4), c[3], c[4], c[5]])
        print(city, len(addr), flush=True)
    meta = {'source': 'IBGE CNEFE 2022 × Receita Federal (CNPJ 2026-11)', 'generated_at': date.today().isoformat(),
            'contacts_removed': True, 'reach_m': REACH, 'min_homes': MIN_HOMES,
            'limitations': ['Domicílios do Censo 2022, não assinantes nem demanda.', 'Bairro é a localidade registrada pelo IBGE.',
                            'Contagens agrupadas em quadras de cerca de 100 m.']}
    (ROOT / 'data/bairros.json').write_text(json.dumps({'meta': meta, 'bairros': names, 'cells': cells}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(names), 'bairros', len(cells), 'quadras')
