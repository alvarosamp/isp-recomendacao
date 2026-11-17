/* CRM do provedor demonstrativo: funil comercial alimentado por (1) leads empresariais reais de VV/Vitória
   (Google Maps × Receita, sem contatos) e (2) pedidos residenciais simulados. Alterações ficam neste navegador. */
'use strict';
const CE=window.CrmEngine;
const CRM_KEY='isp-crm-v1';
const CRM_OWNERS=['Vendas B2B','Vendas Condomínios','Vendas Varejo'];
// Valores mensais de referência para o funil (hipótese editável, não tabela de preço de provedor real).
const CRM_MRR={business:299.9,condo:1800,residential:99.9};
let crmDeals=null,crmSeq=0,crmSelected=null,crmLimit=12,crmStorageOk=true,crmReady=null;
const crmToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const crmMoney=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function crmTypeOf(setor){return /condom|apart|residenc|edif/i.test(setor)?'condo':'business';}
function crmSeedFromLeads(leads){
  return leads.filter(l=>l.cnae&&!l.publico).map((l,i)=>{const type=crmTypeOf(l.setor),at='2026-11-17T09:00:00-03:00';
    return {id:`CRM-L${String(i+1).padStart(4,'0')}`,title:l.nome||'Estabelecimento (nome omitido)',type,city_id:l.city_id,street:l.bairro||'',lat:null,lng:null,
      source:{kind:'lead',id:l.cnpj},stage:'new',outcome:null,lost_reason:null,mrr:CRM_MRR[type],owner:type==='condo'?'Vendas Condomínios':'Vendas B2B',contact:null,competitor:null,next_action:null,checklist:{},
      priority:l.prioridade,porte:l.porte,setor:l.setor,cnae:l.cnae_descricao,created_at:at,updated_at:at,history:[{at,action:'Lead importado da prospecção (Google Maps × Receita)',detail:`Prioridade ${l.prioridade}`}],order_id:null};});
}
async function crmLoad(){
  await loadLeads();
  const seed=crmSeedFromLeads(leadsData.leads).concat(CE.seedDeals(db.requests,db.meta.as_of).map(d=>({...d,mrr:CRM_MRR.residential,owner:'Vendas Varejo',priority:0})));
  let state={deals:[],seq:0};
  try{const raw=localStorage.getItem(CRM_KEY);if(raw)state=CE.validateImport({format:'urbia-isp-crm',...JSON.parse(raw)});}catch(e){crmStorageOk=false;}
  crmDeals=CE.mergeState(seed,state);crmSeq=state.seq;
}
function crmSave(){
  const touched=crmDeals.filter(d=>d.id.startsWith('CRM-N')||d.history.length>1);
  try{localStorage.setItem(CRM_KEY,JSON.stringify({deals:touched,seq:crmSeq}));}catch(e){if(crmStorageOk)toast('Não foi possível salvar neste navegador. As alterações valem até recarregar.');crmStorageOk=false;}
}
function crmAct(id,action){
  const i=crmDeals.findIndex(d=>d.id===id);
  try{crmDeals[i]=CE.applyAction(crmDeals[i],action,new Date().toISOString());}catch(e){toast(e.message);return;}
  crmSave();renderCrm();
}
function crmScoped(){
  const city=$('crm-city').value,type=$('crm-type').value,q=$('crm-search').value.trim().toLocaleLowerCase('pt-BR');
  return crmDeals.filter(d=>(city==='all'||d.city_id===city)&&(type==='all'||d.type===type)&&(!q||[d.title,d.street,d.setor,d.cnae].join(' ').toLocaleLowerCase('pt-BR').includes(q)))
    .sort((a,b)=>(b.priority||0)-(a.priority||0));
}
function initCrm(){
  $('crm-city').innerHTML='<option value="all">Todas as cidades</option>'+OPERATOR.cities.map(c=>`<option value="${c}">${escapeHTML(cityName(c))}</option>`).join('');
  $('crm-type').innerHTML='<option value="all">Todos os tipos</option>'+Object.entries(CE.TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  ['crm-city','crm-type'].forEach(id=>$(id).onchange=()=>{crmLimit=12;renderCrm();});$('crm-search').oninput=()=>{crmLimit=12;renderCrm();};
  $('crm-board').onclick=e=>{const c=e.target.closest('[data-deal]');if(c){crmSelected=c.dataset.deal;renderCrm();$('crm-drawer').scrollIntoView({behavior:'smooth',block:'start'});}
    if(e.target.closest('[data-crm-more]')){crmLimit+=12;renderCrm();}};
  $('crm-drawer').onclick=e=>{const b=e.target.closest('[data-crm-act]');if(!b)return;const a=b.dataset.crmAct;
    if(a==='close'){crmSelected=null;renderCrm();return;}
    if(a==='move')crmAct(crmSelected,{type:'move',stage:$('crm-move').value});
    if(a==='win')crmAct(crmSelected,{type:'win'});
    if(a==='lose')crmAct(crmSelected,{type:'lose',reason:$('crm-reason').value,competitor:$('crm-competitor').value.trim()||undefined});
    if(a==='discard')crmAct(crmSelected,{type:'discard'});
    if(a==='reopen')crmAct(crmSelected,{type:'reopen'});
    if(a==='note'){crmAct(crmSelected,{type:'note',text:$('crm-note').value});}
    if(a==='next')crmAct(crmSelected,{type:'update',fields:{next_action:{date:$('crm-next-date').value,text:$('crm-next-text').value.trim()}}});};
  $('crm-drawer').onchange=e=>{if(e.target.dataset.check)crmAct(crmSelected,{type:'check',item:e.target.dataset.check,done:e.target.checked});};
}
async function openCrm(){
  $('crm-status').textContent='Carregando funil…';
  try{if(!crmReady)crmReady=crmLoad();await crmReady;$('crm-content').hidden=false;renderCrm();
    $('crm-status').textContent=`${n(crmDeals.length)} negócios · leads empresariais reais (sem contatos) + pedidos residenciais simulados · alterações salvas só neste navegador.`;
  }catch(e){crmReady=null;$('crm-status').textContent=`CRM não carregado: ${e.message}`;}
}
function renderCrm(){
  const today=crmToday(),rows=crmScoped(),dash=CE.dashboard(rows,today);
  $('crm-kpis').innerHTML=kpi('Negócios abertos',n(dash.open),`${crmMoney(dash.pipeline_mrr)}/mês no funil`,'users')+kpi('Previsão ponderada',crmMoney(dash.forecast_mrr),'MRR × probabilidade da etapa','spark')+kpi('Ganhos',n(dash.won),`${crmMoney(dash.won_mrr)}/mês · taxa ${dash.win_rate??'—'}%`,'network')+kpi('Follow-ups atrasados',n(dash.follow_up.overdue),`${n(dash.follow_up.today)} hoje · ${n(dash.follow_up.missing)} sem data`,'pin');
  $('crm-board').innerHTML=CE.STAGES.map(s=>{const list=rows.filter(d=>d.stage===s.id),mrr=list.reduce((t,d)=>t+d.mrr,0);
    return `<section class="crm-column" data-stage="${s.id}" aria-label="${s.name}"><header><strong>${s.name}</strong><span>${n(list.length)}</span></header><p class="crm-column-sum">${crmMoney(mrr)}/mês${s.probability!==null?` · ${Math.round(s.probability*100)}%`:''}</p>${list.slice(0,crmLimit).map(d=>`<article class="crm-card ${d.outcome||''}" data-deal="${escapeHTML(d.id)}" tabindex="0"><div class="crm-card-head"><span>${escapeHTML(CE.TYPES[d.type])}</span><b>${crmMoney(d.mrr)}</b></div><strong>${escapeHTML(d.title)}</strong><small>${escapeHTML(cityName(d.city_id))}${d.street?' · '+escapeHTML(d.street):''}</small>${d.priority?`<small>Prioridade ${d.priority} · ${escapeHTML(d.setor||'')}</small>`:''}${d.outcome?`<small class="crm-outcome">${CE.OUTCOMES[d.outcome]}</small>`:''}</article>`).join('')||'<p class="empty">Vazio</p>'}${list.length>crmLimit?`<button class="button" data-crm-more>Mais ${n(list.length-crmLimit)}</button>`:''}</section>`;}).join('');
  const d=crmDeals.find(x=>x.id===crmSelected);$('crm-drawer').hidden=!d;if(!d)return;
  const ck=CE.checklistStatus(d);
  $('crm-drawer').innerHTML=`<div class="panel-heading"><div><h2>${escapeHTML(d.title)}</h2><p>${escapeHTML(CE.TYPES[d.type])} · ${escapeHTML(cityName(d.city_id))}${d.cnae?' · '+escapeHTML(d.cnae):''}${d.porte?' · porte '+escapeHTML(d.porte):''}</p></div><button class="button" data-crm-act="close">Fechar</button></div>
  <div class="crm-fields"><p class="crm-drawer-status">Etapa: <strong>${escapeHTML(CE.STAGES.find(s=>s.id===d.stage).name)}</strong>${d.outcome?` · ${CE.OUTCOMES[d.outcome]}`:''} · ${crmMoney(d.mrr)}/mês (referência)</p>
  ${d.outcome?'<div class="crm-drawer-actions"><button class="button" data-crm-act="reopen">Reabrir</button></div>':`<div class="crm-inline"><label>Mover para<select id="crm-move">${CE.STAGES.filter(s=>s.id!=='result').map(s=>`<option value="${s.id}" ${s.id===d.stage?'selected':''}>${s.name}</option>`).join('')}</select></label><button class="button" data-crm-act="move">Mover</button></div>
  <div class="crm-checklist"><strong>Checklist (${ck.done}/${ck.total})</strong>${CE.CHECKLISTS[d.type].map(([id,label,req])=>`<label><input type="checkbox" data-check="${id}" ${d.checklist[id]?'checked':''}> ${escapeHTML(label)}${req?' *':''}</label>`).join('')}</div>
  <div class="crm-inline"><label>Próximo contato<input type="date" id="crm-next-date" value="${d.next_action?.date||''}"></label><label>O quê<input id="crm-next-text" value="${escapeHTML(d.next_action?.text||'')}" placeholder="Ex.: visita técnica"></label><button class="button" data-crm-act="next">Agendar</button></div>
  <div class="crm-inline"><label>Motivo da perda<select id="crm-reason">${Object.entries(CE.LOST_REASONS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label>Concorrente<input id="crm-competitor" placeholder="Ex.: CLARO"></label></div>
  <div class="crm-drawer-actions"><button class="button" data-crm-act="win">Marcar ganho</button><button class="button" data-crm-act="lose">Marcar perdido</button><button class="button" data-crm-act="discard">Descartar</button></div>`}
  <div class="crm-inline"><label>Nota<input id="crm-note" maxlength="500" placeholder="Sem dados pessoais"></label><button class="button" data-crm-act="note">Registrar</button></div>
  <ol class="crm-history">${d.history.slice().reverse().map(h=>`<li><small>${escapeHTML(h.at.slice(0,10))}</small> ${escapeHTML(h.action)}${h.detail?` — ${escapeHTML(h.detail)}`:''}</li>`).join('')}</ol></div>`;
}
