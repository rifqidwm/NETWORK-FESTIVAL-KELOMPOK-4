/* Checkpoint Kurir: pabrik checksum.
   Misi 1 (Pabrik Pengirim): jumlahkan word biner, putar balik carry, balik semua bit = checksum.
   Misi 2 (Gerbang Penerima): jumlahkan semua word + checksum. 1111 → dibalik 0000 → TERIMA. */
(function () {
  'use strict';
  var K = window.Checksum;
  var app = document.getElementById('app');
  var BOARD_KEY = 'ck-board-v2';
  var TIME = 40; // detik per paket di Misi 2
  var IMG = 'assets/img/';
  var ORIGINS = ['Server Surabaya', 'Data Center Jakarta', 'Kampus ITS', 'Router Malang', 'Cloud Singapura', 'Satelit Nusantara', 'Server Bandung', 'Server Makassar'];
  var BITVAL = [8, 4, 2, 1];

  function loadBoard() { try { var b = JSON.parse(localStorage.getItem(BOARD_KEY)); return Array.isArray(b) ? b : []; } catch (e) { return []; } }
  function saveBoard() { try { localStorage.setItem(BOARD_KEY, JSON.stringify(S.board)); } catch (e) { /* abaikan */ } }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function randInt(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
  function img(name, cls, alt) { return '<img src="' + IMG + name + '.webp" alt="' + (alt || '') + '"' + (cls ? ' class="' + cls + '"' : '') + ' draggable="false">'; }
  var bin = K.bin;

  var S = { screen: 'menu', mode: 'normal', board: loadBoard(), resetArmed: false };
  var R = null, tick = null, shiftSeq = 0;

  /* =========================================================
     Mesin Penjumlah
     ========================================================= */
  function newMachine() { return { acc: null, used: [], log: [], pending: null, last: null, wrapAnim: false }; }

  function machineAdd(M, k, v) {
    if (M.pending || M.used.indexOf(k) !== -1) return null;
    M.used.push(k);
    M.wrapAnim = false;
    if (M.acc === null) { M.acc = v; M.last = { first: true, b: v }; return 'first'; }
    var st = K.addStep(M.acc, v);
    M.last = st;
    if (st.overflow) { M.pending = st; return 'carry'; }
    M.acc = st.low; M.log.push(st);
    return 'add';
  }
  function machineWrap(M) {
    if (!M.pending) return false;
    M.acc = M.pending.result; M.log.push(M.pending); M.pending = null; M.wrapAnim = true;
    return true;
  }

  function bitRow(v, cls, hlMask) {
    return BITVAL.map(function (b) {
      return '<span class="b' + ((v & b) ? ' one' : '') + (hlMask && (hlMask & b) ? ' hl' : '') + (cls ? ' ' + cls : '') + '">' + ((v & b) ? 1 : 0) + '</span>';
    }).join('');
  }

  // lembar hitungan: penjumlahan biner bersusun untuk 1 langkah
  function sheetHTML(st, pending) {
    if (!st) return '';
    if (st.first) return '<div class="sheet first"><span>Word pertama masuk:</span><span class="bits">' + bitRow(st.b) + '</span></div>';
    function row(sign, ovf, v, cls, extra) {
      return '<div class="srow ' + (cls || '') + '"><span class="sg">' + sign + '</span><span class="ov' + (ovf === '1' ? ' on' : '') + '">' + ovf + '</span>' + (extra || bitRow(v)) + '</div>';
    }
    var carries = '<div class="srow carry"><span class="sg"></span><span class="ov"></span>' +
      [3, 2, 1, 0].map(function (i) { return '<span class="b c">' + (st.carryRow[i] ? '1' : '') + '</span>'; }).join('') + '</div>';
    var h = '<div class="sheet">' + carries + row('', '', st.a) + row('+', '', st.b) + '<div class="sline"></div>' +
      row('', st.overflow ? '1' : '', st.low, 'sum' + (st.overflow ? ' has-ovf' : ''));
    if (st.overflow && !pending) {
      h += row('↻', '', 0, 'wrap', '<span class="b"></span><span class="b"></span><span class="b"></span><span class="b one">1</span>') +
        '<div class="sline"></div>' + row('=', '', st.result, 'final');
    }
    return h + '</div>';
  }

  function lampBay(M) {
    var v = M.acc === null ? 0 : M.acc;
    var lamps = BITVAL.map(function (b, i) {
      var on = M.acc !== null && (v & b);
      return '<div class="bay-lamp' + (on ? ' on' : '') + '" style="grid-column:' + (i + 2) + '">' + img(on ? 'lamp-on' : 'lamp-off') + '<small>' + b + '</small></div>';
    }).join('');
    var ovf = M.pending
      ? '<button class="carry-btn" data-action="wrap" aria-label="Putar balik carry ke bit paling kanan"><b>1</b><small>carry</small></button>'
      : '<div class="ovf-slot"><small>16</small></div>';
    return '<div class="bay' + (M.pending ? ' pending' : '') + '">' +
      '<svg class="pipe" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M10 46 V12 H90 V46" vector-effect="non-scaling-stroke"/></svg>' +
      '<span class="pipe-label">pipa carry: dari kiri diputar ke kanan</span>' +
      '<div class="bay-ovf" style="grid-column:1">' + ovf + '</div>' + lamps +
      (M.wrapAnim ? '<i class="carry-token">+1</i>' : '') + '</div>';
  }

  function machineHTML(M, total, role) {
    var done = M.used.length === total && !M.pending;
    var hint = M.used.length === 0 ? 'Klik <b>word pertama</b> di paket untuk memasukkannya ke mesin.'
      : M.pending ? '<b>Ada carry keluar dari bit paling kiri!</b> Klik tombol <b>carry</b> untuk mengalirkannya lewat pipa ke bit paling kanan.'
        : !done ? 'Klik <b>word berikutnya</b>.'
          : role === 'sender' ? 'Semua word sudah dijumlahkan. Lanjut ke Mesin Pembalik.'
            : 'Semua word dan checksum sudah masuk. Lihat hasilnya, lalu putuskan.';
    var showLast = M.last && !M.last.first && !M.pending && !done;
    var log = M.log.slice(0, M.log.length - (showLast ? 1 : 0)).map(function (st) {
      return '<li><span class="mono">' + bin(st.a) + ' + ' + bin(st.b) + ' = ' + (st.overflow ? '<i>1</i>' : '') + bin(st.low) + (st.overflow ? ' ↻ ' + bin(st.result) : '') + '</span></li>';
    }).join('');
    var result = '';
    if (done && role === 'receiver') {
      var inv = K.complement(M.acc);
      result = '<div class="mc-result"><div><small>Jumlah semua</small><span class="bits">' + bitRow(M.acc) + '</span></div>' +
        '<span class="arrow-r" aria-hidden="true"></span>' +
        '<div><small>Dibalik</small><span class="bits inv">' + bitRow(inv) + '</span></div></div>' +
        '<p class="mc-rule">Aturan: hasil dibalik <b>0000</b> = paket utuh.</p>';
    }
    if (done && role === 'sender') {
      result = '<button class="btn btn-primary btn-block" data-action="to-flip">' + img('ic-play') + 'Lanjut ke Mesin Pembalik</button>';
    }
    var wrapNow = M.wrapAnim; M.wrapAnim = false; // animasi sekali jalan
    var bay = lampBay({ acc: M.acc, pending: M.pending, wrapAnim: wrapNow });
    return '<div class="machine">' +
      '<div class="plate"><span class="rivet"></span><h3>Mesin Penjumlah</h3><span class="count">' + M.used.length + '/' + total + ' word</span><span class="rivet"></span></div>' +
      '<div class="mc-body">' +
      '<p class="mc-hint' + (M.pending ? ' alert' : '') + '">' + hint + '</p>' +
      bay +
      '<p class="mc-acc">' + (done ? 'Hasil penjumlahan' : 'Jumlah sementara') + ': <b class="mono">' + (M.acc === null ? '----' : bin(M.acc)) + '</b></p>' +
      (done ? result : sheetHTML(M.last, !!M.pending)) +
      (log ? '<ol class="mc-log">' + log + '</ol>' : '') +
      (M.used.length && role === 'receiver' ? '<button class="btn btn-sm mc-reset" data-action="m-reset">' + img('ic-retry') + 'Ulang hitungan</button>' : '') +
      '</div></div>';
  }

  /* =========================================================
     Paket
     ========================================================= */
  function sticker(k, label, v, opt) {
    opt = opt || {};
    var cls = 'sticker' + (opt.ck ? ' ck' : '') + (opt.clickable ? '' : ' static') + (opt.used ? ' used' : '') + (opt.empty ? ' empty' : '') + (opt.fresh ? ' fresh' : '');
    var body = opt.empty ? '<b class="mono">????</b><em>belum ada</em>' : '<b class="mono">' + bin(v) + '</b><em>(' + v + ')</em>';
    return '<button class="' + cls + '"' + (opt.clickable ? ' data-action="add" data-k="' + k + '"' : ' tabindex="-1"') + ' aria-label="' + label + ' ' + (opt.empty ? 'kosong' : bin(v)) + '">' +
      '<small>' + label + '</small>' + body + '</button>';
  }

  function parcelHTML(p, o) {
    o = o || {};
    var M = o.machine;
    var segs = p.data.map(function (v, i) {
      return sticker(String(i), 'Word ' + (i + 1), v, { clickable: o.clickData, used: M && M.used.indexOf(String(i)) !== -1 });
    }).join('');
    var ck = sticker('ck', 'CHECKSUM', p.ck, { ck: true, clickable: o.clickCk, used: M && M.used.indexOf('ck') !== -1, empty: o.ckEmpty, fresh: o.ckFresh });
    return '<div class="parcel' + (o.enter ? ' enter' : '') + '">' +
      '<span class="tape"></span>' +
      '<div class="parcel-head"><span>' + o.title + '</span><span>' + o.sub + '</span></div>' +
      '<div class="stickers">' + segs + '<span class="ck-sep"></span>' + ck + '</div>' +
      '<div class="stamp s-ok">DITERIMA</div><div class="stamp s-no">DITOLAK</div><div class="stamp s-late">TELAT</div>' +
      '</div>';
  }

  /* =========================================================
     Sesi
     ========================================================= */
  function startRun(withSender) {
    var packets = K.buildShift(Math.random).map(function (p) {
      p.no = randInt(1000, 9999);
      p.from = ORIGINS[randInt(0, ORIGINS.length - 1)];
      return p;
    });
    R = {
      id: ++shiftSeq, mode: S.mode, packets: packets, idx: 0, score: 0, results: [], timeLeft: TIME,
      phase: 'play', machine: newMachine(), fresh: true, saved: false, sender: null
    };
    if (withSender) {
      var task = K.makeSenderTask(Math.random);
      R.sender = { task: task, step: 'sum', machine: newMachine(), out: K.bits(task.sum), tries: 0, done: false, ckFresh: false, fb: null, no: randInt(1000, 9999) };
      S.screen = 'sender';
    } else {
      S.screen = 'play';
    }
    render(); window.scrollTo(0, 0);
    if (!withSender) startTimer();
  }

  function beginReceiver() {
    // paket pertama Misi 2 = paket buatan pemain sendiri (utuh)
    if (R.sender && R.sender.done) {
      var t = R.sender.task;
      R.packets[0] = { type: 'ok', original: { data: t.data.slice(), ck: t.ck }, received: { data: t.data.slice(), ck: t.ck }, changes: [], valid: true, tampered: false, expected: 'accept', twist: false, no: R.sender.no, from: 'pabrikmu', mine: true };
    }
    R.idx = 0; R.timeLeft = TIME; R.phase = 'play'; R.machine = newMachine(); R.fresh = true;
    S.screen = 'play';
    render(); window.scrollTo(0, 0);
    startTimer();
  }

  function startTimer() {
    stopTimer();
    var last = performance.now();
    tick = setInterval(function () {
      if (!R || R.phase !== 'play' || S.screen !== 'play') return;
      var now = performance.now();
      var before = Math.ceil(R.timeLeft);
      R.timeLeft = Math.max(0, R.timeLeft - (now - last) / 1000);
      last = now;
      var after = Math.ceil(R.timeLeft);
      if (after < before && after <= 5 && after > 0) UI.play('tick');
      updateTimer();
      if (R.timeLeft <= 0) decide('timeout');
    }, 100);
  }
  function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }
  function updateTimer() {
    var f = document.getElementById('tfill'), t = document.getElementById('ttext');
    if (!f || !R) return;
    f.style.width = (R.timeLeft / TIME * 100) + '%';
    f.classList.toggle('low', R.timeLeft <= 8);
    t.textContent = Math.ceil(R.timeLeft) + ' detik';
  }

  function decide(d) {
    if (!R || R.phase !== 'play') return;
    stopTimer();
    R.phase = 'exit';
    var run = R, p = R.packets[R.idx], j = K.judge(p, d), pts = 0;
    if (j.correct) { pts = 100 + Math.round(R.timeLeft) * 3; if (R.mode === 'jago') pts *= 2; }
    R.score += pts;
    UI.play(d === 'timeout' ? 'timeout' : 'stamp');
    R.results.push({ code: j.code, correct: j.correct, twist: p.twist, pts: pts, decision: d });
    var box = document.querySelector('.parcel');
    if (box) {
      box.classList.add(d === 'accept' ? 'stamped-ok' : d === 'reject' ? 'stamped-no' : 'stamped-late');
      setTimeout(function () { box.classList.add(d === 'accept' ? 'exit-right' : 'exit-down'); }, 450);
    }
    document.querySelectorAll('.exit-btn').forEach(function (b) { b.disabled = true; });
    var sc = document.getElementById('score');
    if (sc) sc.textContent = R.score;
    setTimeout(function () {
      if (R !== run || S.screen !== 'play') return;
      R.phase = 'feedback';
      showFeedback(p, j, pts);
    }, 950);
  }

  function nextPacket() {
    if (!R || R.phase !== 'feedback') return;
    R.idx++;
    if (R.idx >= R.packets.length) { R.phase = 'done'; S.screen = 'end'; UI.play('fanfare'); render(); window.scrollTo(0, 0); return; }
    R.timeLeft = TIME; R.phase = 'play'; R.machine = newMachine(); R.fresh = true;
    render();
    startTimer();
  }

  function quit() { stopTimer(); R = null; }

  /* =========================================================
     Penjelasan setelah memutuskan
     ========================================================= */
  function bitName(k) { return 'bit nilai ' + BITVAL[3 - k]; }
  function changeText(p) {
    var c = p.changes;
    if (!c.length) return '';
    if (p.type === 'flip') return 'Noise membalik <b>' + bitName(c[0].bit) + '</b> di word ke-' + (c[0].index + 1) + ': <b class="mono">' + bin(c[0].from) + ' → ' + bin(c[0].to) + '</b>.';
    if (p.type === 'cksum') return 'Noise membalik <b>' + bitName(c[0].bit) + '</b> di <b>checksum</b>: <b class="mono">' + bin(c[0].from) + ' → ' + bin(c[0].to) + '</b>.';
    if (p.type === 'swap') return 'Word ke-' + (c[0].i + 1) + ' dan ke-' + (c[0].j + 1) + ' <b>tertukar posisi</b>. Penjumlahan tidak peduli urutan, jadi hasilnya tetap 1111.';
    if (p.type === 'compensate') return 'Noise membalik <b>' + bitName(c[0].bit) + '</b> di dua word sekaligus: word ke-' + (c[0].index + 1) + ' jadi 1, word ke-' + (c[1].index + 1) + ' jadi 0. Keduanya <b>saling menutupi</b>, jadi jumlahnya tetap.';
    return '';
  }
  function highlights(p) {
    var hl = {};
    p.changes.forEach(function (c) {
      if (c.kind === 'data') hl[c.index] = (hl[c.index] || 0) | BITVAL[3 - c.bit];
      if (c.kind === 'checksum') hl.ck = BITVAL[3 - c.bit];
      if (c.kind === 'swap') { hl[c.i] = 15; hl[c.j] = 15; }
    });
    return hl;
  }
  function stripBin(pk, hl) {
    hl = hl || {};
    var h = '<div class="bstrip">';
    pk.data.forEach(function (v, i) { h += '<span class="bw">' + bitRow(v, '', hl[i]) + '</span>'; });
    return h + '<span class="bsep"></span><span class="bw ck">' + bitRow(pk.ck, '', hl.ck) + '</span></div>';
  }

  var FB = {
    'ok-accept': ['ok', 'ic-check', 'Benar, paket utuh!'],
    'caught': ['ok', 'ic-check', 'Benar, paket rusak tertangkap!'],
    'twist-accept': ['twist', 'badge-twist', 'Benar sesuai aturan, tapi ada plot twist!'],
    'missed': ['bad', 'ic-cross', 'Kebobolan! Paket rusak kamu terima'],
    'false-alarm': ['bad', 'ic-cross', 'Salah, paketnya utuh'],
    'twist-reject': ['bad', 'badge-twist', 'Instingmu tajam, tapi salah prosedur'],
    'timeout': ['bad', 'stopwatch', 'Waktu habis!']
  };

  function showFeedback(p, j, pts) {
    var f = FB[j.code];
    if (j.code !== 'timeout') UI.play(j.code === 'twist-accept' ? 'twist' : j.correct ? 'correct' : 'wrong');
    var words = p.received.data.concat([p.received.ck]);
    var total = K.onesSum(words), inv = K.complement(total), ok = inv === 0;
    var ct = changeText(p), body;
    switch (j.code) {
      case 'ok-accept': body = 'Hasil dibalik <b>0000</b>, berarti tidak ada bit yang berubah.' + (p.mine ? ' Ini paket buatanmu sendiri dari Misi 1!' : ''); break;
      case 'caught': body = 'Hasil dibalik bukan 0000, jadi pasti ada bit yang berubah. ' + ct; break;
      case 'twist-accept': body = 'Hasil dibalik memang 0000, jadi menurut checksum paket ini sah. Padahal paket ini <b>sudah berubah</b>. ' + ct; break;
      case 'missed': body = 'Hasil dibalik bukan 0000, jadi harusnya ditolak. ' + ct; break;
      case 'false-alarm': body = 'Hasil dibalik 0000 dan paket ini memang tidak berubah sama sekali. Harusnya diterima.'; break;
      case 'twist-reject': body = 'Hasil dibalik 0000, jadi menurut aturan checksum paket ini harus diterima. Paket ini memang sudah berubah, tapi checksum tidak bisa melihatnya. ' + ct; break;
      default: body = 'Jawaban yang benar: <b>' + (p.expected === 'accept' ? 'TERIMA' : 'TOLAK') + '</b>. ' + ct;
    }
    var cmp = p.tampered ? '<div class="cmp"><div><small>Dikirim</small>' + stripBin(p.original) + '</div><div><small>Diterima</small>' + stripBin(p.received, highlights(p)) + '</div></div>' : '';
    var calc = '<div class="calc"><small>Hitungan penerima</small>' +
      '<div class="mono calc-line">' + words.map(bin).join(' + ') + '</div>' +
      '<div class="calc-line">= <b class="mono">' + bin(total) + '</b> <span class="muted">(carry sudah diputar balik)</span></div>' +
      '<div class="calc-line">dibalik = <b class="mono">' + bin(inv) + '</b> → <span class="' + (ok ? 'v-ok' : 'v-bad') + '">' + (ok ? 'utuh, TERIMA' : 'rusak, TOLAK') + '</span></div></div>';
    var lesson = p.twist ? '<p class="lesson"><b>Kelemahan checksum:</b> checksum hanya menjumlahkan. Urutan yang tertukar, atau bit yang terbalik berlawanan arah di posisi yang sama, tidak mengubah jumlah, jadi lolos.</p>' : '';
    var last = R.idx === R.packets.length - 1;
    document.getElementById('overlay').innerHTML =
      '<div class="modal ' + f[0] + '" role="dialog" aria-modal="true" aria-labelledby="mtitle">' +
      '<div class="m-head">' + img(f[1], 'm-icon') + '<h2 id="mtitle">' + f[2] + '</h2><span class="pts">+' + pts + ' poin</span></div>' +
      '<p>' + body + '</p>' + cmp + calc + lesson +
      '<button class="btn btn-primary btn-lg btn-block" data-action="next">' + img('ic-play') + (last ? 'Lihat hasil' : 'Paket berikutnya') + '</button></div>';
    var btn = document.querySelector('[data-action="next"]');
    if (btn) btn.focus();
  }

  /* =========================================================
     Layout bersama
     ========================================================= */
  function topbar(left, title, right) { return '<header class="topbar">' + left + '<div class="title">' + title + '</div>' + (right || '<span></span>') + '</header>'; }
  function backBtn(action, label) { return '<button class="btn btn-sm" data-action="' + action + '">' + img('ic-back') + label + '</button>'; }
  function homeLink() { return '<a class="btn btn-sm" href="index.html">' + img('ic-back') + 'Menu utama</a>'; }

  function factoryLine(active) {
    var st = [['box', 'Gudang Data', 'data dipecah jadi word'], ['deco-gear', 'Mesin Penjumlah', 'jumlahkan + putar carry'], ['noise', 'Mesin Pembalik', 'balik semua bit'], ['deco-router', 'Pintu Kirim', 'tempel checksum']];
    return '<ol class="fline">' + st.map(function (s, i) {
      return '<li class="' + (i === active ? 'on' : i < active ? 'past' : '') + '">' + img(s[0]) + '<span><b>' + (i + 1) + '. ' + s[1] + '</b><small>' + s[2] + '</small></span></li>';
    }).join('') + '</ol>';
  }

  /* =========================================================
     Layar
     ========================================================= */
  function menuScreen() {
    var best = S.board.length ? S.board[0] : null;
    return topbar(homeLink(), '', UI.soundButton()) +
      '<section class="menu-hero panel">' +
      '<div class="mh-text">' +
      '<span class="eyebrow butter">Internet Checksum</span>' +
      '<h1>Checkpoint Kurir</h1>' +
      '<p class="lead">Kelola pabrik paket data. Di Misi 1 kamu <b>membuat checksum</b>, di Misi 2 kamu <b>memeriksa paket</b> yang datang. Hati-hati, ada paket licik!</p>' +
      '<div class="route" aria-label="Alur permainan">' +
      '<div class="route-node">' + img('box') + '<b>Misi 1</b><small>Pabrik Pengirim</small></div><span class="route-link"></span>' +
      '<div class="route-node">' + img('noise') + '<b>Jaringan</b><small>noise membalik bit</small></div><span class="route-link"></span>' +
      '<div class="route-node">' + img('deco-router') + '<b>Misi 2</b><small>Gerbang Penerima</small></div></div>' +
      '<div class="mode-pick" role="radiogroup" aria-label="Pilih mode Misi 2">' +
      '<button class="mode' + (S.mode === 'normal' ? ' on' : '') + '" role="radio" aria-checked="' + (S.mode === 'normal') + '" data-action="mode" data-mode="normal">' + img('deco-gear') + '<span><b>Normal</b><small>dibantu Mesin Penjumlah</small></span></button>' +
      '<button class="mode' + (S.mode === 'jago' ? ' on' : '') + '" role="radio" aria-checked="' + (S.mode === 'jago') + '" data-action="mode" data-mode="jago">' + img('noise') + '<span><b>Jago</b><small>hitung sendiri, poin ×2</small></span></button>' +
      '</div>' +
      '<div class="mh-actions trio">' +
      '<button class="btn btn-primary btn-lg" data-action="start-full">' + img('ic-play') + 'Mulai dari Misi 1</button>' +
      '<button class="btn" data-action="start-receiver">' + img('deco-router') + 'Misi 2 saja</button>' +
      '<button class="btn" data-action="go-howto">' + img('ic-help') + 'Cara Main</button>' +
      '<button class="btn" data-action="go-board">' + img('trophy') + 'Peringkat</button>' +
      '</div>' +
      (best ? '<p class="best">' + img('trophy') + 'Skor tertinggi: <b>' + best.score + '</b> oleh ' + esc(best.name) + '</p>' : '') +
      '</div>' +
      '<div class="mh-art"><span class="mh-blob butter" aria-hidden="true"></span>' + img('card-checksum') +
      img('box', 'mfl a') + img('deco-gear', 'mfl b') + img('lamp-on', 'mfl c') + img('noise', 'mfl d') + '</div>' +
      '</section>';
  }

  function howtoScreen() {
    var s1 = K.addStep(6, 11), s2 = K.addStep(s1.result, 5);
    return topbar(backBtn('go-menu', 'Kembali'), 'Cara Kerja Checksum', '') +
      '<section class="howto">' +
      '<div class="panel">' +
      '<ol class="steps">' +
      '<li><span class="no">1</span><div><b>Pecah data jadi word.</b> Pengirim memotong data jadi potongan sama panjang. Di internet tiap word 16 bit, di game ini 4 bit.</div></li>' +
      '<li><span class="no">2</span><div><b>Jumlahkan semua word secara biner.</b> Kalau ada <b>carry keluar</b> dari bit paling kiri, carry itu <b>diputar balik</b> lewat pipa dan ditambahkan ke bit paling kanan.</div></li>' +
      '<li><span class="no">3</span><div><b>Balik semua bit</b> hasil penjumlahan (1 jadi 0, 0 jadi 1). Itulah <b>checksum</b>, yang ditempel di paket.</div></li>' +
      '<li><span class="no">4</span><div><b>Penerima</b> menjumlahkan semua word plus checksum. Hasilnya <b>1111</b>, lalu dibalik jadi <b>0000</b>: paket utuh. Hasil lain berarti ada bit yang berubah, paket dibuang.</div></li>' +
      '</ol>' +
      '<div class="mh-actions split">' +
      '<button class="btn btn-primary btn-lg" data-action="start-full">' + img('ic-play') + 'Coba Misi 1</button>' +
      '</div></div>' +
      '<div class="panel example">' +
      '<h3>Contoh: data 0110, 1011, 0101</h3>' +
      '<p class="ex-cap">Langkah 2a: 0110 + 1011, ada carry keluar</p>' + sheetHTML(s1, false) +
      '<p class="ex-cap">Langkah 2b: tambah word ketiga</p>' + sheetHTML(s2, false) +
      '<div class="ex-flip"><div><small>Jumlah</small><span class="bits">' + bitRow(s2.result) + '</span></div><span class="arrow-r"></span><div><small>Dibalik = checksum</small><span class="bits inv">' + bitRow(K.complement(s2.result)) + '</span></div></div>' +
      '<p class="ex-check">Penerima: 0110 + 1011 + 0101 + <b>1000</b> = <b>1111</b> → dibalik <b>0000</b>, utuh.</p>' +
      '</div></section>';
  }

  function senderScreen() {
    var sd = R.sender, t = sd.task, active = sd.step === 'sum' ? 1 : sd.step === 'flip' ? 2 : 3;
    var p = { data: t.data, ck: t.ck };
    var station;
    if (sd.step === 'sum') station = machineHTML(sd.machine, t.data.length, 'sender');
    else if (sd.step === 'flip') station = flipperHTML(sd);
    else station = '<div class="machine"><div class="plate"><span class="rivet"></span><h3>Pintu Kirim</h3><span class="count">siap</span><span class="rivet"></span></div><div class="mc-body">' +
      '<div class="note ok">' + img('badge-ok') + '<div><h3>Checksum jadi: <span class="mono">' + bin(t.ck) + '</span></h3><p>Checksum sudah ditempel di paket. Paket siap dikirim lewat jaringan.' + (sd.tries ? '' : ' Sempurna di percobaan pertama, <b>+300 poin</b>.') + '</p></div></div>' +
      '<button class="btn btn-primary btn-lg btn-block" data-action="send">' + img('ic-play') + 'Kirim paket</button></div></div>';
    var parcel = parcelHTML(p, {
      enter: R.fresh, machine: sd.machine, clickData: sd.step === 'sum', clickCk: false,
      ckEmpty: sd.step !== 'ready', ckFresh: sd.ckFresh, title: 'Paket #' + sd.no, sub: 'dari pabrikmu'
    });
    R.fresh = false; sd.ckFresh = false;
    return topbar(backBtn('quit', 'Keluar'), 'Misi 1<small>Pabrik Pengirim</small>', '<span class="tb-score">Skor <b>' + R.score + '</b></span>') +
      factoryLine(active) +
      '<section class="play">' +
      '<div class="panel floor">' +
      '<div class="floor-head"><h2>Gudang Data</h2><p class="muted">Pesanmu sudah dipecah jadi <b>3 word</b> berukuran 4 bit. Checksum masih kosong.</p></div>' +
      '<div class="parcel-area">' + parcel + '</div><div class="belt"><span></span></div>' +
      '</div>' +
      '<aside class="station">' + station + '</aside>' +
      '</section>';
  }

  function flipperHTML(sd) {
    var sum = sd.task.sum, outV = sd.out.reduce(function (a, b, i) { return a | (b ? BITVAL[i] : 0); }, 0);
    var tiles = sd.out.map(function (b, i) {
      var changed = b !== K.bits(sum)[i];
      return '<button class="fbit' + (b ? ' one' : '') + (changed ? ' changed' : '') + '" data-action="fbit" data-i="' + i + '" aria-label="Bit nilai ' + BITVAL[i] + ', sekarang ' + b + '"><b>' + b + '</b><small>' + BITVAL[i] + '</small></button>';
    }).join('');
    return '<div class="machine">' +
      '<div class="plate"><span class="rivet"></span><h3>Mesin Pembalik</h3><span class="count">langkah 3</span><span class="rivet"></span></div>' +
      '<div class="mc-body">' +
      '<p class="mc-hint">Hasil penjumlahan masuk ke mesin. <b>Klik setiap bit</b> supaya 1 jadi 0 dan 0 jadi 1.</p>' +
      '<div class="flip-in"><small>Masuk (jumlah)</small><span class="bits">' + bitRow(sum) + '</span></div>' +
      '<div class="flip-arrow" aria-hidden="true"></div>' +
      '<div class="flip-row">' + tiles + '</div>' +
      '<p class="mc-acc">Keluar: <b class="mono">' + bin(outV) + '</b></p>' +
      (sd.fb ? '<div class="note bad">' + img('ic-cross') + '<div><h3>Belum tepat</h3><p>' + sd.fb + '</p></div></div>' : '') +
      '<button class="btn btn-primary btn-block" data-action="lock-ck">' + img('ic-check') + 'Kunci jadi checksum</button>' +
      '</div></div>';
  }

  function transitScreen() {
    return '<section class="transit panel">' +
      '<div class="t-route">' +
      '<div class="t-node">' + img('box') + '<b>Pabrikmu</b></div>' +
      '<div class="t-cable"><span class="t-packet">' + img('box') + '</span><span class="t-noise">' + img('noise') + '</span></div>' +
      '<div class="t-node">' + img('deco-router') + '<b>Gerbang Penerima</b></div>' +
      '</div>' +
      '<h2>Paket sedang lewat jaringan</h2>' +
      '<p class="muted">Di jalan, <b>noise</b> bisa membalik bit. Sekarang kamu pindah tugas jadi <b>penerima</b>: periksa ' + R.packets.length + ' paket yang datang, termasuk paket buatanmu.</p>' +
      '<button class="btn btn-primary btn-lg" data-action="begin-receiver">' + img('ic-play') + 'Mulai Misi 2</button></section>';
  }

  function playScreen() {
    var p = R.packets[R.idx], normal = R.mode !== 'jago';
    var dots = R.packets.map(function (_, i) { var r = R.results[i]; return '<i class="' + (i === R.idx ? 'cur' : r ? (r.correct ? 'ok' : 'no') : '') + '"></i>'; }).join('');
    var tip = (R.idx === 0 && normal)
      ? '<div class="note info tip">' + img('ic-bulb') + '<p>Masukkan <b>semua word dan checksum</b> ke Mesin Penjumlah. Hasil dibalik <b>0000</b> = paket utuh.</p></div>' : '';
    var parcel = parcelHTML(p.received, {
      enter: R.fresh, machine: R.machine, clickData: normal, clickCk: normal,
      title: 'Paket #' + p.no, sub: p.mine ? 'paket buatanmu' : 'dari ' + p.from
    });
    R.fresh = false;
    var station = normal ? machineHTML(R.machine, p.received.data.length + 1, 'receiver')
      : '<div class="machine"><div class="plate"><span class="rivet"></span><h3>Mode Jago</h3><span class="count">tanpa mesin</span><span class="rivet"></span></div><div class="mc-body">' +
        '<p class="mc-hint">Hitung sendiri:</p><ol class="rules"><li><span class="no">1</span><span>Jumlahkan semua word + checksum secara biner</span></li><li><span class="no">2</span><span>Carry keluar? Putar balik ke bit kanan</span></li><li><span class="no">3</span><span>Balik hasilnya. <b>0000</b> → TERIMA</span></li></ol></div></div>';
    return '<header class="hud">' +
      '<button class="btn btn-sm" data-action="quit">' + img('ic-back') + 'Keluar</button>' +
      '<div class="hud-mid"><span>Misi 2 · Paket <b>' + (R.idx + 1) + '</b> dari ' + R.packets.length + '</span><div class="segbar">' + dots + '</div></div>' +
      '<div class="hud-score">Skor <b id="score">' + R.score + '</b></div></header>' +
      '<div class="timer">' + img('stopwatch') + '<div class="track"><div id="tfill" class="fill" style="width:' + (R.timeLeft / TIME * 100) + '%"></div></div><span id="ttext">' + Math.ceil(R.timeLeft) + ' detik</span></div>' +
      '<section class="play">' +
      '<div class="panel floor">' + tip +
      '<div class="floor-head"><h2>Gerbang Penerima</h2><p class="muted">' + (normal ? 'Klik word dan checksum satu per satu untuk dijumlahkan.' : 'Hitung di kepala, lalu pilih jalur keluar.') + '</p></div>' +
      '<div class="parcel-area">' + parcel + '</div><div class="belt"><span></span></div>' +
      '<div class="exits">' +
      '<button class="exit-btn reject" data-action="reject" data-sfx="none">' + img('ic-cross') + '<span><b>TOLAK</b><small>buang, minta kirim ulang</small></span></button>' +
      '<button class="exit-btn accept" data-action="accept" data-sfx="none">' + img('ic-check') + '<span><b>TERIMA</b><small>teruskan ke penerima</small></span></button>' +
      '</div></div>' +
      '<aside class="station">' + station + '</aside>' +
      '</section><div id="overlay"></div>';
  }

  function endScreen() {
    var res = R.results, correct = res.filter(function (r) { return r.correct; }).length;
    var leaked = res.filter(function (r) { return r.twist && r.decision === 'accept'; }).length;
    var twists = res.filter(function (r) { return r.twist; }).length;
    var rank = correct === res.length ? 'Kepala Pabrik' : correct >= 5 ? 'Mandor Senior' : correct >= 3 ? 'Operator Mesin' : 'Operator Magang';
    var icons = res.map(function (r, i) {
      var tw = r.twist && r.decision === 'accept';
      return '<span class="res ' + (tw ? 'tw' : r.correct ? 'ok' : 'no') + '" title="Paket ' + (i + 1) + '">' + img(tw ? 'badge-twist' : r.correct ? 'ic-check' : 'ic-cross') + '</span>';
    }).join('');
    var save = R.saved ? '<p class="saved">' + img('ic-check') + 'Skor tersimpan di papan peringkat</p>'
      : '<form class="save" data-form="save"><label class="sr-only" for="pname">Nama</label><input id="pname" maxlength="14" placeholder="Tulis namamu" autocomplete="off" required>' +
        '<button class="btn btn-primary" type="submit">' + img('trophy') + 'Simpan skor</button></form>';
    return topbar(backBtn('go-menu', 'Menu game'), 'Hasil Akhir', '') +
      '<section class="end panel">' + img('trophy', 'end-badge') +
      '<h2>' + rank + '</h2>' +
      '<p class="big-score">' + R.score + '<small>poin' + (R.mode === 'jago' ? ' · mode Jago' : '') + '</small></p>' +
      '<div class="end-missions">' +
      '<div class="em"><small>Misi 1 · Pengirim</small><b>' + (R.sender ? (R.sender.done ? 'Checksum <span class="mono">' + bin(R.sender.task.ck) + '</span>' : 'tidak selesai') : 'dilewati') + '</b></div>' +
      '<div class="em"><small>Misi 2 · Penerima</small><b>' + correct + ' dari ' + res.length + ' benar</b></div></div>' +
      '<div class="res-row">' + icons + '</div>' +
      '<div class="note twist">' + img('badge-twist') + '<div><h3>' + twists + ' paket sebenarnya sudah berubah</h3><p>' +
      (leaked ? '<b>' + leaked + '</b> di antaranya lolos lewat gerbangmu, padahal kamu sudah ikut aturan. Hasil dibalik tetap 0000, jadi checksum tidak bisa melihatnya.' : 'Hasil dibalik tetap 0000, jadi paket seperti ini bisa lolos dari checksum walaupun petugasnya teliti.') + '</p></div></div>' +
      '<div class="takeaway panel-flat"><h3>Yang kamu pelajari</h3><ul>' +
      '<li>Pengirim: <b>jumlahkan</b> semua word, <b>putar balik carry</b>, lalu <b>balik semua bit</b>. Hasilnya checksum.</li>' +
      '<li>Penerima: jumlahkan semua word + checksum. <b>1111</b> dibalik jadi <b>0000</b> berarti utuh.</li>' +
      '<li>Checksum menangkap <b>1 bit yang terbalik</b>, baik di data maupun di checksum.</li>' +
      '<li>Checksum <b>tidak bisa</b> menangkap <b>urutan tertukar</b> atau <b>bit terbalik yang saling menutupi</b>.</li>' +
      '</ul></div>' + save +
      '<div class="end-actions">' +
      '<button class="btn btn-primary btn-lg" data-action="start-full">' + img('ic-retry') + 'Main lagi</button>' +
      '<button class="btn btn-lg" data-action="go-board">' + img('trophy') + 'Papan Peringkat</button>' +
      '<a class="btn btn-lg" href="parity.html">' + img('ic-play') + 'Coba Tic-Tac-Parity</a>' +
      '</div></section>';
  }

  function boardScreen() {
    var rows = S.board.slice(0, 10).map(function (e, i) {
      return '<tr><td class="rk">' + (i + 1) + '</td><td class="nm">' + esc(e.name) + '</td><td>' + (e.mode === 'jago' ? '<b class="mode-j">Jago</b>' : 'Normal') + '</td><td>' + e.correct + '/' + (e.total || 6) + '</td><td class="sc">' + e.score + '</td></tr>';
    }).join('');
    return topbar(backBtn('go-menu', 'Kembali'), 'Papan Peringkat', '') +
      '<section class="lb-wrap panel">' +
      (rows ? '<div class="lb-scroll"><table class="lb"><thead><tr><th>#</th><th>Nama</th><th>Mode</th><th>Benar</th><th class="sc">Skor</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<div class="empty">' + img('trophy') + '<p>Belum ada skor. Jadilah yang pertama!</p></div>') +
      '<div class="lb-actions"><button class="btn btn-primary btn-lg" data-action="start-full">' + img('ic-play') + 'Mulai main</button>' +
      '<button class="btn-text" data-action="reset-board">' + (S.resetArmed ? 'Klik lagi untuk menghapus semua skor' : 'Reset papan peringkat (panitia)') + '</button></div></section>';
  }

  var lastScreenKey = null;
  function render() {
    var h;
    switch (S.screen) {
      case 'howto': h = howtoScreen(); break;
      case 'sender': h = senderScreen(); break;
      case 'transit': h = transitScreen(); break;
      case 'play': h = playScreen(); break;
      case 'end': h = endScreen(); break;
      case 'board': h = boardScreen(); break;
      default: h = menuScreen();
    }
    app.innerHTML = h;
    var sk = S.screen + (R && (S.screen === 'play' || S.screen === 'sender') ? ':' + R.id : '');
    if (sk !== lastScreenKey) { lastScreenKey = sk; UI.screenIn(app); }
  }
  function go(screen) { S.screen = screen; S.resetArmed = false; render(); window.scrollTo(0, 0); }

  /* =========================================================
     Event
     ========================================================= */
  function activeMachine() { return S.screen === 'sender' ? R.sender.machine : R.machine; }
  function wordValue(k) {
    if (S.screen === 'sender') return R.sender.task.data[+k];
    var p = R.packets[R.idx].received;
    return k === 'ck' ? p.ck : p.data[+k];
  }

  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    var a = el.dataset.action;
    switch (a) {
      case 'go-menu': go('menu'); break;
      case 'go-howto': go('howto'); break;
      case 'go-board': go('board'); break;
      case 'mode': S.mode = el.dataset.mode; render(); break;
      case 'start-full': startRun(true); break;
      case 'start-receiver': startRun(false); break;
      case 'quit': quit(); go('menu'); break;
      case 'add': {
        if (!R || (S.screen === 'play' && (R.phase !== 'play' || R.mode === 'jago'))) return;
        if (S.screen === 'sender' && R.sender.step !== 'sum') return;
        var M = activeMachine();
        if (M.pending) { UI.play('soft'); flashCarry(); return; }
        var r = machineAdd(M, el.dataset.k, wordValue(el.dataset.k));
        if (!r) return;
        UI.play(r === 'carry' ? 'zap' : 'flip', 0.8 + M.used.length * 0.08);
        render(); break;
      }
      case 'wrap': if (machineWrap(activeMachine())) { UI.play('carry'); render(); } break;
      case 'm-reset': if (R && R.phase === 'play') { R.machine = newMachine(); render(); } break;
      case 'to-flip': R.sender.step = 'flip'; render(); break;
      case 'fbit': {
        var i = +el.dataset.i; R.sender.out[i] ^= 1; R.sender.fb = null; UI.play('flip', R.sender.out[i] ? 1.15 : 0.85); render(); break;
      }
      case 'lock-ck': {
        var sd = R.sender, outV = sd.out.reduce(function (acc, b, k) { return acc | (b ? BITVAL[k] : 0); }, 0);
        if (outV === sd.task.ck) {
          sd.step = 'ready'; sd.done = true; sd.ckFresh = true;
          R.score += sd.tries ? 150 : 300;
          UI.play('correct'); render();
        } else {
          sd.tries++;
          var same = outV === sd.task.sum;
          sd.fb = same ? 'Belum ada bit yang dibalik. Klik tiap bit sampai semuanya berlawanan dari hasil jumlah.'
            : 'Masih ada bit yang sama dengan hasil jumlah. Setiap bit harus kebalikannya: <b class="mono">' + bin(sd.task.sum) + '</b> → semua dibalik.';
          UI.play('wrong'); render();
        }
        break;
      }
      case 'send': UI.play('zap'); go('transit'); break;
      case 'begin-receiver': beginReceiver(); break;
      case 'accept': decide('accept'); break;
      case 'reject': decide('reject'); break;
      case 'next': nextPacket(); break;
      case 'reset-board':
        if (S.resetArmed) { S.board = []; saveBoard(); S.resetArmed = false; }
        else {
          S.resetArmed = true;
          setTimeout(function () { if (S.resetArmed) { S.resetArmed = false; if (S.screen === 'board') render(); } }, 3000);
        }
        render(); break;
    }
  });

  function flashCarry() {
    var b = document.querySelector('.carry-btn');
    if (b) { b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
  }

  app.addEventListener('submit', function (e) {
    if (e.target.dataset.form !== 'save') return;
    e.preventDefault();
    var name = document.getElementById('pname').value.trim().slice(0, 14);
    if (!name || !R || R.saved) return;
    S.board.push({ name: name, score: R.score, mode: R.mode, correct: R.results.filter(function (r) { return r.correct; }).length, total: R.results.length, at: Date.now() });
    S.board.sort(function (x, y) { return y.score - x.score || x.at - y.at; });
    S.board = S.board.slice(0, 50);
    saveBoard(); UI.play('correct');
    R.saved = true;
    render();
  });

  // Keyboard: ← tolak, → terima, Enter lanjut
  document.addEventListener('keydown', function (e) {
    if (S.screen !== 'play' || !R || e.target.tagName === 'INPUT') return;
    if (R.phase === 'feedback' && e.key === 'Enter') {
      if (e.target.closest && e.target.closest('button')) return;
      e.preventDefault(); nextPacket();
    } else if (R.phase === 'play') {
      if (e.key === 'ArrowRight') decide('accept');
      else if (e.key === 'ArrowLeft') decide('reject');
    }
  });

  render();
})();
