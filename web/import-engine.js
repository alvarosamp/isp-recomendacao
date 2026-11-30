/* Importação dos arquivos do provedor. Funções puras; nada sai do navegador. */
'use strict';
(function (root) {
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  function parseCSV(text) {
    text = String(text).replace(/^﻿/, '');
    const first = text.split(/\r?\n/)[0], sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
      else if (c === '"') quoted = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  const num = v => { const t = String(v ?? '').trim().replace(',', '.'); return t ? Number(t) : NaN; };
  const column = (head, names) => head.findIndex(h => names.includes(norm(h)));
  const inBrazil = (lat, lng) => lat > -34 && lat < 6 && lng > -75 && lng < -34;

  function parseRede(text, filename) {
    const ctos = []; let ignoradas = 0;
    if (/\.kml$/i.test(filename) || /<kml/i.test(text)) {
      for (const [, block] of String(text).matchAll(/<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/g)) {
        const point = block.match(/<Point>[\s\S]*?<coordinates>\s*([-\d.]+)\s*,\s*([-\d.]+)/);
        if (!point) continue;
        const lng = Number(point[1]), lat = Number(point[2]), name = block.match(/<name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/name>/);
        if (inBrazil(lat, lng)) ctos.push({ id: name ? name[1].trim() : `CTO ${ctos.length + 1}`, lat, lng, livres: null }); else ignoradas++;
      }
    } else {
      const [head = [], ...rows] = parseCSV(text);
      const iLat = column(head, ['lat', 'latitude']), iLng = column(head, ['lng', 'lon', 'long', 'longitude']);
      if (iLat < 0 || iLng < 0) throw new Error('O arquivo da rede precisa das colunas de latitude e longitude (lat;lng).');
      const iId = column(head, ['id', 'nome', 'cto']), iTot = column(head, ['portas_total', 'portas', 'capacidade']), iUsed = column(head, ['portas_usadas', 'usadas', 'ocupadas']);
      for (const r of rows) {
        const lat = num(r[iLat]), lng = num(r[iLng]);
        if (!inBrazil(lat, lng)) { ignoradas++; continue; }
        const total = iTot < 0 ? NaN : num(r[iTot]), used = iUsed < 0 ? NaN : num(r[iUsed]);
        ctos.push({ id: (iId >= 0 && r[iId].trim()) || `CTO ${ctos.length + 1}`, lat, lng, livres: Number.isFinite(total) && Number.isFinite(used) ? Math.max(0, total - used) : null });
      }
    }
    if (!ctos.length) throw new Error('Nenhum ponto com latitude e longitude válidas no arquivo da rede.');
    return { ctos, ignoradas };
  }

  function parseContatos(text) {
    const [head = [], ...rows] = parseCSV(text);
    const iDoc = column(head, ['cnpj']), iTel = column(head, ['telefone', 'telefone1', 'fone', 'celular', 'whatsapp']);
    if (iDoc < 0 || iTel < 0) throw new Error('O arquivo de contatos precisa das colunas cnpj e telefone.');
    const out = {};
    for (const r of rows) {
      const doc = String(r[iDoc] || '').replace(/\D/g, ''), tel = String(r[iTel] || '').trim();
      if (doc.length >= 13 && /\d{8}/.test(tel.replace(/\D/g, ''))) out[doc.padStart(14, '0')] = tel;
    }
    if (!Object.keys(out).length) throw new Error('Nenhuma linha com cnpj e telefone válidos.');
    return out;
  }

  function parseBase(text) {
    let d; try { d = JSON.parse(text); } catch (e) { d = null; }
    const ok = d && Array.isArray(d.leads) && d.leads.length && d.leads.every(l => typeof l.id === 'string' && typeof l.nome === 'string' && Number.isFinite(l.lat) && Number.isFinite(l.lng) && Array.isArray(l.motivos));
    if (!ok) throw new Error('Este não é um arquivo de base de empresas válido.');
    return d.leads;
  }

  const meters = (a, b) => Math.hypot((b.lat - a.lat) * 111320, (b.lng - a.lng) * 111320 * Math.cos(a.lat * Math.PI / 180));
  const CELL = 0.006; // ~600 m: os vizinhos cobrem o alcance de 500 m
  function applyNetwork(leads, ctos, max = 500) {
    const grid = new Map(), key = (i, j) => `${i}:${j}`;
    for (const c of ctos) { const k = key(Math.floor(c.lat / CELL), Math.floor(c.lng / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
    const out = [];
    for (const l of leads) {
      const i = Math.floor(l.lat / CELL), j = Math.floor(l.lng / CELL); let best = null, dist = Infinity;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const c of grid.get(key(i + a, j + b)) || []) { const d = meters(l, c); if (d < dist) { best = c; dist = d; } }
      if (!best || dist > max) continue;
      const d = Math.round(dist), motivos = l.motivos.filter(m => !/^A \d+ m da rede$|sem porta livre$/.test(m.texto));
      motivos.push({ texto: `A ${d} m da rede`, pts: d <= 150 ? 3 : d <= 300 ? 2 : 1 });
      if (best.livres === 0) motivos.push({ texto: 'CTO mais próxima sem porta livre', pts: -3 });
      out.push({ ...l, dist_m: d, cto_id: best.id, portas_livres: best.livres, motivos, nota: motivos.reduce((t, m) => t + m.pts, 0) });
    }
    return out.sort((x, y) => y.nota - x.nota || x.dist_m - y.dist_m || x.id.localeCompare(y.id));
  }

  const api = { parseCSV, parseRede, parseContatos, parseBase, applyNetwork };
  if (typeof module !== 'undefined') module.exports = api; else root.ImportEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
