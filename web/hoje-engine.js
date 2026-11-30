/* Fila "Hoje": funções puras. O estado é {idDoLead: {result, next, at, history}}. */
'use strict';
(function (root) {
  const RESULTS = { visitei: 'Visitei', ligou: 'Liguei', interessado: 'Interessado', sem_interesse: 'Sem interesse', fechou: 'Fechou' };
  const DONE = ['sem_interesse', 'fechou'];
  function filter(leads, f, state) {
    return leads.filter(l => {
      const r = state[l.id] && state[l.id].result;
      if (f.city !== 'all' && l.city_id !== f.city) return false;
      if (f.segment !== 'all' && l.segmento !== f.segment) return false;
      if (f.status === 'abordar') return !DONE.includes(r);
      if (f.status === 'feitos') return !!r;
      return true;
    });
  }
  function record(state, id, { result, next }, at) {
    if (!RESULTS[result]) throw new Error('Escolha um resultado válido.');
    const prev = state[id] || { history: [] };
    return { ...state, [id]: { result, next: next || null, at, history: [...prev.history, { at, result, next: next || null }] } };
  }
  function load(raw) {
    try {
      const s = JSON.parse(raw);
      const ok = s && typeof s === 'object' && !Array.isArray(s) && Object.values(s).every(v => v && RESULTS[v.result] && Array.isArray(v.history));
      return ok ? s : {};
    } catch (e) { return {}; }
  }
  const api = { RESULTS, filter, record, load };
  if (typeof module !== 'undefined') module.exports = api; else root.HojeEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
