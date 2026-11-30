"""Gera data/hoje.json a partir do CSV PRIVADO de empresas (Receita × CNEFE).
Publica só pessoa jurídica perto da rede (fictícia), sem contato nem endereço."""
import csv, json, math, re, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / 'dados_rfb_cnpj/saida/empresas_es_geo.csv')
MAX_DIST, PER_GROUP = 500, 300
SETORES = {'8112500': ('Condomínio: muitas unidades no mesmo ponto', 3), '85': ('Educação: uso intenso de internet', 2),
           '86': ('Saúde: depende de conexão estável', 2), '55': ('Hospedagem: internet para hóspedes', 2),
           '62': ('Tecnologia: depende de conexão', 2), '69': ('Contabilidade e advocacia: depende de conexão', 2)}


def score(porte, cnae, filial, dist, livres):
    m = []
    add = lambda texto, pts: m.append({'texto': texto, 'pts': pts})
    if cnae == '8112500':
        add('Condomínio: porte da Receita não indica tamanho', 2)
    else:
        add(*{'DEMAIS': ('Porte médio ou grande', 3), 'EPP': ('Pequeno porte', 2), 'ME': ('Microempresa', 1)}.get(porte, ('Porte não informado', 0)))
    setor = SETORES.get(cnae) or SETORES.get(cnae[:2])
    if setor:
        add(*setor)
    if filial:
        add('Filial: a decisão pode estar na matriz', -1)
    add(f'A {dist} m da rede', 3 if dist <= 150 else 2 if dist <= 300 else 1)
    if livres <= 0:
        add('CTO mais próxima sem porta livre', -3)
    return sum(x['pts'] for x in m), m


def meters(a, b):
    return math.hypot((b[0] - a[0]) * 111320, (b[1] - a[1]) * 111320 * math.cos(math.radians(a[0])))


def is_person(razao):
    return bool(re.search(r'\d{11}\s*$', razao)) or bool(re.match(r'^[\d.]{8,}\s', razao))


def eligible(r):
    """Pessoa jurídica com posição confiável, fora da administração pública."""
    if not r['lat'] or r['precisao'] == 'cep' or r['cnae'].startswith('84') or is_person(r['razao_social']):
        return False
    # Empresário individual e MEI têm razão social igual a nome de pessoa: exige forma societária.
    return bool(re.search(r'\b(LTDA|S/?A|S\.A\.?|EIRELI|CONDOMINIO|ASSOCIACAO|COOPERATIVA|INSTITUTO|FUNDACAO)\b', r['razao_social']))


def record(r, dist=None, livres=1):
    nota, motivos = score(r['porte'], r['cnae'], r['matriz_filial'] == 'FILIAL', dist or 0, livres)
    if dist is None:
        motivos = [m for m in motivos if not m['texto'].endswith('da rede')]
        nota = sum(m['pts'] for m in motivos)
    return {'id': r['cnpj'], 'city_id': r['city_id'], 'segmento': r['segmento'],
            'nome': r['nome_fantasia'].strip() or r['razao_social'].strip(), 'cnpj': r['cnpj'],
            'cnae_descricao': r['cnae_descricao'], 'porte': r['porte'], 'bairro': r['bairro'].strip(),
            'lat': float(r['lat']), 'lng': float(r['lng']), 'nota': nota, 'motivos': motivos}


def build(rows, sim):
    used = {}
    for c in sim['clients']:
        if c['status'] != 'cancelled':
            used[c['cto_id']] = used.get(c['cto_id'], 0) + 1
    ctos = {}
    for c in sim['ctos']:
        ctos.setdefault(c['city_id'], []).append(c)
    groups = {}
    for r in rows:
        if not eligible(r):
            continue
        p = (float(r['lat']), float(r['lng']))
        near = min(((meters(p, (c['lat'], c['lng'])), c) for c in ctos.get(r['city_id'], [])), key=lambda t: t[0], default=None)
        if not near or near[0] > MAX_DIST:
            continue
        dist, cto = round(near[0]), near[1]
        livres = cto.get('capacity', 16) - used.get(cto['id'], 0)
        lead = record(r, dist, livres)
        lead.update(lat=round(p[0], 3), lng=round(p[1], 3), dist_m=dist, cto_id=cto['id'], portas_livres=livres)
        groups.setdefault((r['city_id'], r['segmento']), []).append(lead)
    leads = []
    for key in sorted(groups):
        leads += sorted(groups[key], key=lambda x: (-x['nota'], x['dist_m'], x['id']))[:PER_GROUP]
    return sorted(leads, key=lambda x: (-x['nota'], x['dist_m'], x['id']))


if __name__ == '__main__':
    sim = json.loads((ROOT / 'data/simulation.json').read_text(encoding='utf-8'))
    with open(SRC, encoding='utf-8') as f:
        leads = build(csv.DictReader(f), sim)
    meta = {'source': 'Receita Federal (CNPJ 2026-11) × IBGE CNEFE 2022', 'generated_at': date.today().isoformat(),
            'contacts_removed': True, 'network_synthetic': True,
            'limitations': ['Rede, CTOs e portas são fictícias.', 'Posição aproximada (cerca de 100 m).',
                            'Só empresas com forma societária no nome, até 500 m da rede, até 300 por cidade e segmento.']}
    (ROOT / 'data/hoje.json').write_text(json.dumps({'meta': meta, 'leads': leads}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(leads), 'leads')
