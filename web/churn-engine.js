/* Risco de cancelamento por instalação. Funções puras; sinais explicáveis, pesos declarados.
   Na demonstração os sinais vêm da simulação; com um provedor real, viriam do ERP (faturas, chamados) e da gerência (sinal óptico). */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  // Cada sinal: peso (pontos) + ação recomendada para o time de retenção.
  const SIGNALS = {
    suspended: { weight: 35, label: 'Contrato suspenso (indício de inadimplência)', action: 'Ligar para negociar débito antes do corte definitivo' },
    optical_critical: { weight: 30, label: 'Sinal óptico crítico (≤ −25 dBm)', action: 'Abrir visita técnica preventiva (limpar conector / trocar drop)' },
    optical_weak: { weight: 15, label: 'Sinal óptico no limite (−25 a −24 dBm)', action: 'Monitorar e agendar revisão do drop' },
    cto_incident: { weight: 25, label: 'CTO com ocorrência (rompimento ou manutenção)', action: 'Avisar o cliente proativamente e oferecer crédito pela indisponibilidade' },
    neighbors_cancelled: { weight: 20, label: 'Vizinhos da mesma CTO cancelaram nos últimos 60 dias', action: 'Verificar oferta de concorrente na rua; preparar contraproposta' },
    contract_end: { weight: 15, label: 'Fim da fidelidade de 12 meses (mês 11 a 13)', action: 'Oferecer renovação com upgrade de velocidade' },
    early_life: { weight: 10, label: 'Cliente novo (menos de 90 dias)', action: 'Ligação de boas-vindas e checagem da instalação' },
  };
  const LEVELS = [[60, 'alto'], [30, 'medio'], [0, 'baixo']];

  function assess(client, ctx) {
    if (client.status === 'cancelled') return null;
    const hits = [];
    if (client.status === 'suspended') hits.push('suspended');
    if (client.optical_dbm != null && client.optical_dbm <= -25) hits.push('optical_critical');
    else if (client.optical_dbm != null && client.optical_dbm <= -24) hits.push('optical_weak');
    const cto = ctx.ctos[client.cto_id];
    if (cto && cto.status !== 'operational') hits.push('cto_incident');
    if ((ctx.recentCancels[client.cto_id] || 0) >= 2) hits.push('neighbors_cancelled');
    const tenure = days(client.installed_at, ctx.asOf);
    if (tenure >= 330 && tenure <= 400) hits.push('contract_end');
    if (tenure < 90) hits.push('early_life');
    const score = Math.min(100, hits.reduce((t, k) => t + SIGNALS[k].weight, 0));
    const level = LEVELS.find(([min]) => score >= min)[1];
    return { id: client.id, city_id: client.city_id, cto_id: client.cto_id, street: client.street, mrr: client.monthly_price, speed_mbps: client.speed_mbps,
      tenure_days: tenure, score, level, signals: hits.map(k => ({ id: k, ...SIGNALS[k] })), action: hits.length ? SIGNALS[hits[0]].action : null };
  }

  function rank(clients, ctos, asOf) {
    const ctoMap = Object.fromEntries(ctos.map(c => [c.id, c]));
    const recentCancels = {};
    clients.forEach(c => { if (c.cancelled_at && days(c.cancelled_at, asOf) <= 60 && days(c.cancelled_at, asOf) >= 0) recentCancels[c.cto_id] = (recentCancels[c.cto_id] || 0) + 1; });
    const ctx = { ctos: ctoMap, recentCancels, asOf };
    return clients.map(c => assess(c, ctx)).filter(Boolean).sort((a, b) => b.score - a.score || b.mrr - a.mrr);
  }

  function summary(rows) {
    const at = rows.filter(r => r.level !== 'baixo');
    const bySignal = {};
    at.forEach(r => r.signals.forEach(s => { bySignal[s.id] = (bySignal[s.id] || 0) + 1; }));
    return { base: rows.length, alto: rows.filter(r => r.level === 'alto').length, medio: rows.filter(r => r.level === 'medio').length,
      mrr_at_risk: Number(at.reduce((t, r) => t + r.mrr, 0).toFixed(2)), by_signal: bySignal };
  }

  const api = { SIGNALS, assess, rank, summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChurnEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
