"""Gera, FORA do git, os arquivos que o provedor carrega no navegador:
base_empresas.json (todas as pessoas jurídicas das três cidades) e contatos.csv."""
import csv, json, sys
from pathlib import Path
from export_hoje import SRC, eligible, record

OUT = Path.home() / 'dados_rfb_cnpj/saida'

if __name__ == '__main__':
    with open(sys.argv[1] if len(sys.argv) > 1 else SRC, encoding='utf-8') as f:
        rows = [r for r in csv.DictReader(f) if eligible(r)]
    (OUT / 'base_empresas.json').write_text(json.dumps({'leads': [record(r) for r in rows]}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    with open(OUT / 'contatos.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, delimiter=';'); w.writerow(['cnpj', 'telefone'])
        w.writerows((r['cnpj'], r['telefone1'] or r['telefone2']) for r in rows if r['telefone1'] or r['telefone2'])
    print(len(rows), 'empresas ->', OUT)
