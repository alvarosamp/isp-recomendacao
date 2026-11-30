"""Gera data/bairros.json: domicílios (IBGE CNEFE 2022) e empresas por bairro, perto da rede (fictícia).
Só contagens agregadas. Entradas locais fora do git: CNEFE e CSV privado de empresas."""
import csv, json, math, unicodedata, zipfile
from datetime import date
from pathlib import Path
from export_hoje import meters, is_person

ROOT = Path(__file__).resolve().parent
BASE = Path.home() / 'dados_rfb_cnpj'
CITIES = {'serra': '3205002', 'vila-velha': '3205200', 'vitoria': '3205309'}
REACH, MIN_HOMES = 300, 50


def key(name):
    s = unicodedata.normalize('NFKD', name or '').encode('ascii', 'ignore').decode().upper()
    return ' '.join(s.split())


def grid(lat, lng):
    return (round(lat / .001), round(lng / .001))


def aggregate(city, addresses, ctos, companies):
    """addresses: [(lat,lng,localidade,é_domicílio)]; companies: [(lat,lng,segmento)] já filtradas."""
    out, where, near_cache = {}, {}, {}
    def near(p):
        g = (round(p[0], 4), round(p[1], 4))
        if g not in near_cache:
            near_cache[g] = any(meters(p, c) <= REACH for c in ctos)
        return near_cache[g]
    def row(name):
        return out.setdefault(key(name), {'city_id': city, 'bairro': key(name), 'domicilios': 0, 'domicilios_alcance': 0,
                                          'comercial_alcance': 0, 'industrial_alcance': 0, '_pts': []})
    for lat, lng, loc, home in addresses:
        if not key(loc):
            continue
        where.setdefault(grid(lat, lng), key(loc))
        if home:
            r = row(loc); r['domicilios'] += 1
            if near((lat, lng)):
                r['domicilios_alcance'] += 1; r['_pts'].append((lat, lng))
    for lat, lng, seg in companies:
        loc = where.get(grid(lat, lng))
        if loc and near((lat, lng)):
            row(loc)[seg + '_alcance'] += 1
    result = []
    for r in out.values():
        pts = r.pop('_pts')
        if r['domicilios_alcance'] < MIN_HOMES:
            continue
        c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
        dist = sorted(meters(c, p) for p in pts)
        r.update(lat=round(c[0], 4), lng=round(c[1], 4), raio_km=max(0.2, round(dist[int(len(dist) * .9)] / 1000, 1)),
                 cobertura_pct=round(100 * r['domicilios_alcance'] / r['domicilios']))
        result.append(r)
    return result


if __name__ == '__main__':
    sim = json.loads((ROOT / 'data/simulation.json').read_text(encoding='utf-8'))
    with open(BASE / 'saida/empresas_es_geo.csv', encoding='utf-8') as f:
        comp = {}
        for r in csv.DictReader(f):
            if r['lat'] and r['precisao'] != 'cep' and not r['cnae'].startswith('84') and not is_person(r['razao_social']):
                comp.setdefault(r['city_id'], []).append((float(r['lat']), float(r['lng']), r['segmento']))
    rows = []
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
        ctos = [(c['lat'], c['lng']) for c in sim['ctos'] if c['city_id'] == city]
        rows += aggregate(city, addr, ctos, comp.get(city, []))
        print(city, len(addr), flush=True)
    rows.sort(key=lambda r: (-r['domicilios_alcance'], r['bairro']))
    meta = {'source': 'IBGE CNEFE 2022 × Receita Federal (CNPJ 2026-11)', 'generated_at': date.today().isoformat(),
            'network_synthetic': True, 'reach_m': REACH,
            'limitations': ['Rede fictícia: o alcance é ilustrativo.', 'Domicílios do Censo 2022, não assinantes nem demanda.',
                            'Bairro é a localidade registrada pelo IBGE.', f'Só bairros com {MIN_HOMES} domicílios ou mais ao alcance.']}
    (ROOT / 'data/bairros.json').write_text(json.dumps({'meta': meta, 'bairros': rows}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(rows), 'bairros')
