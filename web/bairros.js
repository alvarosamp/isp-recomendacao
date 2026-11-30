/* Tela "Bairros": onde anunciar. Funções puras exportadas para teste. */
'use strict';
(function (root) {
  const SORTS = { domicilios: r => r.domicilios_alcance, empresas: r => r.comercial_alcance + r.industrial_alcance };
  function rank(rows, city, sort) {
    return rows.filter(r => city === 'all' || r.city_id === city).sort((a, b) => SORTS[sort](b) - SORTS[sort](a) || a.bairro.localeCompare(b.bairro));
  }
  function csv(rows, cityName) {
    const head = ['cidade', 'bairro', 'domicilios_ao_alcance', 'domicilios_no_bairro', 'empresas_comerciais', 'industrias', 'latitude', 'longitude', 'raio_km'];
    const quote = v => '"' + String(v).replace(/"/g, '""').replace(/^([=+@])/, "'$1") + '"';
    return '﻿' + [head, ...rows.map(r => [cityName(r.city_id), r.bairro, r.domicilios_alcance, r.domicilios, r.comercial_alcance, r.industrial_alcance, r.lat, r.lng, r.raio_km])]
      .map(l => l.map(quote).join(';')).join('\r\n');
  }
  if (typeof module !== 'undefined') { module.exports = { rank, csv }; return; }

  let data = null, map = null, layer = null;
  const view = () => rank(data.bairros, $('bairros-city').value, $('bairros-sort').value);
  function render(fit) {
    const rows = view();
    $('bairros-status').textContent = `${n(rows.length)} bairros com domicílios até ${data.meta.reach_m} m da rede (rede fictícia)`;
    $('bairros-body').innerHTML = rows.map((r, i) => `<tr><td>${i + 1}</td><td><button data-bairro="${i}"><strong>${escapeHTML(r.bairro)}</strong></button><small>${hojeCity(r.city_id)}</small></td><td>${n(r.domicilios_alcance)}<small>${r.cobertura_pct}% do bairro</small></td><td>${n(r.comercial_alcance)}</td><td>${n(r.industrial_alcance)}</td><td>${String(r.raio_km).replace('.', ',')} km</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Nenhum bairro para este filtro.</td></tr>';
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
      map.invalidateSize(); render(true);
    } catch (e) { $('bairros-status').textContent = e.message; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
