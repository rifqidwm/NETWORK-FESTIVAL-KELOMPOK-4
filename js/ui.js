/* Kelompok 4: efek suara (Web Audio, tanpa file) + transisi halaman/layar.
   Dipakai di semua halaman. API global: window.UI */
(function () {
  'use strict';
  var KEY = 'k4-sound';
  var enabled = true;
  try { enabled = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* abaikan */ }
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- audio ---------- */
  var ctx = null, master = null;
  function ac() {
    if (!ctx) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ctx = new A();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // satu nada dengan amplop lembut
  function tone(o) {
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (o.delay || 0), dur = o.t;
    var osc = c.createOscillator(), g = c.createGain(), last = osc;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
    if (o.lp) { var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; last.connect(f); last = f; }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.g || 0.2, t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    last.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  // semburan noise (untuk cap / zap)
  function noise(o) {
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (o.delay || 0), len = Math.floor(c.sampleRate * o.t);
    var buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf;
    f.type = o.bp ? 'bandpass' : 'lowpass';
    f.frequency.value = o.bp || o.lp || 800;
    g.gain.setValueAtTime(o.g || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.t);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + o.t + 0.02);
  }

  var LIB = {
    click: function () { tone({ f: 620, f2: 420, t: 0.07, g: 0.16 }); },
    flip: function (p) { p = p || 1; tone({ f: 480 * p, f2: 760 * p, t: 0.09, type: 'triangle', g: 0.2 }); },
    soft: function () { tone({ f: 440, t: 0.14, g: 0.12 }); tone({ f: 554, t: 0.14, g: 0.08, delay: 0.08 }); },
    carry: function () { tone({ f: 500, f2: 1150, t: 0.16, g: 0.16 }); tone({ f: 1320, t: 0.12, type: 'triangle', g: 0.1, delay: 0.16 }); },
    correct: function () {
      [523.25, 659.25, 783.99].forEach(function (f, i) { tone({ f: f, t: 0.18, type: 'triangle', g: 0.2, delay: i * 0.09 }); });
      tone({ f: 1046.5, t: 0.32, g: 0.12, delay: 0.27 });
    },
    wrong: function () {
      tone({ f: 233, f2: 155, t: 0.32, type: 'sawtooth', g: 0.11, lp: 900 });
      tone({ f: 196, f2: 130, t: 0.34, type: 'square', g: 0.05, lp: 700, delay: 0.12 });
    },
    twist: function () {
      tone({ f: 330, f2: 880, t: 0.22, type: 'triangle', g: 0.16 });
      tone({ f: 880, f2: 587, t: 0.24, type: 'triangle', g: 0.14, delay: 0.22 });
      tone({ f: 740, t: 0.32, g: 0.1, delay: 0.47 });
    },
    stamp: function () { noise({ t: 0.12, g: 0.32, lp: 450 }); tone({ f: 130, f2: 60, t: 0.15, g: 0.28 }); },
    tick: function () { tone({ f: 1250, t: 0.045, type: 'square', g: 0.045, lp: 3200 }); },
    timeout: function () { [659.25, 523.25, 392].forEach(function (f, i) { tone({ f: f, t: 0.2, type: 'triangle', g: 0.15, delay: i * 0.14 }); }); },
    zap: function () { noise({ t: 0.18, g: 0.12, bp: 2400 }); tone({ f: 900, f2: 200, t: 0.2, type: 'sawtooth', g: 0.05, lp: 2500 }); },
    fanfare: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone({ f: f, t: 0.22, type: 'triangle', g: 0.17, delay: i * 0.11 }); });
      [659.25, 783.99, 1046.5].forEach(function (f) { tone({ f: f, t: 0.7, g: 0.07, delay: 0.5 }); });
    }
  };

  function play(name, p) {
    if (!enabled || !LIB[name]) return;
    try { LIB[name](p); } catch (e) { /* audio tidak tersedia, abaikan */ }
  }

  /* ---------- tombol suara ---------- */
  function soundButton() {
    return '<button class="btn btn-sm snd' + (enabled ? '' : ' is-off') + '" data-sound-toggle aria-pressed="' + enabled + '" title="Nyalakan/matikan suara (tombol M)">' +
      '<span class="snd-label">' + (enabled ? 'Suara nyala' : 'Suara mati') + '</span></button>';
  }
  function syncToggles() {
    document.querySelectorAll('[data-sound-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', enabled);
      b.classList.toggle('is-off', !enabled);
      var l = b.querySelector('.snd-label');
      if (l) l.textContent = enabled ? 'Suara nyala' : 'Suara mati';
    });
  }
  function setEnabled(v) {
    enabled = v;
    try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { /* abaikan */ }
    syncToggles();
    if (v) play('click');
  }

  // fase capture: jalan sebelum app merender ulang
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-sound-toggle]')) { setEnabled(!enabled); return; }
    var el = e.target.closest('.btn, .mode, .lvl, .btn-text, .nav-link');
    if (!el || el.disabled || el.closest('[data-sfx="none"]')) return;
    play('click');
  }, true);

  document.addEventListener('keydown', function (e) {
    if ((e.key === 'm' || e.key === 'M') && !/INPUT|TEXTAREA/.test(e.target.tagName)) setEnabled(!enabled);
  });

  /* ---------- transisi pindah halaman ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(https?:|mailto:)/.test(href)) return;
    e.preventDefault();
    if (reduced) { location.href = href; return; }
    document.body.classList.add('page-leave');
    setTimeout(function () { location.href = href; }, 230);
  });
  window.addEventListener('pageshow', function () { document.body.classList.remove('page-leave'); });

  /* ---------- transisi antar layar (dalam 1 halaman) ---------- */
  function screenIn(el) {
    if (!el || reduced) return;
    el.classList.remove('screen-in');
    void el.offsetWidth; // restart animasi
    el.classList.add('screen-in');
  }

  window.UI = { play: play, soundButton: soundButton, syncToggles: syncToggles, screenIn: screenIn, isOn: function () { return enabled; } };
  document.addEventListener('DOMContentLoaded', syncToggles);
})();
