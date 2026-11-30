# Desenho: prospecção comercial para o provedor

## Intenção
O comprador é o provedor de internet. O software ajuda o time comercial a **aumentar a base de clientes**: o vendedor visita e liga, e o comercial escolhe bairros para anunciar. O diferencial é cruzar leads com rede, domicílios e **mudança vista por satélite**.

## Objetivos
- Uma tela principal que responde "quem e onde abordar hoje".
- Três segmentos: residencial, comercial, industrial.
- Resultado de cada abordagem registrado no próprio item.
- Lista de bairros exportável para o tráfego pago.

## Fora do escopo
- Login, banco de dados e fila compartilhada entre vendedores (etapa seguinte, quando um provedor for usar em equipe).
- Lista de pessoas físicas ou telefones residenciais.
- Telefones reais no site público.

## O que não pode acontecer
- Prometer que o satélite conta casas ou clientes, ou apresentar rede simulada como real.
- Publicar contato real no site ou no git.

## Abordagens consideradas
1. **Tela de trabalho nova, sem servidor (escolhida).** Rápida e demonstrável; cada aparelho guarda o próprio andamento.
2. Sistema com login e banco. Produto de equipe; mais trabalho, custo e LGPD. Fica para depois.
3. Só enxugar as telas atuais. Barato, mas não liga lead à rede nem mostra bairros.

## Telas
**Hoje** (inicial): filtros de cidade e segmento; mapa e lista ordenada.
- Comercial e industrial: empresa, bairro, distância à rede, motivos da nota; botões Ligar, Rota, Resultado (visitei, liguei, interessado, sem interesse, fechou; próximo contato).
- Residencial: quadras (200 m) e bairros, com domicílios, distância à rede, porta livre e sinal de obra; botões Rota e Resultado (porta a porta).

**Bairros**: ranking por domicílios ao alcance da rede, empresas e obras recentes; exportar CSV para anúncios.

As telas atuais vão para um menu "Mais". O CRM existente passa a receber os resultados registrados em "Hoje".

## Dados
| Camada | Fonte | Observação |
|---|---|---|
| Empresas e indústrias | Receita (CNPJ), posição pelo CNEFE | industrial = CNAE 05 a 33; comercial = demais; condomínios entram em comercial |
| Domicílios | IBGE CNEFE 2022 | já em `territory.json` |
| Obras | Sentinel-2, jun–out 2023 × jun–out 2026 | UTM 24S no ES |
| Rede | arquivo CSV/KML do provedor, carregado no navegador | demo usa a rede fictícia, marcada |
| Contatos | CSV privado carregado no navegador | demo usa números fictícios, marcados |

Cidades da primeira versão: Serra, Vitória e Vila Velha.

## Radar de obras (resultado do teste de 29/11/2026, Serra)
- Regra atual: 1.937 quadras; só 2 ou 3 das 20 mais fortes eram obra.
- Com filtro de **≥30 domicílios em 300 m** e **ganho médio de refletância visível ≥0,04**: 63 quadras; as 20 mais fortes mostravam obra (cerca de 8 com construções ou galpões), várias no mesmo canteiro.
- Limites: conferência visual em imagem de 10 m; filtro ajustado depois do primeiro resultado; 43 quadras não conferidas.

Antes de publicar: conferir as 63 em imagem de alta resolução, medir também Vitória e Vila Velha, e agrupar quadras vizinhas num só local. Rótulo na tela: "possível obra, confirme no local". Sem separar automaticamente terraplenagem de construção pronta.

Fora do filtro ficam loteamentos novos longe de moradias; é aceitável na venda imediata, não na análise de expansão.

## Ordem de entrega
1. Dados (coletados em 29/11/2026, fora do git, em `~/dados_rfb_cnpj/saida/`): 269.292 empresas ativas das três cidades (Receita) com posição pelo CNEFE/IBGE, e locais de possível obra por cidade. Falta publicar um recorte sem contatos. O Google Maps deixa de ser necessário para as coordenadas.
2. Tela "Hoje" para comercial e industrial.
3. Radar do ES e segmento residencial.
4. Tela "Bairros".
5. Importação de rede e contatos.

## Decisões deixadas a quem constrói
- Fórmula da nova nota (partir da atual e somar distância à rede; mostrar os motivos).
- Origem das coordenadas dos leads (a coleta do Google Maps ou o endereço do CNPJ), sem publicar endereço completo.
- Fronteiras de bairro: usar o bairro dos endereços; quadra sem bairro conhecido fica "sem bairro".
- Leads residenciais não têm nota individual; a ordem é domicílios × proximidade × obra.
