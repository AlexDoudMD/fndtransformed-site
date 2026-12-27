// Breathe with the lighthouse: box breathing paced by a lighthouse beam. Nothing is saved or sent.
// The picture (sea, fog, beam, boats) is Alex Doud's "The light's breath", drawn on a canvas.
(function () {
  'use strict';
  const box = document.querySelector('[data-breathe]');
  if (!box) return;
  const $ = n => box.querySelector('[data-b-' + n + ']');
  const cv = $('canvas'), ctx = cv.getContext('2d'), stage = $('stage');
  if (!ctx) return;
  const nameEl = $('name'), numEl = $('num'), live = $('live'), startBtn = $('start'), selfBtn = $('self'), holdBtn = $('hold');
  const moveBox = $('move'), squareBox = $('square'), count = box.querySelector('#b-count');
  box.hidden = false;

  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const STILL = .62, LEAD = 3;                       // resting pose of the light, and seconds of "Get ready"
  const S = { N: 4, t: 0, cyc: 0, phi: STILL, from: STILL, phase: 'Ready', phT: 0, lead: 0, theta: 0, I: 0,
    running: false, begun: false, self: false, pressed: false, move: true, W: 0, H: 0, dpr: 1 };
  const TH_L = -Math.PI + .38, TH_R = -.38;          // the arc stays over the sea
  const LOW = .14;
  let cur = {}, hist = [], shown = '', raf = 0;
  let fog = [], motes = [], rocks = [], boats = [], L = { x: 0, y: 0 }, R = 0;
  let eddies = [], shedT = 0, crests = [];
  const pose = () => { S.theta = lerp(TH_L, TH_R, ease(S.phi)); S.I = LOW + (1 - LOW) * ease(S.phi); };

  // ---- sprites
  function sprite(r, g, b) {
    const s = document.createElement('canvas'); s.width = s.height = 128; const c = s.getContext('2d');
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(.35, `rgba(${r},${g},${b},.55)`);
    gr.addColorStop(.7, `rgba(${r},${g},${b},.14)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return s;
  }
  const COOL = sprite(108, 132, 142), WARM = sprite(255, 208, 140), GLOW = sprite(255, 226, 170);
  function wisp(r, g, b, seed) {
    let q = seed; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const s = document.createElement('canvas'); s.width = 256; s.height = 96; const c = s.getContext('2d');
    for (let k = 0; k < 3; k++) {
      const f = .5 + rn() * 1.2, ph = rn() * 6.28, amp = 8 + rn() * 18, y0 = 48 + (rn() - .5) * 20, x0 = 14 + rn() * 34, x1 = 242 - rn() * 34, n = 74;
      for (let i = 0; i <= n; i++) {
        const u = i / n, tp = Math.sin(Math.PI * u), x = x0 + (x1 - x0) * u, y = y0 + Math.sin(u * Math.PI * f + ph) * amp * tp + Math.sin(u * 9 + ph) * 2.5, rad = 6 + 22 * tp * (.55 + rn() * .45);
        const gr = c.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r},${g},${b},${.042 * tp + .006})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        c.fillStyle = gr; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
    return s;
  }
  const SEEDS = [11, 2087, 90211, 5003, 777, 31337], WC = SEEDS.map(v => wisp(140, 166, 176, v)), WW = SEEDS.map(v => wisp(255, 214, 152, v));

  function resize() {
    const r = stage.getBoundingClientRect();
    if (r.width < 2 || (Math.abs(r.width - S.W) < 2 && Math.abs(r.height - S.H) < 2)) return;   // ignore the tiny resizes phones fire while scrolling
    S.dpr = Math.min(1.5, window.devicePixelRatio || 1);
    S.W = r.width; S.H = r.height; cv.width = Math.round(r.width * S.dpr); cv.height = Math.round(r.height * S.dpr);
    L = { x: S.W * .5, y: S.H * .87 }; R = Math.hypot(S.W * .5, S.H * .87) * 1.08; build();
    pose(); for (let i = 0; i < 40; i++) drift(.05, 0);   // let the beam clear its lane before the first picture
    draw();
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function build() {
    const n = Math.round(clamp(S.W * S.H / 1050, 320, 900)), sc = Math.sqrt(S.W * S.H) / 900;
    fog = []; eddies = [];
    for (let i = 0; i < Math.round(n * .3); i++) fog.push({ big: true, x: rnd(-60, S.W + 60), y: rnd(-60, S.H + 60), s: rnd(70, 150) * sc, a: rnd(.5, 1), base: rnd(.5, .95), seed: rnd(0, TAU), vx: 0, vy: 0 });
    for (let i = 0; i < Math.round(n * .7); i++) { const len = rnd(150, 380) * sc; fog.push({ big: false, x: rnd(-60, S.W + 60), y: rnd(-60, S.H + 60), s: len / 2, len, wid: len * rnd(.34, .6), ang: rnd(0, TAU), v: Math.floor(Math.random() * SEEDS.length), a: rnd(.5, 1), base: rnd(.6, 1), seed: rnd(0, TAU), vx: 0, vy: 0 }); }
    motes = []; for (let i = 0; i < Math.round(n * .32); i++) motes.push({ x: rnd(0, S.W), y: rnd(0, S.H), seed: rnd(0, TAU), r: rnd(.6, 1.7) });
    const rp = [[.2, .3, .045], [.33, .55, .03], [.7, .22, .04], [.83, .5, .05], [.9, .68, .035], [.45, .16, .03], [.1, .62, .035], [.6, .44, .028]];
    rocks = rp.map(([x, y, r]) => { const pts = [], k = 7 + Math.floor(Math.random() * 4); for (let i = 0; i < k; i++) { const a = i / k * TAU, rr = r * S.W * rnd(.6, 1.1); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * .7]); } return { x: x * S.W, y: y * S.H, pts }; });
    boats = [{ p: .15, path: [[-.05, .2], [.2, .5], [.4, .88]], sp: .014 }, { p: .6, path: [[.75, -.05], [.66, .4], [.58, .86]], sp: .011 }];
  }

  function beamAt(x, y, soft) {                      // 0..1: how much of the beam falls here
    const dx = x - L.x, dy = y - L.y, d = Math.hypot(dx, dy), len = R * (.5 + .5 * S.I); if (d > len) return 0;
    const hw = .17 * (soft || 1), diff = Math.abs(wrap(Math.atan2(dy, dx) - S.theta)); if (diff > hw) return 0;
    const c = 1 - diff / hw; return c * c * (3 - 2 * c) * (1 - Math.pow(d / len, 2.2)) * S.I;
  }
  function bank(x, y) { const t = S.t; const v = .5 + .32 * Math.sin(x * .0034 + t * .021 + 1.1) * Math.cos(y * .0046 - t * .016) + .26 * Math.sin((x * .6 - y) * .0052 + t * .013 + 4.2); return clamp((v - .22) * 1.75, .08, 1); }
  function pathPoint(path, p) {
    const a = path[0], b = path[1], c = path[2], q = 1 - p;
    return [(q * q * a[0] + 2 * q * p * b[0] + p * p * c[0]) * S.W, (q * q * a[1] + 2 * q * p * b[1] + p * p * c[1]) * S.H];
  }

  // ---- the breath
  let last = 0; const load = { n: 0, sum: 0 };
  function frame(now) {
    raf = 0;
    if (!S.running) return;
    const raw = Math.max(0, (now - last) / 1000); last = now;
    for (let left = Math.min(.5, raw); left > .001; left -= .1) step(Math.min(.1, left));   // the count keeps true time on slow phones
    if (S.move) {
      // ease off the particle count on slow machines
      if (load.n < 240) { load.sum += raw; load.n++; if (load.n % 80 === 0) { if (load.sum / 80 > .03 && fog.length > 380) { fog.length = Math.floor(fog.length * .62); motes.length = Math.floor(motes.length * .62); } load.sum = 0; } }
      draw();
    }
    if (S.self) drawTrace();
    raf = requestAnimationFrame(frame);
  }
  function go() { last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
  function step(dt) {
    S.t += dt; const prev = S.phi; let phase, f = 0;
    if (S.lead > 0) {                                // the light settles back before the first breath
      S.lead = Math.max(0, S.lead - dt); S.phi = S.from * ease(S.lead / LEAD); phase = 'Get ready';
      if (S.lead === 0) { S.phi = 0; S.cyc = 0; }
    } else if (S.self) {
      const rate = 1 / S.N; S.phi += clamp((S.pressed ? 1 : 0) - S.phi, -rate * dt, rate * dt);
      phase = S.phi > prev ? 'In' : S.phi < prev ? 'Out' : S.phi >= .999 ? 'Hold' : S.phi <= .001 ? 'Rest' : S.phase;
    } else {
      S.cyc += dt / S.N; const u = S.cyc % 4, ph = Math.floor(u); f = u - ph;
      S.phi = ph === 0 ? f : ph === 1 ? 1 : ph === 2 ? 1 - f : 0; phase = ['In', 'Hold', 'Out', 'Rest'][ph];
    }
    if (phase !== S.phase) {
      if (S.self) { cur[S.phase] = (cur[S.phase] || 0) + S.phT; if (phase === 'In' && cur.In) { showBreath(cur); cur = {}; } }
      S.phase = phase; S.phT = 0;
    }
    S.phT += dt;
    if (S.move) { pose(); drift(dt, (S.phi - prev) / dt); }
    if (S.self) { hist.push({ t: S.t, p: S.phi }); const c0 = S.t - 8 * S.N; while (hist.length && hist[0].t < c0) hist.shift(); }
    words(phase === 'Get ready' ? '' : String(S.self ? Math.floor(S.phT) + 1 : Math.min(S.N, Math.floor(f * S.N) + 1)), f);
  }
  function words(num, f) {
    const key = S.phase + num, P = [[22, 22], [78, 22], [78, 78], [22, 78], [22, 22]];
    if (key !== shown) {
      if (nameEl.textContent !== S.phase) { nameEl.textContent = S.phase; live.textContent = S.phase; }
      numEl.textContent = num; shown = key;
      box.querySelectorAll('[data-b-side]').forEach(e => e.classList.toggle('on', e.getAttribute('data-b-side') === S.phase));
    }
    const dot = $('dot'), side = { In: 0, Hold: 1, Out: 2, Rest: 3 }[S.phase];
    dot.style.display = S.move ? '' : 'none';        // with the picture still, only the words and numbers change
    if (!S.move) return;
    const g = side === undefined ? 0 : S.phase === 'In' ? S.phi : S.phase === 'Out' ? 1 - S.phi : S.self ? Math.min(1, S.phT / S.N) : f, a = P[side || 0], b = P[(side || 0) + 1];
    dot.setAttribute('cx', lerp(a[0], b[0], g)); dot.setAttribute('cy', lerp(a[1], b[1], g)); dot.setAttribute('r', 3 + S.I * 2);
  }

  // ---- the sea and fog
  function drift(dt, dphi) {
    const breath = clamp(dphi * S.N, -1, 1), rec = (breath < -.05 ? .5 : breath > .05 ? .07 : .2) / S.N, t = S.t;
    const len = R * (.5 + .5 * S.I), hw = .17, ct = Math.cos(S.theta), st = Math.sin(S.theta);
    // the moving beam sheds eddies along its length; they curl the fog behind it
    shedT += dt; if (Math.abs(dphi) > 1e-4 && shedT > .32 && eddies.length < 14) {
      shedT = 0; const d = rnd(.18, .92) * len, side = (dphi > 0 ? -1 : 1), off = rnd(20, 70) * side;
      eddies.push({ x: L.x + ct * d - st * off, y: L.y + st * d + ct * off, g: (dphi > 0 ? 1 : -1) * rnd(2600, 5200), r0: rnd(38, 84), life: 0, max: rnd(5, 9) });
    }
    eddies = eddies.filter(e => (e.life += dt) < e.max);
    for (const p of fog) {
      const ax = p.x * .0045 + t * .07, by = p.y * .0052 - t * .05, cc = (p.x + p.y) * .008 + t * .11 + 1.3;
      let fx = (-4.7 * Math.sin(ax) * Math.sin(by) + 4 * Math.cos(cc)) * 1.9 + Math.sin(p.seed + t * .3) * 2.2;
      let fy = (-4.05 * Math.cos(ax) * Math.cos(by) - 4 * Math.cos(cc)) * 1.9 + Math.cos(p.seed * 1.7 + t * .26) * 2.2;
      for (const e of eddies) { const ex = p.x - e.x, ey = p.y - e.y, r2 = ex * ex + ey * ey; if (r2 > e.r0 * e.r0 * 22) continue; const k = e.g * Math.sin(Math.PI * e.life / e.max) / (r2 + e.r0 * e.r0); fx += -ey * k; fy += ex * k; }
      const dx = p.x - L.x, dy = p.y - L.y, d = Math.hypot(dx, dy) + .001;
      const wind = breath > 0 ? breath * 14 : breath * 22; fx += dx / d * wind; fy += dy / d * wind;       // the out-breath draws the fog back in
      if (d < len * 1.05) {
        const diff = wrap(Math.atan2(dy, dx) - S.theta), ad = Math.abs(diff);
        if (ad < hw * 1.8) {
          const c = 1 - ad / (hw * 1.8), sI = c * c * S.I * (1 - Math.pow(d / (len * 1.05), 2));
          p.a -= sI * 2.6 * dt; const sg = diff < 0 ? -1 : 1; fx += (-st * sg) * sI * 85 + ct * sI * 30; fy += (ct * sg) * sI * 85 + st * sI * 30;
        }
      }
      p.a += (p.base - p.a) * rec * dt; p.a = clamp(p.a, 0, 1);
      p.vx += (fx - p.vx) * Math.min(1, dt * 1.5); p.vy += (fy - p.vy) * Math.min(1, dt * 1.5); p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.big) { const sp = Math.hypot(p.vx, p.vy); if (sp > 1.5) { let da = Math.atan2(p.vy, p.vx) - p.ang; da = Math.atan(Math.tan(da)); p.ang += da * Math.min(1, dt * (.5 + sp * .03)); } }
      const m = p.s; if (p.x < -m) { p.x = S.W + m; p.a = p.base * .4; } else if (p.x > S.W + m) { p.x = -m; p.a = p.base * .4; }
      if (p.y < -m) { p.y = S.H + m; p.a = p.base * .4; } else if (p.y > S.H + m) { p.y = -m; p.a = p.base * .4; }
    }
    for (const m of motes) {
      m.x += (Math.sin(m.y * .01 + t * .4 + m.seed) * 9 + ct * S.I * 6) * dt; m.y += (Math.cos(m.x * .01 - t * .35 + m.seed) * 9 + st * S.I * 6) * dt;
      if (m.x < 0) m.x += S.W; if (m.x > S.W) m.x -= S.W; if (m.y < 0) m.y += S.H; if (m.y > S.H) m.y -= S.H;
    }
    for (const b of boats) { b.p += b.sp * dt; if (b.p > 1) b.p = 0; }
  }
  function draw() {
    const { W, H, dpr } = S; if (!W) return; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, R); g.addColorStop(0, '#0f2228'); g.addColorStop(.5, '#0a161c'); g.addColorStop(1, '#05090d');
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // slow rolling swells, moving in toward the island
    const nW = 11; crests = []; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < nW; i++) {
      const prog = (i / nW + S.t * .011) % 1, fade = Math.sin(Math.PI * prog), y0 = prog * H * .95 - 24, amp = 9 + prog * 9, pts = [];
      for (let x = -30; x <= W + 30; x += 26) { const nx = (x - W / 2) / W; pts.push([x, y0 + Math.sin(x * .0058 + i * 1.7 + S.t * .11) * amp + Math.sin(x * .016 + i * 2.3 - S.t * .07) * 3.5 - nx * nx * 70 * prog]); }
      const path = dy => { ctx.beginPath(); pts.forEach(([x, y], k) => k ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy)); ctx.stroke(); };
      ctx.globalAlpha = 1; ctx.strokeStyle = `rgba(1,5,8,${.34 * fade})`; ctx.lineWidth = 30; path(-17);
      ctx.strokeStyle = `rgba(64,118,130,${.13 * fade})`; ctx.lineWidth = 17; path(4);
      ctx.strokeStyle = `rgba(176,220,228,${.2 * fade})`; ctx.lineWidth = 1.7; path(0);
      crests.push(pts);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const pts of crests) for (let k = 0; k < pts.length; k += 1) {
      const [x, y] = pts[k], lit = beamAt(x, y, 1.25); if (lit < .04) continue; const tw = .6 + .4 * Math.sin(S.t * 3.1 + x * .05 + y * .03);
      ctx.globalAlpha = Math.min(.8, lit * .75 * tw); ctx.drawImage(GLOW, x - 13, y - 3.2, 26, 6.4);
    }
    ctx.globalCompositeOperation = 'source-over';
    // rocks, seen only in the light
    for (const r of rocks) {
      const lit = beamAt(r.x, r.y, 1.5); if (lit < .01) continue; ctx.globalAlpha = clamp(lit * 1.7, 0, 1);
      ctx.beginPath(); r.pts.forEach(([x, y], i) => i ? ctx.lineTo(r.x + x, r.y + y) : ctx.moveTo(r.x + x, r.y + y)); ctx.closePath();
      ctx.fillStyle = '#1a1412'; ctx.fill(); ctx.strokeStyle = '#e9c48a'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.globalAlpha *= .5; ctx.strokeStyle = '#cfe3e6'; ctx.lineWidth = .8; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.pts[0][0] * 1.5, r.pts[0][0] * 1.05, 0, 0, TAU); ctx.stroke();
    }
    // island and harbor
    ctx.globalAlpha = 1; ctx.fillStyle = '#070a0c'; ctx.beginPath(); ctx.moveTo(W * .14, H); ctx.bezierCurveTo(W * .24, H * .9, W * .4, H * .9, W * .5, H * .84); ctx.bezierCurveTo(W * .6, H * .9, W * .78, H * .91, W * .88, H); ctx.closePath(); ctx.fill();
    for (const [x, y, a] of [[.34, .96, .9], [.38, .94, .7], [.43, .965, .6], [.6, .95, .8], [.66, .965, .6], [.71, .975, .5]]) { ctx.globalAlpha = a * .8; ctx.drawImage(WARM, W * x - 7, H * y - 7, 14, 14); }
    // boats: the hull shows in the light, the lamp shows in the dark
    for (const b of boats) {
      const [x, y] = pathPoint(b.path, b.p), [x2, y2] = pathPoint(b.path, Math.min(1, b.p + .01)), ang = Math.atan2(y2 - y, x2 - x), lit = beamAt(x, y, 1.4);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = clamp(.12 + lit * 1.6, 0, 1); ctx.fillStyle = '#d9c9a8';
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.quadraticCurveTo(2, 5, -9, 4); ctx.lineTo(-9, -4); ctx.quadraticCurveTo(2, -5, 11, 0); ctx.fill(); ctx.restore();
      const dark = 1 - S.I; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .25 + .75 * dark; const gs = 26 + dark * 34; ctx.drawImage(WARM, x - gs / 2, y - gs / 2, gs, gs);
      ctx.globalAlpha = .5 + .5 * dark; ctx.drawImage(GLOW, x - 4, y - 4, 8, 8); ctx.globalCompositeOperation = 'source-over';
    }
    // fog body
    for (const p of fog) { if (p.a < .02 || !p.big) continue; ctx.globalAlpha = p.a * .15 * bank(p.x, p.y); ctx.drawImage(COOL, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2); }
    for (const p of fog) {
      if (p.a < .02 || p.big) continue; const c = Math.cos(p.ang) * dpr, sn = Math.sin(p.ang) * dpr; ctx.setTransform(c, sn, -sn, c, p.x * dpr, p.y * dpr);
      ctx.globalAlpha = p.a * .62 * bank(p.x, p.y); ctx.drawImage(WC[p.v], -p.len / 2, -p.wid / 2, p.len, p.wid);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // beam
    const len = R * (.5 + .5 * S.I); ctx.globalCompositeOperation = 'lighter';
    for (const [hw, al] of [[.21, .13], [.13, .19], [.055, .3]]) {
      const gr = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, len);
      gr.addColorStop(0, `rgba(255,226,170,${al * S.I * 1.4})`); gr.addColorStop(.55, `rgba(255,214,150,${al * S.I * .6})`); gr.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.arc(L.x, L.y, len, S.theta - hw, S.theta + hw); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 7; i++) {
      const off = (i / 6 - .5) * .3 + Math.sin(S.t * .4 + i * 1.9) * .012, al = (.045 + .04 * Math.sin(S.t * 1.1 + i * 2.4)) * S.I; if (al <= 0) continue;
      const gr = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, len); gr.addColorStop(0, `rgba(255,238,200,${al * 1.6})`); gr.addColorStop(.7, `rgba(255,226,170,${al * .5})`); gr.addColorStop(1, 'rgba(255,226,170,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.arc(L.x, L.y, len, S.theta + off - .011, S.theta + off + .011); ctx.closePath(); ctx.fill();
    }
    // fog lit from inside: this is what makes a beam look like a beam
    for (const p of fog) {
      if (p.a < .03) continue; const lit = beamAt(p.x, p.y, 1.8); if (lit < .01) continue;
      if (p.big) { ctx.globalAlpha = Math.min(.2, p.a * lit * .24); ctx.drawImage(WARM, p.x - p.s * .85, p.y - p.s * .85, p.s * 1.7, p.s * 1.7); }
      else { const c = Math.cos(p.ang) * dpr, sn = Math.sin(p.ang) * dpr; ctx.setTransform(c, sn, -sn, c, p.x * dpr, p.y * dpr); ctx.globalAlpha = Math.min(.95, p.a * lit * 2.1 * (.35 + .65 * bank(p.x, p.y))); ctx.drawImage(WW[p.v], -p.len / 2, -p.wid / 2, p.len, p.wid); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    for (const m of motes) { const lit = beamAt(m.x, m.y, 1.1); if (lit < .03) continue; ctx.globalAlpha = Math.min(1, lit * (1.2 + Math.sin(S.t * 7 + m.seed * 9) * .7)); ctx.drawImage(GLOW, m.x - m.r * 2.2, m.y - m.r * 2.2, m.r * 4.4, m.r * 4.4); }
    // lamp and tower
    const hs = 60 + S.I * 190; ctx.globalAlpha = .35 + S.I * .5; ctx.drawImage(GLOW, L.x - hs / 2, L.y - hs / 2, hs, hs);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#cfc6b0'; ctx.beginPath(); ctx.arc(L.x, L.y, 8.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a4a2b'; ctx.beginPath(); ctx.arc(L.x, L.y, 6, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 + S.I * .5; ctx.drawImage(GLOW, L.x - 9, L.y - 9, 18, 18); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // vignette
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  // ---- your own breath, drawn as a line
  const tc = $('trace'), tctx = tc.getContext('2d');
  function showBreath(b) {
    const v = ['In', 'Hold', 'Out', 'Rest'].map(k => (b[k] || 0).toFixed(1));
    $('last').textContent = `Your last breath, in seconds: in ${v[0]}, hold ${v[1]}, out ${v[2]}, rest ${v[3]}`;
  }
  function drawTrace() {
    const r = tc.getBoundingClientRect(), d = S.dpr; if (!r.width) return;
    if (tc.width !== Math.round(r.width * d)) { tc.width = Math.round(r.width * d); tc.height = Math.round(r.height * d); }
    const w = r.width, h = r.height; tctx.setTransform(d, 0, 0, d, 0, 0); tctx.clearRect(0, 0, w, h);
    const span = 8 * S.N, t0 = S.t - span, X = t => (t - t0) / span * w, Y = p => h - 6 - p * (h - 14);
    tctx.strokeStyle = '#27363b'; tctx.lineWidth = 1; for (let k = Math.ceil(t0 / S.N); k * S.N <= S.t; k++) { tctx.beginPath(); tctx.moveTo(X(k * S.N), 0); tctx.lineTo(X(k * S.N), h); tctx.stroke(); }
    if (hist.length > 2) { tctx.strokeStyle = '#ffd08c'; tctx.lineWidth = 2.2; tctx.lineJoin = 'round'; tctx.beginPath(); hist.forEach((q, i) => i ? tctx.lineTo(X(q.t), Y(q.p)) : tctx.moveTo(X(q.t), Y(q.p))); tctx.stroke(); }
  }

  // ---- keep the screen awake while breathing, where the browser allows it
  let lock = null;
  function awake(on) {
    if (!on) { if (lock) lock.release().catch(() => {}); lock = null; return; }
    if (lock || !navigator.wakeLock || document.hidden) return;
    navigator.wakeLock.request('screen').then(l => { if (!S.running) { l.release().catch(() => {}); return; } lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }).catch(() => {});
  }

  // ---- controls
  function leadIn() { S.from = S.phi; S.lead = LEAD; S.begun = true; cur = {}; hist = []; }
  function run(on) {
    S.running = on; startBtn.textContent = on ? 'Pause' : S.begun ? 'Carry on' : 'Start';
    release(); awake(on);
    if (on) { if (!S.begun) leadIn(); live.textContent = S.lead > 0 ? 'Get ready' : S.phase; go(); } else live.textContent = 'Paused';
  }
  function setSelf(on) {
    if (on === S.self) return;
    S.self = on; selfBtn.setAttribute('aria-pressed', on); selfBtn.textContent = on ? 'Follow the light instead' : 'Move the light yourself';
    $('selfbox').hidden = !on; $('last').textContent = 'Breathe one full round to see its shape.';
    stage.classList.toggle('b-press', on); leadIn(); run(true);
    if (on) holdBtn.focus({ preventScroll: true });
  }
  function setMove(on) {
    S.move = on; moveBox.checked = on;
    if (!on) setSelf(false);
    selfBtn.hidden = !on;                             // moving the light yourself needs the moving picture
    if (!on) { const p = S.phi; S.phi = STILL; pose(); draw(); S.phi = p; $('dot').style.display = 'none'; }
    else { $('dot').style.display = ''; if (S.begun) { S.phi = STILL; leadIn(); } }
  }
  startBtn.addEventListener('click', () => run(!S.running));
  selfBtn.addEventListener('click', () => setSelf(!S.self));
  moveBox.addEventListener('change', () => setMove(moveBox.checked));
  squareBox.addEventListener('change', () => { $('guide').style.visibility = squareBox.checked ? '' : 'hidden'; });
  count.addEventListener('input', () => { S.N = +count.value; $('out').textContent = S.N; });
  S.N = +count.value; $('out').textContent = S.N;

  let pointer = null;
  function release(e) { if (e && pointer !== null && e.pointerId !== undefined && e.pointerId !== pointer) return; pointer = null; S.pressed = false; holdBtn.classList.remove('on'); }
  function press() { if (!S.self) return; if (!S.running) run(true); S.lead = 0; S.pressed = true; holdBtn.classList.add('on'); }
  [stage, holdBtn].forEach(el => {
    el.addEventListener('pointerdown', e => {
      if (!S.self || pointer !== null || e.button) return;   // a second finger changes nothing
      if (el === stage) e.preventDefault();
      press(); pointer = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, release));
    el.addEventListener('contextmenu', e => { if (S.self) e.preventDefault(); });
    el.addEventListener('touchstart', e => { if (S.self) e.preventDefault(); }, { passive: false });   // stops the long-press menu
  });
  // The keyboard hold works only on its own button, so the space bar still does its normal job everywhere else.
  holdBtn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); } });
  holdBtn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(); } });
  holdBtn.addEventListener('blur', () => release());
  window.addEventListener('blur', () => release());
  document.addEventListener('visibilitychange', () => { release(); if (S.running) awake(!document.hidden); });

  // Start with a still picture for anyone whose device asks for less motion, and in bad-day mode.
  const less = window.matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement;
  const wantsStill = () => less.matches || root.hasAttribute('data-calm');
  new ResizeObserver(resize).observe(stage); resize();
  if (wantsStill()) setMove(false);
  if (less.addEventListener) less.addEventListener('change', () => { if (less.matches) setMove(false); });
  new MutationObserver(() => { if (root.hasAttribute('data-calm') && S.move) setMove(false); }).observe(root, { attributes: true, attributeFilter: ['data-calm'] });
})();
