// FND Transformed: small page behaviours. No tracking, no cookies.
(function () {
  'use strict';

  // Copy buttons for the call script and email template
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-copy]');
    if (!btn) return;
    var box = document.getElementById(btn.getAttribute('data-copy'));
    if (!box) return;
    var text = Array.prototype.map.call(box.querySelectorAll('p'), function (p) {
      return p.innerText.trim();
    }).join('\n\n');
    var label = btn.textContent;
    function done(ok) {
      btn.textContent = ok ? 'Copied' : 'Select the text and copy it';
      setTimeout(function () { btn.textContent = label; }, 2500);
    }
    try {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } catch (err) { done(false); }
  });

  // ---- Saved on this device only. Falls back to memory if storage is blocked. ----
  var mem = {};
  function get(k) { try { var v = localStorage.getItem(k); return v === null ? (k in mem ? mem[k] : null) : v; } catch (e) { return k in mem ? mem[k] : null; } }
  function set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} }

  // ---- Bad-day mode: larger type, softer page, fewer things on screen ----
  var root = document.documentElement;
  var calmBtn = document.querySelector('[data-calm-toggle]');
  function paintCalm() {
    var on = root.hasAttribute('data-calm');
    if (calmBtn) { calmBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); calmBtn.textContent = on ? 'Bad-day mode: on' : 'Bad-day mode'; }
  }
  if (get('fnd-calm') === '1') root.setAttribute('data-calm', '');
  paintCalm();
  if (calmBtn) calmBtn.addEventListener('click', function () {
    var on = !root.hasAttribute('data-calm');
    if (on) root.setAttribute('data-calm', ''); else root.removeAttribute('data-calm');
    set('fnd-calm', on ? '1' : '0');
    paintCalm();
    if (window.FND_MAP_RESIZE) window.FND_MAP_RESIZE();
  });

  // ---- Listen: the browser reads the page aloud. Nothing is sent anywhere. ----
  var listenBtn = document.querySelector('[data-listen]');
  var synth = window.speechSynthesis;
  if (listenBtn && synth && window.SpeechSynthesisUtterance) {
    var speaking = false, queue = [];
    var SEL = 'h1,h2,h3,p,li,label';
    listenBtn.hidden = false;
    function stop() { speaking = false; queue = []; synth.cancel(); listenBtn.textContent = 'Listen to this page'; listenBtn.setAttribute('aria-pressed', 'false'); }
    function next() {
      if (!speaking) return;
      var text = queue.shift();
      if (text === undefined) { stop(); return; }
      var u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      u.lang = 'en-US';
      u.onend = next;
      u.onerror = function () { if (speaking) next(); };
      synth.speak(u);
    }
    listenBtn.addEventListener('click', function () {
      if (speaking) { stop(); return; }
      var main = document.getElementById('main');
      queue = Array.prototype.filter.call(main.querySelectorAll(SEL), function (el) {
        return el.offsetParent !== null && !el.querySelector(SEL) && !el.closest('.leaflet-container, .sources, [aria-hidden="true"]');
      }).map(function (el) { return el.textContent.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      if (!queue.length) return;
      synth.cancel();
      speaking = true;
      listenBtn.textContent = 'Stop listening';
      listenBtn.setAttribute('aria-pressed', 'true');
      next();
    });
    window.addEventListener('pagehide', function () { synth.cancel(); });
    window.addEventListener('hashchange', function () { if (speaking) stop(); });
  }

  // ---- Your path: ticks saved on this device ----
  var STEPS = ['understand', 'tell', 'shortlist', 'contact', 'book'];
  function doneSteps() { try { var a = JSON.parse(get('fnd-path') || '[]'); return STEPS.filter(function (s) { return a.indexOf(s) > -1; }); } catch (e) { return []; } }
  var track = document.querySelector('[data-path]');
  if (track) {
    var statusEl = document.querySelector('[data-path-status]'), doneEl = document.querySelector('[data-path-done]'), resetBtn = document.querySelector('[data-path-reset]');
    var paintPath = function () {
      var d = doneSteps();
      Array.prototype.forEach.call(track.querySelectorAll('[data-step]'), function (li) {
        var on = d.indexOf(li.getAttribute('data-step')) > -1;
        li.classList.toggle('done', on);
        li.querySelector('[data-tick]').checked = on;
      });
      if (statusEl) statusEl.textContent = d.length ? d.length + ' of ' + STEPS.length + ' steps done.' : '';
      if (doneEl) doneEl.hidden = d.length !== STEPS.length;
      if (resetBtn) resetBtn.hidden = !d.length;
    };
    track.addEventListener('change', function (e) {
      if (!e.target.matches || !e.target.matches('[data-tick]')) return;
      var step = e.target.closest('[data-step]').getAttribute('data-step'), d = doneSteps(), i = d.indexOf(step);
      if (e.target.checked && i < 0) d.push(step);
      if (!e.target.checked && i > -1) d.splice(i, 1);
      set('fnd-path', JSON.stringify(d));
      paintPath();
    });
    if (resetBtn) resetBtn.addEventListener('click', function () { set('fnd-path', '[]'); paintPath(); });
    paintPath();
  }
  var resume = document.querySelector('[data-path-resume]');
  if (resume) {
    var n = doneSteps().length;
    if (n > 0 && n < STEPS.length) {
      var a = document.createElement('a');
      a.href = (document.querySelector('.site-foot a[href*="path"]') || { getAttribute: function () { return '/path'; } }).getAttribute('href');
      a.textContent = 'Pick up where you left off';
      resume.textContent = 'You have done ' + n + ' of ' + STEPS.length + ' steps. ';
      resume.appendChild(a);
      resume.hidden = false;
    }
  }

  // Video slots: paste a YouTube video id into data-youtube="" and the player appears.
  Array.prototype.forEach.call(document.querySelectorAll('.video[data-youtube]'), function (v) {
    var id = (v.getAttribute('data-youtube') || '').trim();
    if (!/^[\w-]{6,}$/.test(id)) return;
    var frame = v.querySelector('.frame');
    var title = (v.querySelector('h3') || {}).textContent || 'FND Transformed video';
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id;
    f.title = title;
    f.loading = 'lazy';
    f.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    frame.textContent = '';
    frame.style.padding = '0';
    frame.appendChild(f);
  });
})();
