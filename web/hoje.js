/* Tela "Hoje": quem abordar, perto da rede. Telefones são fictícios na demonstração. */
'use strict';
const HOJE_KEY='isp-hoje-v1';
const HOJE_SEG={comercial:'Comercial',industrial:'Industrial'};
let hojeData=null,hojeState={},hojeLimit=20,hojeMap=null,hojeLayer=null,hojeStorageOk=true;
const hojeCity=id=>({serra:'Serra','vila-velha':'Vila Velha',vitoria:'Vitória'})[id]||id;
function initHoje(){
  initImport(()=>{hojeLimit=20;renderHoje(true);});
  ['hoje-city','hoje-segment','hoje-status'].forEach(id=>$(id).onchange=()=>{hojeLimit=20;renderHoje(true);});
  $('hoje-more').onclick=()=>{hojeLimit+=20;renderHoje();};
  $('hoje-list').onclick=e=>{
    const card=e.target.closest('[data-hoje]');if(!card)return;const id=card.dataset.hoje,l=importLeads(hojeData.leads).find(x=>x.id===id);
    if(e.target.closest('[data-act="call"]')){
      const tel=importPhone(l.id);
      if(tel)location.href='tel:'+tel.replace(/[^\d+]/g,'');
      else toast(importHasContacts()?'Sem telefone para esta empresa no arquivo de contatos.':'Demonstração: o telefone (27) 0000-0000 é fictício. Carregue os contatos do provedor.');
    }
    if(e.target.closest('[data-act="map"]')&&hojeMap){hojeMap.setView([l.lat,l.lng],17);$('hoje-map').scrollIntoView({behavior:'smooth',block:'center'});}
    if(e.target.closest('[data-act="save"]')){
      try{hojeState=HojeEngine.record(hojeState,id,{result:card.querySelector('select').value,next:card.querySelector('input').value},new Date().toISOString());}
      catch(err){toast(err.message);return;}
      try{localStorage.setItem(HOJE_KEY,JSON.stringify(hojeState));}catch(err){hojeStorageOk=false;}
      toast(hojeStorageOk?`Registrado: ${l.nome}`:'Registrado só até recarregar: este navegador não permite salvar.');
      renderHoje();
    }
  };
}
async function openHoje(){
  try{
    if(!hojeData){
      $('hoje-status-line').textContent='Carregando…';
      const r=await fetch('/api/hoje');if(!r.ok)throw new Error('A lista não respondeu. Recarregue a página.');
      const d=await r.json();if(d.meta.contacts_removed!==true)throw new Error('A lista deve vir sem contatos.');
      try{hojeState=HojeEngine.load(localStorage.getItem(HOJE_KEY));}catch(e){hojeStorageOk=false;}
      hojeData=d;
    }
    await importReady();
    if(!hojeMap){
      hojeMap=L.map('hoje-map',{preferCanvas:true}).setView([-20.27,-40.29],11);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(hojeMap);
      hojeLayer=L.layerGroup().addTo(hojeMap);
    }
    hojeMap.invalidateSize();renderHoje(true);
  }catch(e){$('hoje-status-line').textContent=e.message;}
}
function renderHoje(fit=false){
  if(!hojeData)return;
  const rows=HojeEngine.filter(importLeads(hojeData.leads),{city:$('hoje-city').value,segment:$('hoje-segment').value,status:$('hoje-status').value},hojeState);
  const shown=rows.slice(0,hojeLimit);
  $('hoje-status-line').textContent=`${n(rows.length)} empresas perto da rede (${importNetworkLabel()}) · ordem pela nota`;
  $('hoje-list').innerHTML=shown.map((l,i)=>{
    const s=hojeState[l.id],route='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(`${l.lat},${l.lng}`);
    return `<article class="hoje-card panel" data-hoje="${escapeHTML(l.id)}">
    <header><b class="hoje-rank">${i+1}</b><div><h3>${escapeHTML(l.nome)}</h3><small>${HOJE_SEG[l.segmento]} · ${escapeHTML(l.bairro||'sem bairro')}, ${hojeCity(l.city_id)} · ${n(l.dist_m)} m da rede · ${l.portas_livres==null?'portas não informadas':l.portas_livres>0?n(l.portas_livres)+(l.portas_livres===1?' porta livre':' portas livres'):'sem porta livre'}</small></div><span class="hoje-score">${l.nota} pts</span></header>
    <p>${escapeHTML(l.cnae_descricao||'')}${importPhone(l.id)?' · '+escapeHTML(importPhone(l.id)):''}</p>
    <ul>${l.motivos.map(m=>`<li class="${m.pts<0?'neg':''}">${m.pts>0?'+':''}${m.pts} ${escapeHTML(m.texto)}</li>`).join('')}</ul>
    <div class="hoje-actions"><button class="button" data-act="call">Ligar</button><a class="button" href="${route}" target="_blank" rel="noopener">Rota</a><button class="button" data-act="map">Ver no mapa</button></div>
    <div class="hoje-result"><select aria-label="Resultado"><option value="">Resultado…</option>${Object.entries(HojeEngine.RESULTS).map(([k,v])=>`<option value="${k}" ${s&&s.result===k?'selected':''}>${v}</option>`).join('')}</select><label>Próximo contato <input type="date" value="${escapeHTML(s&&s.next||'')}"></label><button class="button" data-act="save">Salvar</button></div>
    </article>`;}).join('')||'<p class="empty">Nenhuma empresa para estes filtros.</p>';
  $('hoje-more').hidden=rows.length<=hojeLimit;
  hojeLayer.clearLayers();
  shown.forEach((l,i)=>L.circleMarker([l.lat,l.lng],{radius:7,color:'#12402f',weight:1,fillColor:l.segmento==='industrial'?'#d9822b':'#2c9b70',fillOpacity:.9}).bindTooltip(`${i+1}. ${escapeHTML(l.nome)}`).addTo(hojeLayer));
  if(fit&&shown.length)hojeMap.fitBounds(shown.map(l=>[l.lat,l.lng]),{padding:[30,30],maxZoom:15});
}

window.demoCtos=()=>db.ctos.filter(c=>OPERATOR.cities.includes(c.city_id));
