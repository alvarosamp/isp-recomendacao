/* Painel "Usar os dados do provedor". Guarda em IndexedDB, só neste navegador. */
'use strict';
(function () {
  let saved = {}, cache = null, changed = () => {}, ready = null;
  const db = () => new Promise((ok, fail) => { const r = indexedDB.open('isp-import', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
  async function store(value) {
    const d = await db();
    return new Promise((ok, fail) => { const tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(value, 'data'); tx.oncomplete = ok; tx.onerror = () => fail(tx.error); });
  }
  async function restore() {
    try {
      const d = await db();
      saved = await new Promise((ok, fail) => { const r = d.transaction('kv').objectStore('kv').get('data'); r.onsuccess = () => ok(r.result || {}); r.onerror = () => fail(r.error); });
    } catch (e) { saved = {}; }
    status();
  }
  function status(extra) {
    const parts = [];
    if (saved.ctos) parts.push(`rede: ${n(saved.ctos.length)} pontos`);
    if (saved.contatos) parts.push(`contatos: ${n(Object.keys(saved.contatos).length)}`);
    if (saved.base) parts.push(`base: ${n(saved.base.length)} empresas`);
    let text = parts.length ? `Carregado — ${parts.join(' · ')}.` : 'Usando a demonstração (rede fictícia).';
    if (saved.ctos && !saved.base) text += ' Atenção: sem a base completa, só aparecem empresas que já estavam perto da rede fictícia.';
    if (saved.ctos) text += ' A tela Bairros continua com a rede de demonstração.';
    $('import-state').textContent = extra ? `${extra} ${text}` : text;
  }
  async function apply(patch, note) {
    saved = { ...saved, ...patch }; cache = null;
    try { await store(saved); } catch (e) { note = 'Vale só até recarregar: este navegador não permite guardar.'; }
    status(note); changed();
  }
  const read = (id, handle) => {
    $(id).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      try {
        if (file.size > 60e6) throw new Error('Arquivo maior que 60 MB.');
        await handle(await file.text(), file.name);
      } catch (err) { status(`Não carregado: ${err.message}`); }
      e.target.value = '';
    };
  };
  window.initImport = onChange => {
    changed = onChange;
    read('import-rede', async (text, name) => { const r = ImportEngine.parseRede(text, name); await apply({ ctos: r.ctos }, r.ignoradas ? `${n(r.ignoradas)} linhas sem coordenada válida foram ignoradas.` : ''); });
    read('import-contatos', async text => apply({ contatos: ImportEngine.parseContatos(text) }));
    read('import-base', async text => apply({ base: ImportEngine.parseBase(text) }));
    $('import-clear').onclick = () => apply({ ctos: null, contatos: null, base: null }, 'Dados do provedor apagados deste navegador.');
  };
  window.importReady = () => ready || (ready = restore());
  // Sem rede própria, a base completa é cruzada com a rede de demonstração.
  window.importLeads = demo => {
    if (!saved.ctos && !saved.base) return demo;
    if (!cache) {
      const ctos = saved.ctos || db_demo();
      cache = ImportEngine.applyNetwork(saved.base || demo, ctos);
    }
    return cache;
  };
  const db_demo = () => window.demoCtos().map(c => ({ id: c.id, lat: c.lat, lng: c.lng, livres: null }));
  window.importPhone = id => (saved.contatos && saved.contatos[id]) || '';
  window.importHasContacts = () => !!saved.contatos;
  window.importNetworkLabel = () => (saved.ctos ? 'rede do provedor' : 'rede fictícia');
})();
