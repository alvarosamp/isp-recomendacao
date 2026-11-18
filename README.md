# isp-recomendacao

Plataforma de inteligência comercial e de rede para **provedores de internet (ISPs)**. O comprador é o provedor: a ferramenta ajuda a ganhar assinantes por km de fibra, reter clientes e decidir onde expandir.

Demonstração para a Grande Vitória (ES): **Vila Velha, Vitória e Serra**.

## O que tem

| Tela | Para quê |
|---|---|
| Mercado real | Participação das prestadoras por cidade, com dados reais de banda larga fixa da Anatel (ranking e HHI) |
| Risco de cancelamento | Fila de retenção priorizada por pontuação explicável (suspensão, sinal óptico, CTO com ocorrência, vizinhos que cancelaram, fim da fidelidade) |
| CRM comercial | Funil, checklists e painel para o time de vendas do provedor |
| Prospecção ES | Empresas e condomínios priorizados, cruzados com o CNPJ da Receita Federal, sem dados de contato |
| Rede, instalações, oportunidades | Mapa de POPs, CTOs, portas e pedidos |
| Planejar expansão, radar, inspeção | Rota de drop, crescimento urbano por satélite e inspeção simulada |

## Dados: o que é real e o que é simulado

- **Real:** mercado Anatel, território IBGE (CNEFE), vias OpenStreetMap, cadastro de CNPJ da Receita (apenas atributos públicos agregados nos leads).
- **Simulado e marcado como tal:** POPs, CTOs, clientes, sinais ópticos, pedidos e incidentes. Servem para demonstrar as telas; não representam nenhum provedor real.
- Contatos (telefone, e-mail, nomes de pessoas) **não** entram no repositório.

## Rodar

Só Python padrão (3.12) para o servidor:

```bash
python3 server.py
```

Abrir <http://localhost:18089>.

## Testar

```bash
python3 -m unittest discover -p "test_*.py"
node --test test_churn.cjs test_crm.cjs test_inspection.cjs
```

A integração contínua roda os mesmos comandos a cada push (`.github/workflows/ci.yml`).

## Estrutura

- `server.py`, `api/`, `build_vercel.py`, `vercel.json`: servidor local e build para a Vercel (ver `VERCEL.md`)
- `web/`: interface (JS puro + Leaflet) e motores puros `churn-engine.js` e `crm-engine.js`
- `generate.py`, `fetch_roads.py`: rede sintética determinística sobre as vias reais
- `collect_market.py`, `collect_territory.py`, `export_leads.py`: coleta de dados reais
- `data/`: dados gerados e proveniência (`data/anatel-cache/` fica fora do git)
- `docs/notas-tecnicas.md`: detalhes de método do radar, planejador e inspeção

## Próximos passos

Importar a base real do provedor (CTOs, contratos, sinal óptico) para substituir a rede simulada, e calibrar os pesos do risco de cancelamento com o histórico real de cancelamentos.
