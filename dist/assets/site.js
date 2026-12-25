// FND Transformed: small page behaviours. No tracking, no cookies.
(function () {
  'use strict';

  // Copy buttons for the call script and email template
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-copy]');
    if (!btn) return;
    var box = document.getElementById(btn.getAttribute('data-copy'));
    if (!box) return;
    var text = Array.prototype.filter.call(box.querySelectorAll('p'), function (p) {
      return p.offsetParent !== null;
    }).map(function (p) { return p.innerText.trim(); }).filter(Boolean).join('\n\n');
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
    var speaking = false, queue = [], current = null, started = false, hintTimer = null;
    var SEL = 'h1,h2,h3,p,li,label';
    var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var hint = document.createElement('p');
    hint.className = 'listen-hint';
    hint.setAttribute('role', 'status');
    hint.hidden = true;
    listenBtn.parentNode.appendChild(hint);
    listenBtn.hidden = false;
    try { synth.getVoices(); } catch (e) {}   // some phones only load voices after the first ask
    function stop() {
      speaking = false; queue = []; current = null;
      clearTimeout(hintTimer);
      synth.cancel();
      listenBtn.textContent = 'Listen to this page';
      listenBtn.setAttribute('aria-pressed', 'false');
      hint.hidden = true;
    }
    function next() {
      if (!speaking) return;
      var text = queue.shift();
      if (text === undefined) { stop(); return; }
      var u = new SpeechSynthesisUtterance(text);
      current = u;                              // keep a reference, or some browsers drop it mid-sentence
      u.rate = 0.95;
      u.lang = 'en-US';
      u.onstart = function () { started = true; if (!IOS) hint.hidden = true; };
      u.onend = function () { if (current === u) next(); };
      u.onerror = function () { if (current === u && speaking) next(); };
      synth.speak(u);
    }
    listenBtn.addEventListener('click', function () {
      if (speaking) { stop(); return; }
      var main = document.getElementById('main');
      queue = Array.prototype.filter.call(main.querySelectorAll(SEL), function (el) {
        return el.offsetParent !== null && !el.querySelector(SEL) && !el.closest('.leaflet-container, .sources, [aria-hidden="true"]');
      }).map(function (el) { return el.textContent.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      if (!queue.length) return;
      // Only clear the voice if it is busy: on iPhones, cancel() right before speak() silences the new speech.
      if (synth.speaking || synth.pending) synth.cancel();
      try { synth.resume(); } catch (e) {}
      speaking = true; started = false;
      // iPhones and iPads mute this voice in Silent Mode and give the page no way to tell, so always say so there.
      hint.textContent = 'On iPhone or iPad, turn off Silent Mode to hear this.';
      hint.hidden = !IOS;
      listenBtn.textContent = 'Stop listening';
      listenBtn.setAttribute('aria-pressed', 'true');
      next();
      clearTimeout(hintTimer);
      hintTimer = setTimeout(function () {
        if (speaking && !started) {
          hint.textContent = 'No sound? Turn off silent mode and turn the volume up. If it stays quiet, open this page in Safari or Chrome.';
          hint.hidden = false;
        }
      }, 2500);
    });
    window.addEventListener('pagehide', function () { synth.cancel(); });
    window.addEventListener('hashchange', function () { if (speaking) stop(); });
  }

  // ---- Checklists (for example the residents' modules): ticks saved on this device ----
  function initChecklists() { Array.prototype.forEach.call(document.querySelectorAll('[data-checklist]'), function (box) {
    if (box.getAttribute('data-bound')) return;
    box.setAttribute('data-bound', '1');
    var key = 'fnd-check-' + box.getAttribute('data-checklist');
    var boxes = box.querySelectorAll('[data-check]');
    var statusEl = document.querySelector('[data-checklist-status]'), doneEl = document.querySelector('[data-checklist-done]'), resetBtn = document.querySelector('[data-checklist-reset]');
    function ticked() { try { var a = JSON.parse(get(key) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function paint() {
      var d = ticked(), n = 0;
      Array.prototype.forEach.call(boxes, function (c) { c.checked = d.indexOf(c.getAttribute('data-check')) > -1; if (c.checked) n++; });
      Array.prototype.forEach.call(box.querySelectorAll('.module'), function (m) {
        var all = m.querySelectorAll('[data-check]'), on = m.querySelectorAll('[data-check]:checked');
        m.classList.toggle('done', all.length > 0 && all.length === on.length);
      });
      if (statusEl) statusEl.textContent = n ? n + ' of ' + boxes.length + ' objectives done.' : '';
      if (doneEl) doneEl.hidden = n !== boxes.length;
      if (resetBtn) resetBtn.hidden = !n;
    }
    box.addEventListener('change', function (e) {
      if (!e.target.getAttribute || !e.target.getAttribute('data-check')) return;
      var id = e.target.getAttribute('data-check'), d = ticked(), i = d.indexOf(id);
      if (e.target.checked && i < 0) d.push(id);
      if (!e.target.checked && i > -1) d.splice(i, 1);
      set(key, JSON.stringify(d));
      paint();
    });
    if (resetBtn) resetBtn.addEventListener('click', function () { set(key, '[]'); paint(); });
    paint();
  }); }
  initChecklists();

  // ---- Access-code gate: the page ships encrypted and is unlocked in the browser ----
  var gate = document.querySelector('[data-gate]');
  if (gate && window.crypto && crypto.subtle) {
    var gForm = gate.querySelector('[data-gate-form]'), gMsg = gate.querySelector('[data-gate-msg]'), gOut = document.querySelector('[data-gate-out]');
    var gData = JSON.parse(gate.querySelector('[data-gate-data]').textContent);
    var b64 = function (t) { var bin = atob(t), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
    var unlock = function (code, quiet) {
      code = (code || '').trim().toLowerCase();
      if (!code) return;
      var enc = new TextEncoder();
      crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']).then(function (base) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(gData.s), iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      }).then(function (key) {
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(gData.i) }, key, b64(gData.c));
      }).then(function (plain) {
        gOut.innerHTML = new TextDecoder().decode(plain);
        gOut.hidden = false;
        gate.hidden = true;
        set('fnd-res-code', code);
        initChecklists();
      }).catch(function () {
        if (!quiet) gMsg.textContent = 'That code did not work. Check it and try again.';
      });
    };
    gForm.addEventListener('submit', function (e) { e.preventDefault(); gMsg.textContent = ''; unlock(document.getElementById('gate-code').value, false); });
    var savedCode = get('fnd-res-code');
    if (savedCode) unlock(savedCode, true);
  } else if (gate) {
    gate.querySelector('[data-gate-msg]').textContent = 'This browser cannot open this section. Try a current version of Safari, Chrome, Firefox or Edge.';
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

  // ---- Search by ZIP code: opens Psychology Today already filtered to CBT ----
  Array.prototype.forEach.call(document.querySelectorAll('form[data-zip]'), function (zipForm) {
    zipForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = zipForm.querySelector('input'), msg = zipForm.querySelector('[data-zip-msg]');
      var zip = (input.value || '').trim();
      if (!/^\d{5}$/.test(zip)) { msg.textContent = 'Enter a 5-digit ZIP code.'; input.focus(); return; }
      msg.textContent = '';
      var url = zipForm.getAttribute('data-zip') === 'psychiatrists'
        ? 'https://www.psychologytoday.com/us/psychiatrists/' + zip
        : 'https://www.psychologytoday.com/us/therapists/' + zip + '?category=cognitive-behavioral-cbt';
      window.open(url, '_blank', 'noopener');
    });
  });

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
