/* Tic-Tac-Parity: tampilan dan alur permainan */
(function () {
  'use strict';
  var P = window.Parity;
  var LEVELS = window.LEVELS;
  var app = document.getElementById('app');
  var STORE = 'ttp-progress-v1';
  var IMG = 'assets/img/';

  function loadProgress() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }
  function saveProgress() { try { localStorage.setItem(STORE, JSON.stringify(S.progress)); } catch (e) { /* abaikan */ } }

  var S = { screen: 'menu', showBits: false, progress: loadProgress(), resetArmed: false };
  var G = null; // sesi debug (penerima)
  var C = null; // sesi buat soal

  /* ---------- helper ---------- */
  function img(name, cls, alt) { return '<img src="' + IMG + name + '.webp" alt="' + (alt || '') + '"' + (cls ? ' class="' + cls + '"' : '') + ' draggable="false">'; }
  function key(r, c) { return r + ',' + c; }
  function keySet(cells) { var s = new Set(); cells.forEach(function (rc) { s.add(key(rc[0], rc[1])); }); return s; }
  function dims(g) { return { n: g.length - 1, m: g[0].length - 1 }; }
  function cellLabel(r, c, n, m) {
    if (r < n && c < m) return 'Baris ' + (r + 1) + ' Kolom ' + (c + 1);
    if (r < n && c === m) return 'bit parity Baris ' + (r + 1);
    if (r === n && c < m) return 'bit parity Kolom ' + (c + 1);
    return 'bit parity pojok';
  }
  function rowName(r, n) { return r < n ? 'Baris ' + (r + 1) : 'Baris parity'; }
  function colName(c, m) { return c < m ? 'Kolom ' + (c + 1) : 'Kolom parity'; }
  function joinList(a) {
    if (!a.length) return 'tidak ada';
    if (a.length === 1) return a[0];
    return a.slice(0, -1).join(', ') + ' dan ' + a[a.length - 1];
  }
  function stars(n) {
    var h = '';
    for (var i = 0; i < 3; i++) h += img(i < n ? 'star' : 'star-empty', '', i < n ? 'bintang' : '');
    return '<span class="stars" aria-label="' + n + ' dari 3 bintang">' + h + '</span>';
  }
  function totalStars() { return LEVELS.reduce(function (a, L) { return a + (S.progress[L.id] || 0); }, 0); }
  function randInt(n) { return Math.floor(Math.random() * n); }
  function pickCells(rows, cols, count) {
    var picked = [], used = new Set();
    while (picked.length < count) {
      var r = randInt(rows), c = randInt(cols), k = key(r, c);
      if (!used.has(k)) { used.add(k); picked.push([r, c]); }
    }
    return picked;
  }

  /* ---------- papan ---------- */
  function indicator(sum, show) {
    if (!show) return '<div class="ind hidden">?</div>';
    var odd = sum % 2 === 1;
    return '<div class="ind ' + (odd ? 'odd' : 'even') + '"><b>' + sum + 'X</b>' + (odd ? 'ganjil' : 'genap') + '</div>';
  }

  function boardHTML(grid, o) {
    o = o || {};
    var d = dims(grid), n = d.n, m = d.m;
    var diag = P.diagnose(grid);
    var badR = new Set(diag.badRows), badC = new Set(diag.badCols);
    var reveal = keySet(o.reveal || []);
    var flipped = o.flipped || new Set();
    var cells = '';
    for (var r = 0; r <= n; r++) {
      for (var c = 0; c <= m; c++) {
        var v = grid[r][c], k = key(r, c);
        var cls = ['cell'];
        if (r === n || c === m) cls.push('par');
        if (o.hints && (badR.has(r) || badC.has(c))) cls.push('bad');
        if (o.hints && badR.has(r) && badC.has(c)) cls.push('cross');
        if (reveal.has(k)) cls.push('err');
        if (flipped.has(k)) cls.push('flipped');
        if (o.lastFlip === k) cls.push('pop');
        if (o.interactive) cls.push('click');
        var label = cellLabel(r, c, n, m) + ': ' + (v ? 'X, nilai 1' : 'O, nilai 0');
        cells += '<button class="' + cls.join(' ') + '" ' +
          (o.interactive ? 'data-action="cell" data-r="' + r + '" data-c="' + c + '"' : 'tabindex="-1" data-static="1"') +
          ' aria-label="' + label + '">' + img(v ? 'token-x' : 'token-o') +
          (S.showBits ? '<span class="bit">' + v + '</span>' : '') + '</button>';
      }
    }
    cells += '<i class="sep v"></i><i class="sep h"></i>';
    var style = ' style="--cols:' + (m + 1) + ';--rows:' + (n + 1) + ';--m:' + m + ';--n:' + n + '"';
    if (o.small) return '<div class="board small"' + style + '><div class="cells">' + cells + '</div></div>';

    var top = '', left = '', right = '', bottom = '';
    for (var c0 = 0; c0 <= m; c0++) {
      top += '<div class="lbl' + (c0 === m ? ' p' : '') + '">' + (c0 === m ? 'P' : 'K' + (c0 + 1)) + '</div>';
      bottom += indicator(P.colSum(grid, c0), o.hints);
    }
    for (var r0 = 0; r0 <= n; r0++) {
      left += '<div class="lbl' + (r0 === n ? ' p' : '') + '">' + (r0 === n ? 'P' : 'B' + (r0 + 1)) + '</div>';
      right += indicator(P.rowSum(grid, r0), o.hints);
    }
    return '<div class="board"' + style + '>' +
      '<div></div><div class="b-top">' + top + '</div><div></div>' +
      '<div class="b-left">' + left + '</div><div class="cells">' + cells + '</div><div class="b-right">' + right + '</div>' +
      '<div></div><div class="b-bottom">' + bottom + '</div><div></div></div>';
  }

  function boardLegend() {
    return '<div class="board-legend">' +
      '<span class="bl-item">' + img('token-x') + '= 1</span>' +
      '<span class="bl-item">' + img('token-o') + '= 0</span>' +
      '<span class="bl-item bl-par"><i></i><span><b>Kuning (P) = bit parity.</b> Ditambah pengirim supaya jumlah X tiap baris dan kolom <b>genap</b>. Bisa ikut rusak juga.</span></span>' +
      '</div>';
  }

  /* ---------- pesan ---------- */
  function describeOdd(grid) {
    var d = dims(grid), diag = P.diagnose(grid);
    var rows = diag.badRows.map(function (r) { return rowName(r, d.n); });
    var cols = diag.badCols.map(function (c) { return colName(c, d.m); });
    return 'Baris ganjil: <b>' + joinList(rows) + '</b>. Kolom ganjil: <b>' + joinList(cols) + '</b>.';
  }

  function singleExplain(grid, original) {
    var d = dims(grid), e = P.diff(grid, original)[0], r = e[0], c = e[1];
    var t = 'Yang rusak: <b>' + cellLabel(r, c, d.n, d.m) + '</b>. ' + rowName(r, d.n) + ' dan ' + colName(c, d.m) + ' sama-sama ganjil, jadi kotak di perpotongannya pasti yang rusak.';
    if (r === d.n && c === d.m) t += ' Kotak pojok juga bisa kena noise.';
    else if (r === d.n || c === d.m) t += ' Kali ini yang rusak bit parity-nya, datanya sendiri aman.';
    return t;
  }

  function fbIcon(type) { return { ok: 'ic-check', bad: 'ic-cross', twist: 'badge-twist', info: 'ic-bulb' }[type]; }

  function buildFeedback(res) {
    var g = G, k = res.errors;
    switch (res.code) {
      case 'no-flip': return { type: 'info', title: 'Belum ada kotak yang dibalik', msg: 'Klik kotak yang menurutmu rusak, lalu tekan <b>Cek Perbaikan</b>.' };
      case 'has-flips': return { type: 'info', title: 'Tekan Reset dulu', msg: 'Tombol ini menilai <b>paket awal</b>. Kamu sudah membalik kotak, jadi tekan <b>Reset</b> dulu.' };
      case 'fixed': return { type: 'ok', title: 'Paket berhasil diperbaiki!', msg: singleExplain(g.received, g.original) };
      case 'fixed-lucky': return { type: 'ok', title: 'Tepat, tapi kamu beruntung', msg: 'Paket ini punya <b>' + k + ' kotak rusak</b>. ' + describeOdd(g.received) + ' Dengan lebih dari 1 error, letaknya tidak bisa dipastikan. Jawaban paling aman: <b>minta kirim ulang</b>.' };
      case 'parity-ok-wrong': return { type: 'bad', title: 'Kotaknya salah', msg: 'Semua baris dan kolom sudah genap, tapi isinya tidak sama dengan data asli.' + (k >= 3 ? ' Paket ini kena <b>' + k + ' error</b>, padahal parity 2D hanya andal untuk 1 error.' : ' Lihat lagi baris dan kolom yang ganjil di paket awal.') };
      case 'still-odd': return { type: 'bad', title: 'Masih ada yang ganjil', msg: 'Cari baris ganjil dan kolom ganjil, lalu lihat kotak di perpotongannya.' + (P.diagnose(g.received).status === 'ok' ? ' Coba <b>Reset</b> dan periksa paket awalnya lagi.' : '') };
      case 'none-correct': return { type: 'ok', title: 'Benar, paket aman!', msg: 'Semua baris dan kolom genap. Tidak ada yang perlu diperbaiki.' };
      case 'none-twist': return { type: 'twist', title: 'Plot twist!', msg: 'Sesuai aturan kamu benar, semua parity genap. Tapi sebenarnya ada <b>' + k + ' kotak rusak</b> berbentuk sudut persegi (garis merah). Error seperti ini saling menutupi, jadi <b>parity 2D tidak bisa mendeteksinya</b>.' };
      case 'none-wrong': return { type: 'bad', title: 'Paketnya rusak', msg: 'Ada baris atau kolom yang jumlah X-nya ganjil.' };
      case 'unfix-correct': return { type: 'ok', title: 'Benar, minta kirim ulang!', msg: describeOdd(g.received) + ' Polanya tidak menunjuk ke 1 kotak, jadi error <b>terdeteksi tapi tidak bisa diperbaiki</b>.' };
      case 'unfix-wrong-single': return { type: 'bad', title: 'Masih bisa diperbaiki', msg: 'Hanya <b>1 baris dan 1 kolom</b> yang ganjil, jadi letak errornya bisa ditemukan. Perbaiki kotaknya.' };
      case 'unfix-wrong-ok': return { type: 'bad', title: 'Tidak ada yang ganjil', msg: 'Semua baris dan kolom di paket ini genap.' };
    }
    return { type: 'info', title: '', msg: '' };
  }

  function answerFeedback() {
    var ans = P.expectedAnswer(G.original, G.received), k = P.diff(G.received, G.original).length;
    if (ans === 'none') return { type: 'info', title: 'Jawaban', msg: 'Paket ini <b>aman</b>. Semua baris dan kolom genap.' };
    if (ans === 'fix') return { type: 'info', title: 'Jawaban', msg: singleExplain(G.received, G.original) };
    if (ans === 'unfix') return { type: 'info', title: 'Jawaban', msg: 'Ada <b>' + k + ' error</b>. ' + describeOdd(G.received) + ' Jawabannya <b>Tak Bisa Diperbaiki</b>.' };
    if (ans === 'none-twist') return { type: 'twist', title: 'Jawaban', msg: 'Semua parity genap, jadi jawaban sesuai aturan adalah <b>Data Aman</b>. Padahal ada ' + k + ' kotak rusak berbentuk persegi yang lolos dari parity 2D.' };
    return { type: 'info', title: 'Jawaban', msg: 'Paket ini kena <b>' + k + ' error</b> dengan pola yang menipu. Ini batas kemampuan parity 2D.' };
  }

  function noteHTML(fb, extra) {
    if (!fb) return '';
    return '<div class="note ' + fb.type + '">' + img(fbIcon(fb.type)) + '<div>' +
      (fb.title ? '<h3>' + fb.title + '</h3>' : '') + '<p>' + fb.msg + '</p>' + (extra || '') + '</div></div>';
  }

  function confetti() {
    var colors = ['#FF7B8A', '#43CDB8', '#FFC94D', '#7565DB', '#D9A66B'];
    var wrap = document.createElement('div');
    wrap.className = 'confetti';
    for (var i = 0; i < 40; i++) {
      var s = document.createElement('i');
      s.style.left = Math.random() * 100 + 'vw';
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.3) + 's';
      s.style.animationDuration = (1.3 + Math.random() * 0.9) + 's';
      wrap.appendChild(s);
    }
    document.body.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 2700);
  }

  /* ---------- sesi ---------- */
  function newGame(original, received, opt) {
    return {
      mode: opt.mode, levelIndex: opt.levelIndex == null ? null : opt.levelIndex,
      original: original, received: received, current: P.clone(received),
      hints: !!opt.forceHints, forcedHints: !!opt.forceHints, hintUsed: false,
      wrong: 0, done: false, gaveUp: false, fb: null, lastFlip: null, earned: 0, id: ++gameSeq, intro: true
    };
  }

  function startLevel(i) {
    var L = LEVELS[i];
    var original = P.withParity(L.data);
    G = newGame(original, P.flipCells(original, L.errors), { mode: 'level', levelIndex: i, forceHints: !!L.tutorial });
    S.screen = 'play';
    render();
  }

  function submit(verdict) {
    if (!G || G.done) return;
    var res = P.evaluate({ original: G.original, received: G.received, current: G.current, verdict: verdict });
    G.fb = buildFeedback(res);
    UI.play(!res.valid ? 'soft' : res.correct ? (res.twist ? 'twist' : 'correct') : 'wrong');
    if (res.valid) {
      if (res.correct) {
        G.done = true;
        if (G.mode === 'level') {
          G.earned = Math.max(1, 3 - (G.hintUsed ? 1 : 0) - (G.wrong > 0 ? 1 : 0) - (res.lucky ? 1 : 0));
          var id = LEVELS[G.levelIndex].id;
          S.progress[id] = Math.max(S.progress[id] || 0, G.earned);
          saveProgress();
        }
        confetti();
      } else G.wrong++;
    }
    G.lastFlip = null;
    render();
  }

  function newCreate(size) {
    var zeros = [];
    for (var r = 0; r < size; r++) { zeros.push([]); for (var c = 0; c < size; c++) zeros[r].push(0); }
    C = { step: 'build', size: size, grid: P.withParity(zeros), friendGrid: null, received: null, lastFlip: null };
  }
  function randomData(size) {
    var d = [];
    for (var r = 0; r < size; r++) { d.push([]); for (var c = 0; c < size; c++) d[r].push(randInt(2)); }
    return d;
  }
  function dataOf(grid) { return grid.slice(0, -1).map(function (row) { return row.slice(0, -1); }); }

  /* ---------- potongan layout ---------- */
  function backBtn(action, label) {
    return '<button class="btn btn-sm" data-action="' + action + '">' + img('ic-back') + label + '</button>';
  }
  function homeLink() {
    return '<a class="btn btn-sm" href="index.html">' + img('ic-back') + 'Menu utama</a>';
  }
  function bitsToggle() {
    return '<button class="btn btn-sm' + (S.showBits ? ' is-on' : '') + '" data-action="toggle-bits" aria-pressed="' + S.showBits + '" title="Tampilkan nilai 1/0 di tiap kotak">Angka 1/0</button>';
  }
  function topbar(left, title, right) {
    return '<header class="topbar">' + left + '<div class="title">' + title + '</div>' + (right || '<span></span>') + '</header>';
  }
  function legendHTML() {
    return '<div class="legend">' +
      '<div class="lg-item"><span class="lg-chip">' + img('token-x') + '</span><b>X = 1</b></div>' +
      '<div class="lg-item"><span class="lg-chip">' + img('token-o') + '</span><b>O = 0</b></div>' +
      '<div class="lg-item"><span class="lg-chip par"></span><b>Kotak kuning = bit parity</b></div></div>';
  }

  /* ---------- layar ---------- */
  function menuScreen() {
    return topbar(homeLink(), '', UI.soundButton()) +
      '<section class="menu-hero panel">' +
      '<div class="mh-text">' +
      '<span class="eyebrow coral">Parity 2D</span>' +
      '<h1>Tic-Tac-Parity</h1>' +
      '<p class="lead">Data dikirim dalam bentuk papan tic-tac-toe. Di jalan, noise merusak sebagian kotak. Tugasmu: <b>temukan dan perbaiki</b>.</p>' +
      legendHTML() +
      '<div class="mh-actions">' +
      '<button class="btn btn-primary btn-lg" data-action="go-levels">' + img('ic-play') + 'Mulai Tantangan</button>' +
      '<button class="btn btn-lg" data-action="go-create">' + img('noise') + 'Buat Soal Sendiri</button>' +
      '<button class="btn btn-lg" data-action="go-howto">' + img('ic-help') + 'Cara Main</button>' +
      '</div>' +
      '<div class="mh-foot"><span class="score-line">' + img('star') + 'Bintang: <b>' + totalStars() + '/' + (LEVELS.length * 3) + '</b></span>' +
      '<button class="btn-text" data-action="reset-progress">' + (S.resetArmed ? 'Klik lagi untuk menghapus skor' : 'Pengunjung baru? Reset skor') + '</button></div>' +
      '</div>' +
      '<div class="mh-art"><span class="mh-blob coral" aria-hidden="true"></span>' + img('card-parity') +
      img('token-x', 'mfl a') + img('token-o', 'mfl b') + img('noise', 'mfl c') + img('star', 'mfl d') + '</div>' +
      '</section>';
  }

  function howtoScreen() {
    var orig = P.withParity([[1, 0, 1], [0, 1, 1], [1, 0, 0]]);
    var recv = P.flipCells(orig, [[1, 1]]);
    return topbar(backBtn('go-menu', 'Kembali'), 'Cara Main', '') +
      '<section class="howto">' +
      '<div class="panel howto-steps">' +
      '<ol class="steps">' +
      '<li><span class="no">1</span><div><b>X = 1, O = 0.</b> Papan ini sebenarnya data biner.</div></li>' +
      '<li><span class="no">2</span><div>Pengirim menambah <b>kotak kuning (bit parity)</b> di kanan dan bawah, dipisah garis putus-putus. Isinya diatur supaya jumlah X di <b>setiap baris dan kolom selalu genap</b>.</div></li>' +
      '<li><span class="no">3</span><div>Cari <b>baris yang ganjil</b> dan <b>kolom yang ganjil</b>. Kotak di perpotongannya yang rusak. Klik untuk membalik, lalu tekan <b>Cek Perbaikan</b>.</div></li>' +
      '<li><span class="no">4</span><div>Semua genap? Tekan <b>Data Aman</b>. Lebih dari 1 baris atau kolom ganjil? Tekan <b>Tak Bisa Diperbaiki</b>.</div></li>' +
      '</ol>' +
      '<button class="btn btn-primary btn-lg btn-block" data-action="go-levels">' + img('ic-play') + 'Siap, mulai!</button>' +
      '</div>' +
      '<div class="panel howto-ex"><p class="ex-cap">Contoh: Baris 2 dan Kolom 2 ganjil. Perpotongannya, kotak tengah, adalah yang rusak.</p>' +
      boardHTML(recv, { hints: true, reveal: [[1, 1]] }) + '</div>' +
      '</section>';
  }

  function levelsScreen() {
    var cards = LEVELS.map(function (L, i) {
      var st = S.progress[L.id] || 0;
      return '<button class="lvl' + (st ? ' done' : '') + '" data-action="start-level" data-i="' + i + '">' +
        '<span class="num">' + L.id + '</span>' +
        '<span class="lvl-info"><span class="t">' + L.title + '</span><span class="lvl-meta"><span class="sz">Data ' + L.size + '</span>' + stars(st) + '</span></span>' +
        '</button>';
    }).join('');
    return topbar(backBtn('go-menu', 'Kembali'), 'Pilih Level', '<span class="tb-score">' + img('star') + totalStars() + '/' + (LEVELS.length * 3) + '</span>') +
      '<p class="lvl-sub">Main berurutan dari level 1. Bintang berkurang kalau memakai petunjuk atau salah jawab.</p>' +
      '<div class="lvl-grid">' + cards + '</div>';
  }

  function playScreen() {
    var L = G.mode === 'level' ? LEVELS[G.levelIndex] : null;
    var title = L ? 'Level ' + L.id + '/' + LEVELS.length + '<small>' + L.title + '</small>' : 'Soal dari Teman<small>Kamu penerima</small>';
    var flippedCells = P.diff(G.current, G.received);
    var board, caption;

    if (G.done) {
      board = boardHTML(G.received, { hints: true, reveal: P.diff(G.received, G.original) });
      caption = 'Ini paket awal. Kotak bergaris merah = yang kena noise.';
    } else {
      board = boardHTML(G.current, { interactive: true, hints: G.hints, flipped: keySet(flippedCells), lastFlip: G.lastFlip });
      caption = 'Klik kotak untuk membalik X/O. Kotak bertitik ungu = sudah kamu balik.';
    }

    var side;
    if (!G.done) {
      side =
        '<div class="mission">' + img('magnifier') + '<p>' + (L ? L.story : 'Paket buatan temanmu sudah tiba. Apa yang terjadi di jalan?') + '</p></div>' +
        '<p class="task">Cari <b>baris</b> dan <b>kolom</b> yang ganjil, lalu pilih:</p>' +
        '<div class="actions">' +
        '<button class="btn btn-primary btn-block" data-action="check-fix" data-sfx="none">' + img('ic-check') + '<span class="txt">Cek Perbaikan<span class="sub">sudah membalik 1 kotak</span></span></button>' +
        '<button class="btn btn-mint btn-block" data-action="verdict-none" data-sfx="none">' + img('badge-ok') + '<span class="txt">Data Aman<span class="sub">semua genap</span></span></button>' +
        '<button class="btn btn-coral btn-block" data-action="verdict-unfix" data-sfx="none">' + img('ic-cross') + '<span class="txt">Tak Bisa Diperbaiki<span class="sub">error lebih dari 1</span></span></button>' +
        '</div>' +
        '<div class="tools">' +
        '<button class="btn btn-sm' + (G.hints ? ' is-on' : '') + '" data-action="toggle-hint">' + img('ic-bulb') + (G.hints ? 'Petunjuk aktif' : 'Petunjuk') + (G.forcedHints || G.hints ? '' : ' (−1 bintang)') + '</button>' +
        '<button class="btn btn-sm" data-action="reset-board"' + (flippedCells.length ? '' : ' disabled') + '>' + img('ic-retry') + 'Reset</button>' +
        (G.wrong > 0 ? '<button class="btn btn-sm" data-action="give-up" data-sfx="none">Lihat jawaban</button>' : '') +
        '</div>' +
        '<p class="stats">Kotak yang sudah kamu balik: <b>' + flippedCells.length + '</b></p>' +
        noteHTML(G.fb);
    } else {
      var nextLabel = G.mode === 'level' ? (G.levelIndex < LEVELS.length - 1 ? 'Level berikutnya' : 'Lihat hasil akhir') : 'Buat soal lagi';
      side =
        (G.mode === 'level' && !G.gaveUp ? '<div class="earned"><span>Kamu dapat</span>' + stars(G.earned) + '</div>' : '') +
        noteHTML(G.fb, G.mode === 'level' && LEVELS[G.levelIndex].lesson ? '<p class="lesson"><b>Ingat:</b> ' + LEVELS[G.levelIndex].lesson + '</p>' : '') +
        '<div class="actions">' +
        '<button class="btn btn-primary btn-lg btn-block" data-action="next">' + img('ic-play') + nextLabel + '</button>' +
        (G.mode === 'level' ? '<button class="btn btn-block" data-action="retry">' + img('ic-retry') + 'Ulangi level</button>' : '<button class="btn btn-block" data-action="go-menu">' + img('ic-back') + 'Menu game</button>') +
        '</div>';
    }

    var prog = L ? '<div class="segbar">' + LEVELS.map(function (x, i) {
      var st = S.progress[x.id] || 0;
      return '<i class="' + (i === G.levelIndex ? 'cur' : st ? 'ok' : '') + '"></i>';
    }).join('') + '</div>' : '';
    var intro = G.intro; G.intro = false;
    return topbar(backBtn(G.mode === 'level' ? 'go-levels' : 'go-menu', 'Kembali'), title + prog, bitsToggle()) +
      '<section class="play"><div class="panel board-panel' + (intro ? ' intro' : '') + '">' +
      (intro ? '<span class="strike" aria-hidden="true">' + img('noise') + '</span>' : '') +
      board + boardLegend() + '<p class="cap">' + caption + '</p></div>' +
      '<aside class="side machine"><div class="plate"><span class="rivet"></span><h3>Panel Detektif</h3><span class="count">' + (G.done ? 'selesai' : 'Salah: ' + G.wrong) + '</span><span class="rivet"></span></div>' +
      '<div class="mc-body side-body">' + side + '</div></aside></section>';
  }

  function stepper(active) {
    var names = ['Pengirim', 'Noise', 'Penerima'];
    return '<ol class="stepper">' + names.map(function (nm, i) {
      return '<li class="' + (i === active ? 'on' : (i < active ? 'past' : '')) + '"><b>' + (i + 1) + '</b>' + nm + '</li>';
    }).join('') + '</ol>';
  }

  function createScreen() {
    if (C.step === 'handoff') {
      return '<section class="handoff panel">' +
        '<div class="handoff-art">' + img('box') + '<span class="arrow"></span>' + img('noise') + '<span class="arrow"></span>' + img('deco-router') + '</div>' +
        '<h2>Paket sedang dikirim</h2>' +
        '<p class="muted">Serahkan perangkat ke <b>penerima</b>. Jangan kasih bocoran!</p>' +
        '<button class="btn btn-primary btn-lg" data-action="receiver-start">' + img('ic-play') + 'Saya penerima, mulai</button></section>';
    }
    var head = topbar(backBtn('go-menu', 'Kembali'), 'Buat Soal Sendiri', '');
    var diag = P.diagnose(C.grid);

    if (C.step === 'build') {
      var ok = diag.status === 'ok';
      var sizes = [3, 4, 5].map(function (s) {
        return '<button class="btn btn-sm' + (C.size === s ? ' is-on' : '') + '" data-action="size" data-size="' + s + '" aria-pressed="' + (C.size === s) + '">' + s + '×' + s + '</button>';
      }).join('');
      return head + stepper(0) + '<section class="play">' +
        '<div class="panel board-panel">' + boardHTML(C.grid, { interactive: true, hints: true, lastFlip: C.lastFlip }) + boardLegend() +
        '<p class="cap">Klik kotak untuk mengubah X/O.</p></div>' +
        '<aside class="panel side">' +
        '<div class="mission">' + img('box') + '<p><b>Kamu pengirim.</b> Susun data, lalu atur kotak kuning supaya setiap baris dan kolom punya jumlah X <b>genap</b>.</p></div>' +
        '<div class="field"><span class="field-lbl">Ukuran data</span><div class="seg-group">' + sizes + '</div></div>' +
        '<div class="field"><span class="field-lbl">Bantuan</span><div class="seg-group">' +
        '<button class="btn btn-sm" data-action="rand-data">Acak data</button>' +
        '<button class="btn btn-sm" data-action="clear-data">Kosongkan</button>' +
        '<button class="btn btn-sm" data-action="auto-parity">Isi parity otomatis</button></div></div>' +
        noteHTML(ok ? { type: 'ok', title: 'Parity sudah benar', msg: 'Semua baris dan kolom genap. Paket siap dikirim.' }
          : { type: 'bad', title: 'Belum siap dikirim', msg: describeOdd(C.grid) + ' Atur kotak kuningnya.' }) +
        '<button class="btn btn-primary btn-lg btn-block" data-action="send"' + (ok ? '' : ' disabled') + '>' + img('ic-play') + 'Kirim paket</button>' +
        '</aside></section>';
    }

    if (C.step === 'noise') {
      return head + stepper(1) + '<section class="play">' +
        '<div class="panel board-panel">' + boardHTML(C.grid, {}) + '<p class="cap">Paket asli yang dikirim.</p></div>' +
        '<aside class="panel side">' +
        '<div class="mission">' + img('noise') + '<p><b>Pilih gangguan</b> yang menyerang paket di perjalanan.</p></div>' +
        '<div class="actions">' +
        '<button class="btn btn-block opt" data-action="noise" data-kind="1"><span class="txt">Acak 1 kotak<span class="sub">bisa ditemukan dan diperbaiki</span></span></button>' +
        '<button class="btn btn-block opt" data-action="noise" data-kind="01"><span class="txt">Acak 0 atau 1 kotak<span class="sub">jebakan, bisa jadi paketnya aman</span></span></button>' +
        '<button class="btn btn-block opt" data-action="noise" data-kind="2"><span class="txt">Acak 2 kotak<span class="sub">mode sulit</span></span></button>' +
        '<button class="btn btn-primary btn-block opt" data-action="noise" data-kind="friend"><span class="txt">Teman jadi noise<span class="sub">rusak kotak secara manual</span></span></button>' +
        '</div>' +
        '<button class="btn btn-sm" data-action="back-build">' + img('ic-back') + 'Ubah data</button>' +
        '</aside></section>';
    }

    if (C.step === 'friend') {
      var fl = P.diff(C.friendGrid, C.grid);
      return head + stepper(1) + '<section class="play">' +
        '<div class="panel board-panel">' + boardHTML(C.friendGrid, { interactive: true, flipped: keySet(fl), lastFlip: C.lastFlip }) +
        '<p class="cap">Klik kotak untuk merusaknya. Klik lagi untuk batal.</p></div>' +
        '<aside class="panel side">' +
        '<div class="mission">' + img('noise') + '<p><b>Kamu noise.</b> Balik 1 kotak, 2 kalau mau jahil, atau tidak sama sekali untuk menjebak. Penerima dilarang mengintip.</p></div>' +
        '<p class="stats">Kotak dirusak: <b>' + fl.length + '</b></p>' +
        '<button class="btn btn-primary btn-lg btn-block" data-action="friend-done">' + img('ic-play') + 'Selesai, kirim</button>' +
        '<button class="btn btn-sm" data-action="back-noise">' + img('ic-back') + 'Pilih noise lain</button>' +
        '</aside></section>';
    }
    return head;
  }

  function endScreen() {
    var t = totalStars(), max = LEVELS.length * 3;
    var rank = t >= 27 ? 'Master Detektif Bit' : t >= 20 ? 'Detektif Senior' : t >= 12 ? 'Detektif Junior' : 'Detektif Magang';
    return topbar(backBtn('go-menu', 'Menu game'), 'Hasil Akhir', '') +
      '<section class="end panel">' +
      img('trophy', 'end-badge') +
      '<h2>' + rank + '</h2>' +
      '<p class="end-score">' + img('star') + '<b>' + t + '</b> / ' + max + ' bintang</p>' +
      '<div class="takeaway panel-flat"><h3>Yang sudah kamu pelajari</h3><ul>' +
      '<li><b>1 error</b>: bisa ditemukan dan diperbaiki, letaknya di perpotongan baris ganjil dan kolom ganjil.</li>' +
      '<li><b>2 error</b>: terdeteksi tapi tidak bisa diperbaiki. Penerima minta kirim ulang.</li>' +
      '<li><b>4 error berbentuk persegi</b>: lolos tanpa terdeteksi. Ini batas parity 2D.</li>' +
      '<li>Bit parity juga bisa rusak, dan tetap ketemu dengan cara yang sama.</li>' +
      '</ul></div>' +
      '<div class="end-actions">' +
      '<button class="btn btn-primary btn-lg" data-action="go-create">' + img('noise') + 'Tantang teman</button>' +
      '<a class="btn btn-lg" href="checksum.html">' + img('ic-play') + 'Coba Checkpoint Kurir</a>' +
      '</div></section>';
  }

  function render() {
    var h;
    switch (S.screen) {
      case 'howto': h = howtoScreen(); break;
      case 'levels': h = levelsScreen(); break;
      case 'play': h = playScreen(); break;
      case 'create': h = createScreen(); break;
      case 'end': h = endScreen(); break;
      default: h = menuScreen();
    }
    app.innerHTML = h;
    var sk = S.screen + (S.screen === 'play' && G ? ':' + G.id : '') + (S.screen === 'create' && C ? ':' + C.step + C.size : '');
    if (sk !== lastScreenKey) { lastScreenKey = sk; UI.screenIn(app); }
  }
  var lastScreenKey = null, gameSeq = 0;
  function go(screen) { S.screen = screen; S.resetArmed = false; render(); window.scrollTo(0, 0); }

  /* ---------- event ---------- */
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    var a = el.dataset.action;
    switch (a) {
      case 'go-menu': go('menu'); return;
      case 'go-levels': go('levels'); return;
      case 'go-howto': go('howto'); return;
      case 'go-create': newCreate(3); go('create'); return;
      case 'start-level': startLevel(+el.dataset.i); window.scrollTo(0, 0); return;
      case 'toggle-bits': S.showBits = !S.showBits; break;
      case 'reset-progress':
        if (S.resetArmed) { S.progress = {}; saveProgress(); S.resetArmed = false; }
        else {
          S.resetArmed = true;
          setTimeout(function () { if (S.resetArmed) { S.resetArmed = false; if (S.screen === 'menu') render(); } }, 3000);
        }
        break;
      case 'cell': {
        var r = +el.dataset.r, c = +el.dataset.c, k = key(r, c);
        var nv = null;
        if (S.screen === 'play' && G && !G.done) { G.current[r][c] ^= 1; G.lastFlip = k; G.fb = null; nv = G.current[r][c]; }
        else if (S.screen === 'create' && C.step === 'build') { C.grid[r][c] ^= 1; C.lastFlip = k; nv = C.grid[r][c]; }
        else if (S.screen === 'create' && C.step === 'friend') { C.friendGrid[r][c] ^= 1; C.lastFlip = k; nv = C.friendGrid[r][c]; UI.play('zap'); }
        if (nv !== null && !(S.screen === 'create' && C.step === 'friend')) UI.play('flip', nv ? 1.15 : 0.85);
        break;
      }
      case 'check-fix': submit('fix'); return;
      case 'verdict-none': submit('none'); return;
      case 'verdict-unfix': submit('unfix'); return;
      case 'toggle-hint':
        G.hints = !G.hints;
        if (G.hints && !G.forcedHints) G.hintUsed = true;
        G.lastFlip = null;
        break;
      case 'reset-board': G.current = P.clone(G.received); G.fb = null; G.lastFlip = null; break;
      case 'give-up': G.done = true; G.gaveUp = true; G.fb = answerFeedback(); UI.play('soft'); break;
      case 'retry': startLevel(G.levelIndex); return;
      case 'next':
        if (G.mode === 'level') {
          if (G.levelIndex < LEVELS.length - 1) { startLevel(G.levelIndex + 1); window.scrollTo(0, 0); return; }
          UI.play('fanfare'); go('end'); return;
        }
        newCreate(C ? C.size : 3); go('create'); return;
      case 'size': newCreate(+el.dataset.size); break;
      case 'rand-data': C.grid = P.withParity(randomData(C.size)); C.lastFlip = null; break;
      case 'clear-data': newCreate(C.size); break;
      case 'auto-parity': C.grid = P.withParity(dataOf(C.grid)); C.lastFlip = null; break;
      case 'send': if (P.diagnose(C.grid).status === 'ok') { C.step = 'noise'; C.lastFlip = null; } break;
      case 'back-build': C.step = 'build'; break;
      case 'back-noise': C.step = 'noise'; break;
      case 'noise': {
        var kind = el.dataset.kind;
        if (kind === 'friend') { C.friendGrid = P.clone(C.grid); C.step = 'friend'; C.lastFlip = null; break; }
        var count = kind === '1' ? 1 : kind === '2' ? 2 : randInt(2);
        C.received = P.flipCells(C.grid, pickCells(C.grid.length, C.grid[0].length, count));
        UI.play('zap');
        C.step = 'handoff';
        break;
      }
      case 'friend-done': C.received = P.clone(C.friendGrid); C.step = 'handoff'; break;
      case 'receiver-start':
        G = newGame(P.clone(C.grid), P.clone(C.received), { mode: 'custom' });
        go('play'); return;
      default: return;
    }
    render();
  });

  function crosshair(r, c) {
    var cells = app.querySelectorAll('.cells .cell');
    cells.forEach(function (el) {
      var on = el.dataset.r !== undefined && (r !== null) && (+el.dataset.r === r || +el.dataset.c === c);
      el.classList.toggle('aim', on);
    });
  }
  app.addEventListener('mouseover', function (e) {
    var el = e.target.closest('.cell.click');
    if (el) crosshair(+el.dataset.r, +el.dataset.c);
  });
  app.addEventListener('mouseout', function (e) {
    if (e.target.closest('.cells') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.cells'))) crosshair(null, null);
  });

  render();
})();
