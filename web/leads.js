/* Leads reais de Vila Velha e Vitória (Google Maps × CNPJ Receita Federal).
   O arquivo publicado não contém telefone, e-mail, site, endereço completo nem nomes de pessoas. */
'use strict';
let leadsData=null,leadsPromise=null,leadsCity='vitoria',leadsLimit=25;
const PORTE_LABEL={ME:'Microempresa',EPP:'Pequeno porte',DEMAIS:'Médio/grande','NAO INFORMADO':'Não informado'};
const METHOD_LABEL={telefone:'Telefone',endereco:'Endereço','cep+nome':'CEP + nome',nome_divergente:'Telefone, nome divergente',sem_match:'Sem CNPJ'};
async function loadLeads(){
  if(!leadsPromise)leadsPromise=fetch('/api/leads').then(async r=>{
    if(!r.ok)throw new Error('A base de leads não respondeu. Tente novamente.');
    leadsData=await r.json();
    if(leadsData.meta.contacts_removed!==true)throw new Error('A base de leads deve vir sem dados de contato.');
  }).catch(e=>{leadsPromise=null;throw e;});
  await leadsPromise;
}
function initLeads(){
  $('leads-more').onclick=()=>{leadsLimit+=25;renderLeads();};
  $('leads-sector').onchange=()=>{leadsLimit=25;renderLeads();};
  $('leads-only-cnpj').onchange=()=>{leadsLimit=25;renderLeads();};
  $('leads-body').onclick=e=>{const b=e.target.closest('[data-lead]');if(b)openLeadReport(leadsData.leads[+b.dataset.lead]);};
  $('leads-report').onclick=e=>{const b=e.target.closest('[data-report-act]');if(!b)return;const a=b.dataset.reportAct;if(a==='close')closeLeadReport();if(a==='crm')leadToCrm();if(a==='download')leadDownload();};
  $('leads-city-list').onclick=e=>{const b=e.target.closest('[data-leads-city]');if(b){leadsCity=b.dataset.leadsCity;leadsLimit=25;$('leads-sector').value='';closeLeadReport();renderLeads();}};
}
async function openLeads(){
  $('leads-status').textContent='Carregando leads…';$('leads-error').hidden=true;
  try{await Promise.all([loadLeads(),loadMarket().catch(()=>null)]);$('leads-content').hidden=false;renderLeads();
    $('leads-status').textContent=`Fonte: ${leadsData.meta.source} · gerado em ${formatDate(leadsData.meta.generated_at)}.`;
  }catch(e){$('leads-error').hidden=false;$('leads-error').textContent=e.message;$('leads-status').textContent='Leads não carregados.';}
}
function renderLeads(){
  const cities=[['vitoria','Vitória'],['vila-velha','Vila Velha']];
  $('leads-city-list').innerHTML=cities.map(([id,name])=>`<button data-leads-city="${id}" class="${id===leadsCity?'active':''}">${name}</button>`).join('');
  const all=leadsData.leads.filter(l=>l.city_id===leadsCity),matched=all.filter(l=>l.cnpj||l.cnae);
  const sel=$('leads-sector'),cur=sel.value,sectors=[...new Set(all.map(l=>l.setor))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  sel.innerHTML='<option value="">Todos os setores</option>'+sectors.map(s=>`<option ${s===cur?'selected':''}>${escapeHTML(s)}</option>`).join('');
  let rows=all;if(sel.value)rows=rows.filter(l=>l.setor===sel.value);if($('leads-only-cnpj').checked)rows=rows.filter(l=>l.cnae);
  const big=matched.filter(l=>l.porte==='DEMAIS'||l.porte==='EPP').length;
  const market=(typeof marketData!=='undefined'&&marketData)?marketData.cities.find(c=>c.id===leadsCity):null;
  $('leads-kpis').innerHTML=kpi('Leads coletados',n(all.length),'Google Maps · coleta local','pin')+kpi('Com CNPJ ativo',`${n(Math.round(matched.length/all.length*100))}%`,`<em>${n(matched.length)}</em> casados na Receita`,'users')+kpi('EPP ou maior',n(big),'Porte declarado à Receita','network')+kpi('Concorrência (Anatel)',market?`${n(market.distinct_providers)} prestadoras`:'Ver Mercado real',market?`Líder: ${escapeHTML(market.ranking[0].company)} ${n(Math.round(market.ranking[0].share*100))}%`:'Abra Mercado real para carregar','cable');
  $('leads-caption').textContent=`${n(rows.length)} estabelecimentos · ordem por pontuação de prioridade`;
  $('leads-body').innerHTML=rows.slice(0,leadsLimit).map((l,i)=>`<tr><td>${i+1}<small>${l.prioridade} pts</small></td><td><strong>${l.nome?escapeHTML(l.nome):'<em>Nome omitido (pessoa física)</em>'}</strong><small>${escapeHTML(l.setor)}${l.publico?' · órgão público (licitação)':''}${l.filial?' · filial: decisão na matriz':''}${l.avaliacoes?' · '+n(l.avaliacoes)+' avaliações':''}</small></td><td>${escapeHTML(l.bairro||'—')}</td><td>${l.porte?PORTE_LABEL[l.porte]||l.porte:'—'}<small>${l.idade_anos!=null?n(l.idade_anos)+' anos':''}</small></td><td>${l.cnae?escapeHTML(l.cnae_descricao||l.cnae):'—'}<small>${l.cnpj?l.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5'):''}</small></td><td><span class="leads-method ${l.match_method.replace('+','-')}">${METHOD_LABEL[l.match_method]}</span>${l.match_score!=null?`<small>nota ${l.match_score}</small>`:''}</td><td><button class="button" data-lead="${leadsData.leads.indexOf(l)}">Ver relatório</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty">Nenhum lead para os filtros escolhidos.</td></tr>';
  $('leads-more').hidden=rows.length<=leadsLimit;
  $('leads-provenance').innerHTML=`<p><strong>Pontuação:</strong> ${escapeHTML(leadsData.meta.score)}</p><ul>${leadsData.meta.limitations.map(x=>`<li>${escapeHTML(x)}</li>`).join('')}</ul>`;
}

// ---- Relatório por lead ----
let leadActive=null;
const LEAD_OFFER={condo:'Plano para condomínio: infraestrutura compartilhada em áreas comuns e portaria, contrato com o síndico e opção de pacote para as unidades.',business:'Plano empresarial: IP fixo, SLA de atendimento e link redundante quando o setor depende de conexão contínua.'};
function leadCrmDeal(l){return l&&l.cnpj&&l.cnae&&!l.publico&&typeof crmDeals!=='undefined'&&crmDeals?crmDeals.find(d=>d.source&&d.source.id===l.cnpj):null;}
function leadCrmEligible(l){return !!(l.cnpj&&l.cnae&&!l.publico);}
function leadReportText(l){
  const cityLabel={vitoria:'Vitória','vila-velha':'Vila Velha'}[l.city_id]||l.city_id,type=crmTypeOf(l.setor);
  const lines=[`Relatório do lead: ${l.nome||'Estabelecimento (nome omitido)'}`,`${l.setor} · ${l.bairro||'bairro não informado'} · ${cityLabel}`,'',
    `Prioridade: ${l.prioridade} pontos`,...l.motivos.map(m=>`  ${m.pts>0?'+':''}${m.pts}  ${m.texto}`),'',
    l.cnpj?`CNPJ: ${l.cnpj} · ${l.cnae_descricao||l.cnae} · ${PORTE_LABEL[l.porte]||l.porte||'porte não informado'}`:'CNPJ não confirmado na Receita',
    `Oferta sugerida: ${LEAD_OFFER[type]}`,`Receita mensal de referência: ${Number(CRM_MRR[type]).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} (hipótese, não tabela de preço)`,'',
    'Fonte: Google Maps × Receita Federal. Sem telefone, e-mail ou nomes de pessoas.'];
  return lines.join('\n');
}
function openLeadReport(l){
  leadActive=l;const box=$('leads-report'),type=crmTypeOf(l.setor),money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const market=(typeof marketData!=='undefined'&&marketData)?marketData.cities.find(c=>c.id===l.city_id):null;
  const comp=market?`<p>${n(market.distinct_providers)} prestadoras declaram acessos neste município. Líderes: ${market.ranking.slice(0,3).map(r=>`${escapeHTML(r.company)} ${n(Math.round(r.share*100))}%`).join(' · ')}.</p>`:'<p class="empty">Abra Mercado real para ver a concorrência desta cidade.</p>';
  const eligible=leadCrmEligible(l),deal=leadCrmDeal(l);
  box.innerHTML=`<div class="panel-heading"><div><h2>${l.nome?escapeHTML(l.nome):'Estabelecimento (nome omitido)'}</h2><p>${escapeHTML(l.setor)} · ${escapeHTML(l.bairro||'bairro não informado')} · prioridade ${l.prioridade} pts</p></div><button class="button" data-report-act="close">Fechar</button></div>
  <div class="leads-report-grid"><section><h3>Por que esta nota</h3><ul class="leads-reasons">${l.motivos.map(m=>`<li><b class="${m.pts<0?'neg':'pos'}">${m.pts>0?'+':''}${m.pts}</b> ${escapeHTML(m.texto)}</li>`).join('')}<li class="total"><b>${l.prioridade}</b> total</li></ul></section>
  <section><h3>Quem é</h3><p>${l.cnpj?`CNPJ ${escapeHTML(l.cnpj)} · ${escapeHTML(l.cnae_descricao||l.cnae)} · ${escapeHTML(PORTE_LABEL[l.porte]||l.porte||'—')}${l.idade_anos!=null?' · '+n(l.idade_anos)+' anos':''}`:'CNPJ não confirmado na Receita: valide antes de abordar.'}</p>${l.publico?'<p>Órgão público: a compra é por licitação, fora da prospecção direta.</p>':''}${l.filial?'<p>Filial de rede: a decisão costuma ser tomada na matriz.</p>':''}</section>
  <section><h3>Concorrência na cidade</h3>${comp}</section>
  <section><h3>Como abordar</h3><p>${escapeHTML(LEAD_OFFER[type])}</p><p><small>Receita mensal de referência: ${money(CRM_MRR[type])} (hipótese editável, não tabela de preço).</small></p></section></div>
  <div class="crm-drawer-actions">${eligible?`<button class="button" data-report-act="crm">${deal&&deal.history.length>1?'Abrir negócio no CRM':'Levar ao CRM'}</button>`:'<span class="empty">Fora do CRM: sem CNPJ confirmado ou órgão público.</span>'}<button class="button" data-report-act="download">Baixar relatório (.txt)</button></div>`;
  box.hidden=false;box.scrollIntoView({behavior:'smooth',block:'start'});
}
function closeLeadReport(){leadActive=null;const b=$('leads-report');if(b){b.hidden=true;b.innerHTML='';}}
async function leadToCrm(){
  if(!leadActive)return;
  try{if(!crmReady)crmReady=crmLoad();await crmReady;}catch(e){crmReady=null;toast('CRM não carregado: '+e.message);return;}
  const d=leadCrmDeal(leadActive);if(!d){toast('Este lead não está no funil do CRM.');return;}
  crmSelected=d.id;setView('crm');
}
function leadDownload(){
  if(!leadActive)return;
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([leadReportText(leadActive)],{type:'text/plain;charset=utf-8'}));
  a.href=url;a.download=`lead-${(leadActive.cnpj||'sem-cnpj')}.txt`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
