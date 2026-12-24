// FND Transformed tools. Everything typed here stays in this browser (localStorage). Nothing is sent anywhere.
(function () {
  'use strict';
  var mem = {};
  function load(k, fallback) {
    var raw = null;
    try { raw = localStorage.getItem(k); } catch (e) {}
    if (raw === null && k in mem) raw = mem[k];
    try { var v = JSON.parse(raw); return v === null || typeof v !== 'object' ? fallback : v; } catch (e) { return fallback; }
  }
  function save(k, v) { var s = JSON.stringify(v); mem[k] = s; try { localStorage.setItem(k, s); } catch (e) {} }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  // ---- Fill-in tools: fields marked data-keep feed the matching data-out blanks ----
  each(document.querySelectorAll('form[data-tool]'), function (form) {
    var name = form.getAttribute('data-tool'), key = 'fnd-' + name;
    var state = load(key, {});
    if (Array.isArray(state)) state = {};
    var outs = document.querySelectorAll('[data-tool-out="' + name + '"]');
    function paint() {
      each(outs, function (out) {
        each(out.querySelectorAll('[data-out]'), function (el) {
          var v = (state[el.getAttribute('data-out')] || '').trim();
          el.textContent = v || (el.getAttribute('data-blank') === null && el.closest('[data-show-if]') ? '' : '______');
        });
        each(out.querySelectorAll('[data-show-if]'), function (el) {
          el.hidden = !(state[el.getAttribute('data-show-if')] || '').trim();
        });
        each(out.querySelectorAll('[data-aud]'), function (el) {
          el.hidden = el.getAttribute('data-aud') !== (state.aud || 'family');
        });
      });
    }
    each(form.querySelectorAll('[data-keep]'), function (f) {
      var k = f.getAttribute('data-keep');
      if (f.type === 'radio') { if (state[k]) f.checked = state[k] === f.value; }
      else if (state[k]) f.value = state[k];
    });
    function onInput(e) {
      var f = e.target;
      if (!f.getAttribute || !f.getAttribute('data-keep')) return;
      if (f.type === 'radio' && !f.checked) return;
      state[f.getAttribute('data-keep')] = f.value;
      save(key, state);
      paint();
    }
    form.addEventListener('input', onInput);
    form.addEventListener('change', onInput);
    each(document.querySelectorAll('[data-clear="' + name + '"]'), function (btn) {
      btn.addEventListener('click', function () {
        state = {};
        save(key, state);
        form.reset();
        paint();
      });
    });
    paint();
  });

  each(document.querySelectorAll('[data-print]'), function (b) {
    b.addEventListener('click', function () { window.print(); });
  });

  // ---- My counselor list ----
  var tform = document.querySelector('[data-tracker-form]');
  if (tform) {
    var KEY = 'fnd-tracker';
    var STATUS = ['Waiting to hear back', 'No space or wrong insurance', 'Not a fit', 'Yes: appointment booked'];
    var rows = load(KEY, []);
    if (!Array.isArray(rows)) rows = [];
    var listEl = document.querySelector('[data-tracker-list]'), statusEl = document.querySelector('[data-tracker-status]'), emptyEl = document.querySelector('[data-tracker-empty]');
    var today = function () { var d = new Date(); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
    var render = function () {
      listEl.textContent = '';
      rows.forEach(function (r, i) {
        var li = document.createElement('li'), box = document.createElement('article');
        box.className = 'practice';
        var h = document.createElement('h3'); h.textContent = r.name; box.appendChild(h);
        var w = document.createElement('p'); w.className = 'where'; w.textContent = r.how + ' on ' + r.date; box.appendChild(w);
        var id = 't-status-' + i;
        var lab = document.createElement('label'); lab.setAttribute('for', id); lab.textContent = 'What happened'; lab.className = 'no-print'; box.appendChild(lab);
        var sel = document.createElement('select'); sel.id = id; sel.className = 'no-print';
        STATUS.forEach(function (s) { var o = document.createElement('option'); o.textContent = s; if (s === r.status) o.selected = true; sel.appendChild(o); });
        sel.addEventListener('change', function () { r.status = sel.value; save(KEY, rows); render(); });
        box.appendChild(sel);
        var ps = document.createElement('p'); ps.className = 'print-only'; ps.textContent = r.status; box.appendChild(ps);
        var acts = document.createElement('div'); acts.className = 'acts no-print';
        var rm = document.createElement('button'); rm.type = 'button'; rm.textContent = 'Remove';
        rm.setAttribute('aria-label', 'Remove ' + r.name);
        rm.addEventListener('click', function () { rows.splice(i, 1); save(KEY, rows); render(); });
        acts.appendChild(rm); box.appendChild(acts);
        li.appendChild(box); listEl.appendChild(li);
      });
      var yes = rows.filter(function (r) { return r.status === STATUS[3]; }).length;
      var waiting = rows.filter(function (r) { return r.status === STATUS[0]; }).length;
      statusEl.textContent = !rows.length ? '' :
        'Contacted: ' + rows.length + '. Waiting on: ' + waiting + '.' + (yes ? ' Booked: ' + yes + '.' : '');
      emptyEl.hidden = rows.length > 0;
      each(document.querySelectorAll('[data-tracker-has]'), function (b) { b.hidden = !rows.length; });
    };
    tform.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameEl = document.getElementById('t-name'), v = nameEl.value.trim();
      if (!v) return;
      rows.unshift({ name: v.slice(0, 120), how: document.getElementById('t-how').value, date: today(), status: STATUS[0] });
      save(KEY, rows);
      nameEl.value = '';
      render();
      nameEl.focus();
    });
    document.querySelector('[data-tracker-clear]').addEventListener('click', function () { rows = []; save(KEY, rows); render(); });
    render();
  }
})();
