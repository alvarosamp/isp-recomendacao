"""Gera data/hoje.json a partir do CSV PRIVADO de empresas (Receita × CNEFE).
Publica só pessoa jurídica, sem contato nem endereço; a distância à rede é calculada no navegador."""
import csv, json, re, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / 'dados_rfb_cnpj/saida/empresas_es_geo.csv')
PER_GROUP = 600
SETORES = {'8112500': ('Condomínio: muitas unidades no mesmo ponto', 3), '85': ('Educação: uso intenso de internet', 2),
           '86': ('Saúde: depende de conexão estável', 2), '55': ('Hospedagem: internet para hóspedes', 2),
           '62': ('Tecnologia: depende de conexão', 2), '69': ('Contabilidade e advocacia: depende de conexão', 2)}


def score(porte, cnae, filial):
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
    return sum(x['pts'] for x in m), m


def is_person(razao):
    return bool(re.search(r'\d{11}\s*$', razao)) or bool(re.match(r'^[\d.]{8,}\s', razao))


def eligible(r):
    """Pessoa jurídica com posição confiável, fora da administração pública."""
    if not r['lat'] or r['precisao'] == 'cep' or r['cnae'].startswith('84') or is_person(r['razao_social']):
        return False
    # Empresário individual e MEI têm razão social igual a nome de pessoa: exige forma societária.
    return bool(re.search(r'\b(LTDA|S/?A|S\.A\.?|EIRELI|CONDOMINIO|ASSOCIACAO|COOPERATIVA|INSTITUTO|FUNDACAO)\b', r['razao_social']))


def record(r):
    nota, motivos = score(r['porte'], r['cnae'], r['matriz_filial'] == 'FILIAL')
    return {'id': r['cnpj'], 'city_id': r['city_id'], 'segmento': r['segmento'],
            'nome': r['nome_fantasia'].strip() or r['razao_social'].strip(), 'cnpj': r['cnpj'],
            'cnae_descricao': r['cnae_descricao'], 'porte': r['porte'], 'bairro': r['bairro'].strip(),
            'desde': r['data_inicio'][:4], 'lat': float(r['lat']), 'lng': float(r['lng']), 'nota': nota, 'motivos': motivos}


def build(rows):
    groups = {}
    for r in rows:
        if eligible(r):
            lead = record(r)
            lead.update(lat=round(lead['lat'], 3), lng=round(lead['lng'], 3))
            groups.setdefault((r['city_id'], r['segmento']), []).append(lead)
    order = lambda x: (-x['nota'], x['desde'] or '9999', x['id'])  # empate: empresa mais antiga primeiro
    leads = []
    for key in sorted(groups):
        leads += sorted(groups[key], key=order)[:PER_GROUP]
    return sorted(leads, key=order)


if __name__ == '__main__':
    with open(SRC, encoding='utf-8') as f:
        leads = build(csv.DictReader(f))
    meta = {'source': 'Receita Federal (CNPJ 2026-11) × IBGE CNEFE 2022', 'generated_at': date.today().isoformat(),
            'contacts_removed': True, 'network_synthetic': False,
            'limitations': ['Posição aproximada (cerca de 100 m).',
                            'Só empresas com forma societária no nome, até 600 por cidade e segmento.']}
    (ROOT / 'data/hoje.json').write_text(json.dumps({'meta': meta, 'leads': leads}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(leads), 'leads')
