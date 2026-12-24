// FND Transformed counselor map. Data: assets/counselors.json (see README for how to edit it).
(function () {
  'use strict';
  var listEl = document.getElementById('p-list');
  if (!listEl) return;
  var countEl = document.getElementById('p-count');
  var fRegion = document.getElementById('f-region');
  var fIns = document.getElementById('f-ins');
  var fCbt = document.getElementById('f-cbt');
  var fNew = document.getElementById('f-new');
  var INS = { regence: 'Regence', molina: 'Molina', chpw: 'CHPW', kaiser: 'Kaiser' };
  var CITIES = [['Spokane', 47.659, -117.426], ['Wenatchee', 47.423, -120.31], ['Ellensburg', 46.996, -120.548],
    ['Yakima', 46.602, -120.506], ['Tri-Cities', 46.23, -119.2], ['Walla Walla', 46.065, -118.33],
    ['Pullman', 46.73, -117.18], ['Moses Lake', 47.13, -119.278]];
  var map = null, markers = {}, practices = [], cityLayer = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function link(href, text) {
    var a = el('a', null, text); a.href = href; a.rel = 'noopener'; return a;
  }
  function telHref(p) { return 'tel:+1' + p.replace(/\D/g, ''); }
  function webHref(w) { return 'https://' + w; }
  function directions(p) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name + ', ' + p.address);
  }

  function card(p) {
    var li = el('li');
    var box = el('article', 'practice'); box.id = 'practice-' + p.id;
    box.appendChild(el('h3', null, p.name));
    box.appendChild(el('p', 'where', (p.address || p.city) + ' \u00b7 ' + p.kind));
    var tags = el('ul', 'tags');
    function tag(text, warn) { var t = el('li'); t.appendChild(el('span', 'pill' + (warn ? ' warn' : ''), text)); tags.appendChild(t); }
    if (p.cbt === 'stated') tag('Says it offers CBT'); else tag('CBT not confirmed', true);
    if (p.newClients) tag('Taking new clients');
    p.ins.forEach(function (k) { tag(INS[k] + ' directory'); });
    box.appendChild(tags);
    var acts = el('div', 'acts');
    if (p.phone) acts.appendChild(link(telHref(p.phone), 'Call ' + p.phone));
    if (p.web) acts.appendChild(link(webHref(p.web), 'Website'));
    if (p.address) acts.appendChild(link(directions(p), 'Directions'));
    if (p.lat != null) {
      var b = el('button', null, 'Show on map'); b.type = 'button';
      b.addEventListener('click', function () { focusPin(p); });
      acts.appendChild(b);
    }
    box.appendChild(acts);
    var note = [p.cbtNote, p.note].filter(Boolean).join('. ').replace(/\.\./g, '.');
    if (note) box.appendChild(el('p', 'pnote', note));
    if (!p.confirmed) {
      var un = el('p', 'unconf', 'Not yet confirmed by this practice. Is it yours? ');
      un.appendChild(link(window.FND_PREVIEW ? '#get-listed' : '/clinicians#get-listed', 'Confirm or remove it'));
      box.appendChild(un);
    }
    li.appendChild(box);
    return li;
  }

  function popup(p) {
    var d = el('div');
    d.appendChild(el('strong', null, p.name));
    d.appendChild(el('br'));
    d.appendChild(document.createTextNode(p.address));
    var row = el('div'); row.style.marginTop = '0.4rem';
    if (p.phone) { row.appendChild(link(telHref(p.phone), p.phone)); row.appendChild(document.createTextNode('  ')); }
    if (p.web) row.appendChild(link(webHref(p.web), 'Website'));
    d.appendChild(row);
    var more = el('a', null, 'See details in the list'); more.href = '#practice-' + p.id;
    more.addEventListener('click', function (e) { e.preventDefault(); highlight(p, true); });
    var r2 = el('div'); r2.appendChild(more); d.appendChild(r2);
    return d;
  }

  function highlight(p, scroll) {
    Array.prototype.forEach.call(listEl.querySelectorAll('.practice.on'), function (n) { n.classList.remove('on'); });
    var box = document.getElementById('practice-' + p.id);
    if (!box) return;
    box.classList.add('on');
    if (scroll) box.scrollIntoView({ block: 'center' });
  }
  function focusPin(p) {
    highlight(p, false);
    if (!map || !markers[p.id]) return;
    map.setView([p.lat, p.lng], 14);
    markers[p.id].openPopup();
    document.getElementById('map-canvas').scrollIntoView({ block: 'center' });
  }

  function matches(p) {
    if (fRegion.value && p.region !== fRegion.value) return false;
    if (fIns.value && p.ins.indexOf(fIns.value) === -1) return false;
    if (fCbt.checked && p.cbt !== 'stated') return false;
    if (fNew.checked && !p.newClients) return false;
    return true;
  }

  function render() {
    var shown = practices.filter(matches);
    listEl.textContent = '';
    shown.forEach(function (p) { listEl.appendChild(card(p)); });
    var pinned = shown.filter(function (p) { return p.lat != null; });
    countEl.textContent = shown.length === practices.length
      ? practices.length + ' practices'
      : shown.length + ' of ' + practices.length + ' practices match';
    if (!shown.length) {
      var li = el('li'); var b = el('div', 'practice');
      b.appendChild(el('p', null, 'No practice on this list matches all of those filters. Try removing one, or use the step-by-step search to look wider.'));
      li.appendChild(b); listEl.appendChild(li);
    }
    if (!map) return;
    var ids = {}; pinned.forEach(function (p) { ids[p.id] = 1; });
    Object.keys(markers).forEach(function (id) {
      if (ids[id]) markers[id].addTo(map); else markers[id].remove();
    });
    if (pinned.length) {
      map.fitBounds(L.latLngBounds(pinned.map(function (p) { return [p.lat, p.lng]; })).pad(0.15), { maxZoom: 13 });
    }
  }

  function buildMap(counties) {
    if (!window.L) { document.getElementById('map-fallback').hidden = false; document.getElementById('map-canvas').hidden = true; return; }
    var css = getComputedStyle(document.documentElement);
    map = L.map('map-canvas', { scrollWheelZoom: false, zoomSnap: 0.5 }).setView([47.0, -119.3], 7);
    map.attributionControl.setPrefix(false);
    if (counties) {
      L.geoJSON(counties, { interactive: false, style: {
        color: css.getPropertyValue('--line').trim() || '#cbd8d9', weight: 1,
        fillColor: css.getPropertyValue('--surface').trim() || '#fff', fillOpacity: 0.9 } }).addTo(map);
    }
    if (!window.FND_PREVIEW) {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
    } else {
      map.attributionControl.addAttribution('County outlines: US Census Bureau');
    }
    cityLayer = L.layerGroup();
    CITIES.forEach(function (c) {
      L.tooltip({ permanent: true, direction: 'top', className: 'citylabel', offset: [0, -8] })
        .setLatLng([c[1], c[2]]).setContent(c[0]).addTo(cityLayer);
    });
    function labels() { if (map.getZoom() < 9.5) cityLayer.addTo(map); else cityLayer.remove(); }
    map.on('zoomend', labels); labels();
    practices.forEach(function (p) {
      if (p.lat == null) return;
      var icon = L.divIcon({ className: 'pin' + (p.cbt === 'stated' ? '' : ' unc'), iconSize: [16, 16] });
      var m = L.marker([p.lat, p.lng], { icon: icon, title: p.name, alt: p.name, keyboard: true });
      m.bindPopup(function () { return popup(p); });
      m.on('click', function () { highlight(p, false); });
      markers[p.id] = m;
    });
  }

  function start(data, counties) {
    practices = data.practices;
    var seen = {};
    practices.forEach(function (p) {
      if (seen[p.region]) return; seen[p.region] = 1;
      var o = el('option', null, p.region); o.value = p.region; fRegion.appendChild(o);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-meta]'), function (n) {
      var v = data.meta[n.getAttribute('data-meta')]; if (v) n.textContent = v;
    });
    try { buildMap(counties); } catch (err) { map = null; document.getElementById('map-fallback').hidden = false; }
    [fRegion, fIns, fCbt, fNew].forEach(function (f) { f.addEventListener('change', render); });
    render();
    window.FND_MAP_RESIZE = function () { if (map) { map.invalidateSize(); render(); } };
  }

  if (window.FND_DATA) {
    start(window.FND_DATA.counselors, window.FND_DATA.counties);
  } else {
    Promise.all([
      fetch('/assets/counselors.json').then(function (r) { return r.json(); }),
      fetch('/assets/wa-counties.json').then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (r) { start(r[0], r[1]); }).catch(function () {
      countEl.textContent = 'The list could not load. Please refresh the page.';
    });
  }
})();
