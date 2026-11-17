/* Tela "Risco de cancelamento": fila de retenção priorizada. Base de clientes simulada. */
'use strict';
let churnRows=null,churnLimit=25;
const CHURN_LEVEL={alto:'Alto',medio:'Médio',baixo:'Baixo'};
function initChurn(){
  $('churn-level').onchange=()=>{churnLimit=25;renderChurn();};$('churn-signal').onchange=()=>{churnLimit=25;renderChurn();};
  $('churn-more').onclick=()=>{churnLimit+=25;renderChurn();};
  $('churn-signal').innerHTML='<option value="">Todos os sinais</option>'+Object.entries(ChurnEngine.SIGNALS).map(([k,v])=>`<option value="${k}">${escapeHTML(v.label)}</option>`).join('');
  $('churn-body').onclick=e=>{const b=e.target.closest('[data-client]');if(b)selectEntity('client',b.dataset.client,true);};
}
function openChurn(){churnRows=ChurnEngine.rank(db.clients,db.ctos,db.meta.as_of);renderChurn();}
function renderChurn(){
  const city=$('city').value,level=$('churn-level').value,signal=$('churn-signal').value;
  const scoped=churnRows.filter(r=>city==='all'||r.city_id===city),s=ChurnEngine.summary(scoped);
  let rows=scoped.filter(r=>r.level!=='baixo');if(level)rows=rows.filter(r=>r.level===level);if(signal)rows=rows.filter(r=>r.signals.some(x=>x.id===signal));
  const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const top=Object.entries(s.by_signal).sort((a,b)=>b[1]-a[1])[0];
  $('churn-kpis').innerHTML=kpi('Risco alto',n(s.alto),`de ${n(s.base)} contratos ativos ou suspensos`,'pin')+kpi('Risco médio',n(s.medio),'Acompanhar nesta semana','users')+kpi('Receita mensal em risco',money(s.mrr_at_risk),`${n(((s.alto+s.medio)/Math.max(s.base,1)*100).toFixed(1))}% da base`,'spark')+kpi('Sinal mais frequente',top?n(top[1]):'—',top?escapeHTML(ChurnEngine.SIGNALS[top[0]].label):'Nenhum','network');
  $('churn-caption').textContent=`${n(rows.length)} contratos para a fila de retenção · ordem por pontuação e receita`;
  $('churn-body').innerHTML=rows.slice(0,churnLimit).map(r=>`<tr><td><span class="churn-badge ${r.level}">${CHURN_LEVEL[r.level]} · ${r.score}</span></td><td><button data-client="${escapeHTML(r.id)}"><strong>${escapeHTML(r.id)} ↗</strong></button><small>${escapeHTML(cityName(r.city_id))} · ${escapeHTML(r.street)}</small></td><td>${r.signals.map(x=>`<span class="churn-signal">${escapeHTML(x.label)}</span>`).join('')}</td><td>${escapeHTML(r.action||'')}</td><td>${money(r.mrr)}<small>${r.speed_mbps} Mbps · ${n(Math.round(r.tenure_days/30))} meses</small></td></tr>`).join('')||'<tr><td colspan="5" class="empty">Nenhum contrato em risco para os filtros.</td></tr>';
  $('churn-more').hidden=rows.length<=churnLimit;
}
