/* Tela "Bairros": onde anunciar. Funções puras exportadas para teste. */
'use strict';
(function (root) {
  const SORTS = { domicilios: r => r.domicilios_alcance, empresas: r => r.comercial_alcance + r.industrial_alcance };
  function rank(rows, city, sort) {
    return rows.filter(r => city === 'all' || r.city_id === city).sort((a, b) => SORTS[sort](b) - SORTS[sort](a) || a.bairro.localeCompare(b.bairro));
  }
  function csv(rows, cityName) {
    const head = ['cidade', 'bairro', 'domicilios_considerados', 'domicilios_no_bairro', 'empresas_comerciais', 'industrias', 'latitude', 'longitude', 'raio_km'];
    const quote = v => '"' + String(v).replace(/"/g, '""').replace(/^([=+@])/, "'$1") + '"';
    return '﻿' + [head, ...rows.map(r => [cityName(r.city_id), r.bairro, r.domicilios_alcance, r.domicilios, r.comercial_alcance, r.industrial_alcance, r.lat, r.lng, r.raio_km])]
      .map(l => l.map(quote).join(';')).join('\r\n');
  }
  // Cruza as quadras com a rede: devolve os bairros com domicílios suficientes ao alcance.
  function compute(data, ctos) {
    const reach = data.meta.reach_m, CELL = 0.004, grid = new Map(), k = (i, j) => `${i}:${j}`;
    const meters = (a, b, c, d) => Math.hypot((c - a) * 111320, (d - b) * 111320 * Math.cos(a * Math.PI / 180));
    for (const c of ctos || []) { const key = k(Math.floor(c.lat / CELL), Math.floor(c.lng / CELL)); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(c); }
    const near = (lat, lng) => {
      if (!ctos) return true; // sem rede: o bairro inteiro
      const i = Math.floor(lat / CELL), j = Math.floor(lng / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((grid.get(k(i + a, j + b)) || []).some(c => meters(lat, lng, c.lat, c.lng) <= reach)) return true;
      return false;
    };
    const acc = data.bairros.map(([city_id, bairro]) => ({ city_id, bairro, domicilios: 0, domicilios_alcance: 0, comercial_alcance: 0, industrial_alcance: 0, pts: [] }));
    for (const [bi, lat, lng, homes, com, ind] of data.cells) {
      const r = acc[bi]; r.domicilios += homes;
      if (!near(lat, lng)) continue;
      r.domicilios_alcance += homes; r.comercial_alcance += com; r.industrial_alcance += ind;
      if (homes) r.pts.push([lat, lng, homes]);
    }
    return acc.filter(r => r.domicilios_alcance >= data.meta.min_homes).map(({ pts, ...r }) => {
      const total = r.domicilios_alcance, lat = pts.reduce((t, p) => t + p[0] * p[2], 0) / total, lng = pts.reduce((t, p) => t + p[1] * p[2], 0) / total;
      const dist = pts.map(p => [meters(lat, lng, p[0], p[1]), p[2]]).sort((a, b) => a[0] - b[0]);
      let seen = 0; const far = dist.find(d => (seen += d[1]) >= total * 0.9)[0];
      return { ...r, lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)), raio_km: Math.max(0.2, Math.round(far / 100) / 10), cobertura_pct: Math.round(100 * total / r.domicilios) };
    });
  }
  if (typeof module !== 'undefined') { module.exports = { rank, csv, compute }; return; }

  let data = null, map = null, layer = null, rows = [];
  const view = () => rank(rows, $('bairros-city').value, $('bairros-sort').value);
  function render(fit) {
    const rows = view();
    const net = importNetworkLabel();
    $('bairros-status').textContent = net ? `${n(rows.length)} bairros com domicílios até ${data.meta.reach_m} m da ${net}` : `${n(rows.length)} bairros · domicílios e empresas do bairro inteiro`;
    $('bairros-note').textContent = `${net ? `Domicílios até ${data.meta.reach_m} m da ${net}.` : 'Sem rede carregada: os números são do bairro inteiro.'} Domicílios do Censo 2022; não são clientes nem demanda confirmada. O raio cobre cerca de 90% dos domicílios.`;
    $('bairros-body').innerHTML = rows.map((r, i) => `<tr><td>${i + 1}</td><td><button data-bairro="${i}"><strong>${escapeHTML(r.bairro)}</strong></button><small>${hojeCity(r.city_id)}</small></td><td>${n(r.domicilios_alcance)}${importNetworkLabel() ? `<small>${r.cobertura_pct}% do bairro</small>` : ''}</td><td>${n(r.comercial_alcance)}</td><td>${n(r.industrial_alcance)}</td><td>${String(r.raio_km).replace('.', ',')} km</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Nenhum bairro para este filtro.</td></tr>';
    layer.clearLayers();
    rows.forEach((r, i) => L.circle([r.lat, r.lng], { radius: r.raio_km * 1000, color: '#12402f', weight: 1, fillColor: '#2c9b70', fillOpacity: i < 10 ? .35 : .12 }).bindTooltip(`${i + 1}. ${escapeHTML(r.bairro)}`).addTo(layer));
    if (fit && rows.length) map.fitBounds(rows.map(r => [r.lat, r.lng]), { padding: [30, 30], maxZoom: 14 });
  }
  root.initBairros = function () {
    $('bairros-city').onchange = $('bairros-sort').onchange = () => data && render(true);
    $('bairros-body').onclick = e => { const b = e.target.closest('[data-bairro]'); if (!b) return; const r = view()[+b.dataset.bairro]; map.setView([r.lat, r.lng], 15); $('bairros-map').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    $('bairros-export').onclick = () => {
      if (!data) return;
      const url = URL.createObjectURL(new Blob([csv(view(), hojeCity)], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
      a.href = url; a.download = `bairros-anuncio-${$('bairros-city').value}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  };
  root.openBairros = async function () {
    try {
      if (!data) { const r = await fetch('/api/bairros'); if (!r.ok) throw new Error('Os bairros não carregaram. Recarregue a página.'); data = await r.json(); }
      if (!map) {
        map = L.map('bairros-map', { preferCanvas: true }).setView([-20.27, -40.29], 11);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
        layer = L.layerGroup().addTo(map);
      }
      await importReady();
      rows = compute(data, importCtos());
      map.invalidateSize(); render(true);
    } catch (e) { $('bairros-status').textContent = e.message; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
