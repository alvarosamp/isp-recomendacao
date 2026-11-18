"""Gera data/leads.json a partir do CSV enriquecido LOCAL (fora do git).
Sem telefone, e-mail, site, endereço completo nem nomes de pessoas:
MEI/empresário individual (razão social com CPF ou nome próprio) tem nome e CNPJ omitidos."""
import csv, json, re, sys
from datetime import date
from pathlib import Path
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / 'dados_rfb_cnpj/saida/leads_vv_vix_enriquecido.csv')
OUT = Path(__file__).resolve().parent / 'data/leads.json'
def bairro(a):
    p = [x.strip() for x in (a or '').split(' - ')]
    return p[-2].split(',')[0] if len(p) >= 3 else ''
PUB = re.compile(r'\b(secretaria|prefeitura|municipal|estadual|federal|cmei|emef|emei|governo|tribunal|conselho de escola|caixa escolar)\b', re.I)
def publico(r):  # órgão/escola pública: compra por licitação, fora da prospecção direta
    return r['cnae_principal'][:3] in ('841', '842', '843') or bool(PUB.search(r['title'] + ' ' + r['razao_social']))
def score(r, ok):
    """Devolve (pontos, motivos): cada motivo é {texto, pts}, para o relatório do lead explicar a nota."""
    # Revisado após teste com empresas reais (17/11/2026):
    # - condomínio (CNAE 8112-5/00) sai sempre como porte DEMAIS na RFB: porte não diz tamanho → neutro (2)
    # - filial de rede (ex.: Marista): compra decidida fora → -1 e marcado
    # - avaliações no Google (>=100) indicam fluxo de pessoas/uso de rede → +1
    m = []
    def add(texto, pts):
        m.append({'texto': texto, 'pts': pts})
    if ok:
        add('CNPJ confirmado na Receita', 3)
        if r['cnae_principal'] == '8112500':
            add('Condomínio: porte da Receita não indica tamanho (neutro)', 2)
        else:
            porte = r['porte']
            add({'DEMAIS': 'Porte médio/grande', 'EPP': 'Pequeno porte', 'ME': 'Microempresa'}.get(porte, 'Porte não informado'), {'DEMAIS': 3, 'EPP': 2, 'ME': 1}.get(porte, 1))
        if r['matriz_filial'] == 'FILIAL':
            add('Filial de rede: decisão de compra fora da unidade', -1)
    c = r['category'].lower()
    if any(k in c for k in ('condom', 'apart', 'residenc', 'escola', 'educa', 'clínic', 'policl')):
        add('Setor com uso intenso de internet (condomínio, escola ou clínica)', 3)
    elif any(k in c for k in ('creche', 'médic', 'fabric', 'contab', 'hotel')):
        add('Setor com demanda recorrente de conectividade', 2)
    else:
        add('Setor genérico', 1)
    if publico(r):
        add('Órgão ou escola pública: compra por licitação', -4)
    if (r['review_count'] or '').isdigit() and int(r['review_count']) >= 100:
        add('100 ou mais avaliações no Google (fluxo de pessoas)', 1)
    return sum(x['pts'] for x in m), m
rows = []
for r in csv.DictReader(open(SRC, encoding='utf-8')):
    ok = r['match_method'] in ('telefone', 'cep+nome', 'endereco')
    pessoa = bool(re.search(r'\d{11}$', r['razao_social'].strip()))  # MEI: razão social termina em CPF
    pts, motivos = score(r, ok)
    rows.append({
        'city_id': r['city_id'], 'setor': r['category'] or 'Não informado', 'bairro': bairro(r['address']),
        'nome': None if pessoa else r['title'], 'cnpj': r['cnpj'] if ok and not pessoa else None,
        'cnae': r['cnae_principal'] if ok else None, 'cnae_descricao': r['cnae_descricao'] if ok else None,
        'porte': r['porte'] if ok else None, 'idade_anos': float(r['idade_anos']) if ok and r['idade_anos'] else None,
        'match_method': r['match_method'] if ok else ('nome_divergente' if r['match_method'] == 'telefone_nome_divergente' else 'sem_match'),
        'match_score': int(r['match_score']) if ok else None, 'prioridade': pts, 'motivos': motivos, 'publico': publico(r), 'filial': ok and r['matriz_filial'] == 'FILIAL', 'avaliacoes': int(r['review_count']) if (r['review_count'] or '').isdigit() else None})
rows.sort(key=lambda x: (-x['prioridade'], -(x['avaliacoes'] or 0)))
meta = {'source': 'Google Maps (coleta local) × Receita Federal — CNPJ dados abertos 2026-11', 'generated_at': date.today().isoformat(),
        'synthetic': False, 'contacts_removed': True,
        'score': 'CNPJ confirmado (+3) + porte (DEMAIS 3, EPP 2, ME 1; condomínio neutro 2) − filial de rede (−1) + setor (condomínio/escola/clínica 3; contabilidade/indústria/creche/hotel 2; outros 1) + 100 ou mais avaliações no Google (+1) − órgão ou escola pública (−4, compra por licitação)',
        'limitations': ['Telefone, e-mail, site e endereço completo ficam fora do repositório.', 'MEI e empresário individual: nome e CNPJ omitidos por identificarem pessoa física.', 'Casamento automático; amostra manual de 20 casos: 17 corretos, 1 duvidoso, 2 corretamente marcados como divergentes.', 'Prioridade é heurística para ordem de visita, não estimativa de receita.']}
OUT.write_text(json.dumps({'meta': meta, 'leads': rows}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(len(rows), 'leads ->', OUT)
