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
  $('leads-city-list').onclick=e=>{const b=e.target.closest('[data-leads-city]');if(b){leadsCity=b.dataset.leadsCity;leadsLimit=25;$('leads-sector').value='';renderLeads();}};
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
  $('leads-body').innerHTML=rows.slice(0,leadsLimit).map((l,i)=>`<tr><td>${i+1}<small>${l.prioridade} pts</small></td><td><strong>${l.nome?escapeHTML(l.nome):'<em>Nome omitido (pessoa física)</em>'}</strong><small>${escapeHTML(l.setor)}${l.publico?' · órgão público (licitação)':''}${l.filial?' · filial: decisão na matriz':''}${l.avaliacoes?' · '+n(l.avaliacoes)+' avaliações':''}</small></td><td>${escapeHTML(l.bairro||'—')}</td><td>${l.porte?PORTE_LABEL[l.porte]||l.porte:'—'}<small>${l.idade_anos!=null?n(l.idade_anos)+' anos':''}</small></td><td>${l.cnae?escapeHTML(l.cnae_descricao||l.cnae):'—'}<small>${l.cnpj?l.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5'):''}</small></td><td><span class="leads-method ${l.match_method.replace('+','-')}">${METHOD_LABEL[l.match_method]}</span>${l.match_score!=null?`<small>nota ${l.match_score}</small>`:''}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Nenhum lead para os filtros escolhidos.</td></tr>';
  $('leads-more').hidden=rows.length<=leadsLimit;
  $('leads-provenance').innerHTML=`<p><strong>Pontuação:</strong> ${escapeHTML(leadsData.meta.score)}</p><ul>${leadsData.meta.limitations.map(x=>`<li>${escapeHTML(x)}</li>`).join('')}</ul>`;
}
