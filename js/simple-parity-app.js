/* Gerbang Parity: tampilan dan alur permainan simple parity */
(function () {
  'use strict';
  var SP = window.SimpleParity;
  var app = document.getElementById('app');
  var IMG = 'assets/img/';
  var TIME = 40;               // detik per paket
  var BEST = 'sp-best-v1';     // skor terbaik di localStorage

  function loadBest() { try { return +localStorage.getItem(BEST) || 0; } catch (e) { return 0; } }
  function saveBest(v) { try { localStorage.setItem(BEST, String(v)); } catch (e) { /* abaikan */ } }

  var S = { screen: 'menu', best: loadBest(), resetArmed: false };
  var R = null;     // sesi permainan
  var tick = null, runSeq = 0, lastScreenKey = null;

  /* ---------- helper ---------- */
  function img(name, cls, alt) { return '<img src="' + IMG + name + '.webp" alt="' + (alt || '') + '"' + (cls ? ' class="' + cls + '"' : '') + ' draggable="false">'; }
  function posName(i) { return i < SP.DATA_BITS ? 'bit ke-' + (i + 1) : 'bit parity'; }
  function joinList(a) {
    if (a.length === 1) return a[0];
    return a.slice(0, -1).join(', ') + ' dan ' + a[a.length - 1];
  }
  function evenOdd(n) { return n % 2 === 0 ? 'genap' : 'ganjil'; }
  function ruleWord(rule) { return rule === 'odd' ? 'ganjil' : 'genap'; }
  function otherWord(rule) { return rule === 'odd' ? 'genap' : 'ganjil'; }
  function ruleBadge(rule, cls) {
    return '<div class="rule ' + rule + (cls ? ' ' + cls : '') + '"><span>Aturan paket</span><b>' + ruleWord(rule).toUpperCase() + '</b><small>' +
      (rule === 'odd' ? 'odd parity: jumlah bit 1 harus ganjil' : 'even parity: jumlah bit 1 harus genap') + '</small></div>';
  }

  /* ---------- deretan lampu (1 paket) ----------
     o.count  = tampilkan nomor hitungan di lampu yang nyala
     o.reveal = tandai bit yang rusak
     o.small  = versi kecil (contoh / paket asli) */
  function stripHTML(bits, o) {
    o = o || {};
    var bad = new Set(o.reveal || []), n = 0, lamps = '';
    bits.forEach(function (v, i) {
      var par = i === bits.length - 1;
      var cls = ['lamp'];
      if (v) cls.push('on');
      if (par) cls.push('par');
      if (bad.has(i)) cls.push('err');
      if (v && o.count) n++;
      lamps += (par ? '<i class="strip-sep" aria-hidden="true"></i>' : '') +
        '<div class="' + cls.join(' ') + '" style="--i:' + i + '" aria-label="' + posName(i) + ': ' + (v ? 'nyala, nilai 1' : 'mati, nilai 0') + '">' +
        (v && o.count ? '<span class="cnt">' + n + '</span>' : '') +
        img(v ? 'lamp-on' : 'lamp-off') +
        '<b class="val">' + v + '</b>' +
        '<small class="pos">' + (par ? 'P' : i + 1) + '</small>' +
        '</div>';
    });
    return '<div class="strip' + (o.small ? ' small' : '') + (o.enter ? ' enter' : '') + '" role="group" aria-label="Paket ' + bits.join('') + '">' + lamps + '</div>';
  }

  function stripLegend() {
    return '<div class="strip-legend">' +
      '<span class="sl-item">' + img('lamp-on') + 'nyala = 1</span>' +
      '<span class="sl-item">' + img('lamp-off') + 'mati = 0</span>' +
      '<span class="sl-item sl-par"><i></i><span><b>Kuning (P) = bit parity.</b> Ditambah pengirim supaya jumlah bit 1 sesuai <b>aturan</b> (genap atau ganjil).</span></span>' +
      '</div>';
  }

  /* ---------- pesan ---------- */
  function fbIcon(type) { return { ok: 'ic-check', bad: 'ic-cross', twist: 'badge-twist', info: 'stopwatch' }[type]; }

  function feedback(p, j) {
    var ones = SP.countOnes(p.received), rw = ruleWord(p.rule);
    var cnt = 'Aturannya <b>' + rw + '</b>. Jumlah bit 1 di paket ini: <b>' + ones + '</b>, berarti <b>' + evenOdd(ones) + '</b>' +
      (evenOdd(ones) === rw ? ', sesuai aturan.' : ', tidak sesuai aturan.');
    var where = p.flipped.length ? joinList(p.flipped.map(posName)) : '';
    var parHit = p.flipped.indexOf(SP.DATA_BITS) !== -1;
    switch (j.code) {
      case 'ok-correct': return { type: 'ok', title: 'Benar, paket utuh!', msg: cnt + ' Tidak ada tanda kerusakan, paket diterima.' };
      case 'ok-wrong': return { type: 'bad', title: 'Paketnya utuh', msg: cnt + ' Kalau jumlahnya sesuai aturan, penerima menganggap paket aman.' };
      case 'error-correct': return { type: 'ok', title: 'Tepat, paket error!', msg: cnt + ' Yang rusak: <b>' + where + '</b> (garis merah).' + (parHit ? ' Kali ini yang rusak bit parity-nya, datanya sendiri aman.' : '') };
      case 'error-wrong': return { type: 'bad', title: 'Paketnya error', msg: cnt + ' Jumlah yang tidak sesuai aturan berarti ada bit yang terbalik. Yang rusak: <b>' + where + '</b>.' };
      case 'twist-ok': return { type: 'twist', title: 'Plot twist!', msg: 'Sesuai aturan kamu benar. ' + cnt + ' Tapi sebenarnya <b>2 bit rusak</b>: ' + where + '. Dua bit terbalik membuat jumlahnya tetap ' + rw + ', jadi <b>simple parity tidak bisa mendeteksinya</b>.' };
      case 'twist-error': return { type: 'twist', title: 'Plot twist!', msg: 'Paket ini memang rusak <b>2 bit</b> (' + where + '), tapi penerima tidak mungkin tahu. ' + cnt + ' Menurut aturan parity jawabannya <b>Benar</b>. Inilah kelemahan simple parity.' };
      case 'timeout': return { type: 'info', title: 'Waktu habis', msg: cnt + ' Jawaban yang tepat: <b>' + (p.expected === 'ok' ? 'Benar' : 'Error') + '</b>.' };
    }
    return { type: 'info', title: '', msg: '' };
  }

  function lessonFor(p) {
    if (p.twist) return 'Jumlah error yang genap (2, 4, ...) lolos dari simple parity, baik aturan genap maupun ganjil. Parity 2D di game berikutnya lebih kuat.';
    if (p.errors === 1) return 'Penerima tahu paket rusak, tapi tidak tahu bit mana yang rusak. Jadi paket diminta kirim ulang.';
    if (p.rule === 'odd') return 'Odd parity: pengirim mengatur bit parity supaya jumlah bit 1 ganjil. Kalau tetap ganjil saat tiba, paket dianggap aman.';
    return 'Even parity: pengirim mengatur bit parity supaya jumlah bit 1 genap. Kalau tetap genap saat tiba, paket dianggap aman.';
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

  /* ---------- alur permainan ---------- */
  function startRun() {
    stopTimer();
    R = { id: ++runSeq, packets: SP.buildRound(Math.random), idx: 0, score: 0, right: 0, streak: 0, results: [], timeLeft: TIME, phase: 'play', fb: null, fresh: true };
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
      if (R.timeLeft <= 0) answer('timeout');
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

  function answer(a) {
    if (!R || R.phase !== 'play') return;
    stopTimer();
    var p = R.packets[R.idx], j = SP.judge(p, a), pts = 0;
    if (j.correct) {
      R.streak++; R.right++;
      pts = 100 + Math.ceil(R.timeLeft) * 5 + (R.streak >= 3 ? 20 : 0);
    } else R.streak = 0;
    R.score += pts;
    R.results.push({ correct: j.correct, pts: pts });
    R.fb = feedback(p, j);
    R.lastPts = pts;
    R.phase = 'feedback';
    if (a === 'timeout') UI.play('timeout');
    else UI.play(p.twist ? 'twist' : j.correct ? 'correct' : 'wrong');
    render();
  }

  function nextPacket() {
    if (!R || R.phase !== 'feedback') return;
    R.idx++;
    if (R.idx >= R.packets.length) { finish(); return; }
    R.timeLeft = TIME; R.phase = 'play'; R.fb = null; R.fresh = true;
    render();
    startTimer();
  }

  function finish() {
    R.phase = 'done';
    R.newBest = R.score > S.best;
    if (R.newBest) { S.best = R.score; saveBest(S.best); }
    S.screen = 'end';
    UI.play('fanfare');
    if (R.right >= 8) confetti();
    render(); window.scrollTo(0, 0);
  }

  /* ---------- potongan layout ---------- */
  function backBtn(action, label) {
    return '<button class="btn btn-sm" data-action="' + action + '">' + img('ic-back') + label + '</button>';
  }
  function homeLink() { return '<a class="btn btn-sm" href="index.html">' + img('ic-back') + 'Menu utama</a>'; }
  function topbar(left, title, right) {
    return '<header class="topbar">' + left + '<div class="title">' + title + '</div>' + (right || '<span></span>') + '</header>';
  }

  /* ---------- layar ---------- */
  function menuScreen() {
    return topbar(homeLink(), '', UI.soundButton()) +
      '<section class="menu-hero panel">' +
      '<div class="mh-text">' +
      '<span class="eyebrow mint">Simple parity</span>' +
      '<h1>Gerbang Parity</h1>' +
      '<p class="lead">Paket data berupa deretan lampu datang ke gerbangmu. Sebagian kena noise di jalan. Baca <b>aturan</b> paketnya (genap atau ganjil), lalu tentukan <b>Benar</b> atau <b>Error</b> sebelum waktunya habis.</p>' +
      stripLegend() +
      '<div class="mh-actions">' +
      '<button class="btn btn-primary btn-lg" data-action="start">' + img('ic-play') + 'Mulai Jaga Gerbang</button>' +
      '<button class="btn btn-lg" data-action="go-howto">' + img('ic-help') + 'Cara Main</button>' +
      '</div>' +
      '<div class="mh-foot"><span class="score-line">' + img('trophy') + 'Skor terbaik: <b>' + S.best + '</b></span>' +
      '<button class="btn-text" data-action="reset-best">' + (S.resetArmed ? 'Klik lagi untuk menghapus skor' : 'Pengunjung baru? Reset skor') + '</button></div>' +
      '</div>' +
      '<div class="mh-art"><span class="mh-blob mint" aria-hidden="true"></span>' +
      '<div class="hero-strip">' + stripHTML([1, 0, 1, 1, 0, 0, 1, 0], {}) + '</div>' +
      img('lamp-on', 'mfl a') + img('noise', 'mfl c') + img('lamp-off', 'mfl b') + img('star', 'mfl d') + '</div>' +
      '</section>';
  }

  function howtoScreen() {
    var okP = [1, 0, 1, 1, 0, 0, 1, 0];
    var errP = [1, 0, 0, 1, 0, 0, 1, 0];
    var oddP = [1, 0, 1, 1, 0, 0, 1, 1];
    return topbar(backBtn('go-menu', 'Kembali'), 'Cara Main', '') +
      '<section class="howto">' +
      '<div class="panel howto-steps">' +
      '<ol class="steps">' +
      '<li><span class="no">1</span><div><b>Lampu nyala = 1, lampu mati = 0.</b> Satu paket berisi 7 bit data dan 1 lampu kuning.</div></li>' +
      '<li><span class="no">2</span><div>Lampu kuning adalah <b>bit parity</b>. Pengirim mengaturnya supaya jumlah bit 1 di seluruh paket sesuai <b>aturan</b>: <b>GENAP</b> (even parity) atau <b>GANJIL</b> (odd parity).</div></li>' +
      '<li><span class="no">3</span><div>Baca aturannya, lalu hitung lampu yang nyala, <b>termasuk lampu kuning</b>. Sesuai aturan? Tekan <b>Benar</b>. Tidak sesuai? Tekan <b>Error</b>.</div></li>' +
      '<li><span class="no">4</span><div>Ada <b>10 paket</b>, masing-masing <b>' + TIME + ' detik</b>. Makin cepat menjawab, makin besar skornya. Keyboard: <b>B</b> = Benar, <b>E</b> = Error.</div></li>' +
      '</ol>' +
      '<button class="btn btn-primary btn-lg btn-block" data-action="start">' + img('ic-play') + 'Siap, mulai!</button>' +
      '</div>' +
      '<div class="panel howto-ex">' +
      '<p class="ex-cap"><b>Contoh 1 (aturan GENAP):</b> ada 4 lampu nyala, genap. Jawabannya <b>Benar</b>.</p>' +
      stripHTML(okP, { small: true, count: true }) +
      '<p class="ex-cap"><b>Contoh 2 (aturan GENAP):</b> lampu ke-3 kena noise, jadi tinggal 3 lampu nyala, ganjil. Jawabannya <b>Error</b>.</p>' +
      stripHTML(errP, { small: true, count: true, reveal: [2] }) +
      '<p class="ex-cap"><b>Contoh 3 (aturan GANJIL):</b> data yang sama, tapi lampu kuning dinyalakan supaya totalnya 5, ganjil. Jawabannya <b>Benar</b>.</p>' +
      stripHTML(oddP, { small: true, count: true }) +
      '</div>' +
      '</section>';
  }

  function playScreen() {
    var p = R.packets[R.idx], done = R.phase === 'feedback';
    var title = 'Paket ' + (R.idx + 1) + '/' + R.packets.length + '<small>Kamu penerima</small>';
    var prog = '<div class="segbar">' + R.packets.map(function (x, i) {
      var r = R.results[i];
      return '<i class="' + (r ? (r.correct ? 'ok' : 'no') : i === R.idx ? 'cur' : '') + '"></i>';
    }).join('') + '</div>';
    var score = '<span class="tb-score">' + img('star') + '<b id="score">' + R.score + '</b></span>';

    var timer = '<div class="timer">' + img('stopwatch') + '<div class="track"><div id="tfill" class="fill' + (R.timeLeft <= 5 ? ' low' : '') + '" style="width:' + (R.timeLeft / TIME * 100) + '%"></div></div><span id="ttext">' + Math.ceil(R.timeLeft) + ' detik</span></div>';

    var board;
    if (!done) {
      board = ruleBadge(p.rule, R.fresh ? 'enter' : '') + '<div class="gate">' + stripHTML(p.received, { enter: R.fresh }) + '</div>' +
        stripLegend() + '<p class="cap">Hitung lampu yang nyala, termasuk lampu kuning.</p>';
    } else {
      var ones = SP.countOnes(p.received), match = evenOdd(ones) === ruleWord(p.rule);
      board = ruleBadge(p.rule) + '<div class="gate">' + stripHTML(p.received, { count: true, reveal: p.flipped }) + '</div>' +
        '<p class="sum-line ' + (match ? 'even' : 'odd') + '">Jumlah bit 1 = <b>' + ones + '</b> → ' + evenOdd(ones) + ', ' + (match ? 'sesuai' : 'tidak sesuai') + ' aturan ' + ruleWord(p.rule).toUpperCase() + '</p>' +
        '<div class="orig"><span class="orig-lbl">Paket asli dari pengirim</span>' + stripHTML(p.original, { small: true }) + '</div>' +
        '<p class="cap">Garis merah putus-putus = bit yang kena noise.</p>';
    }
    R.fresh = false;

    var side;
    if (!done) {
      side =
        '<div class="mission">' + img('box') + '<p>' + (R.idx === R.packets.length - 1 ? 'Paket terakhir. Periksa dengan teliti.' : 'Paket baru tiba di gerbang. Utuh atau rusak?') + '</p></div>' +
        '<p class="task">Aturan paket ini <b>' + ruleWord(p.rule).toUpperCase() + '</b>. Apakah jumlah bit 1-nya sesuai aturan?</p>' +
        '<div class="actions">' +
        '<button class="btn btn-mint btn-block" data-action="answer" data-a="ok" data-sfx="none">' + img('badge-ok') + '<span class="txt">Benar<span class="sub">jumlah bit 1 ' + ruleWord(p.rule) + '</span></span></button>' +
        '<button class="btn btn-coral btn-block" data-action="answer" data-a="error" data-sfx="none">' + img('ic-cross') + '<span class="txt">Error<span class="sub">jumlah bit 1 ' + otherWord(p.rule) + '</span></span></button>' +
        '</div>' +
        '<p class="stats">Keyboard: <b>B</b> = Benar, <b>E</b> = Error' + (R.streak >= 2 ? ' · Beruntun: <b>' + R.streak + '</b>' : '') + '</p>';
    } else {
      var last = R.idx === R.packets.length - 1;
      side =
        (R.lastPts ? '<div class="earned"><span>Skor paket ini</span><b>+' + R.lastPts + '</b></div>' : '') +
        noteHTML(R.fb, '<p class="lesson"><b>Ingat:</b> ' + lessonFor(p) + '</p>') +
        '<div class="actions">' +
        '<button class="btn btn-primary btn-lg btn-block" data-action="next">' + img('ic-play') + (last ? 'Lihat hasil akhir' : 'Paket berikutnya') + '</button>' +
        '</div>' +
        '<p class="stats">Tekan <b>Enter</b> untuk lanjut.</p>';
    }

    return topbar(backBtn('go-menu', 'Kembali'), title + prog, score) +
      (done ? '' : timer) +
      '<section class="play"><div class="panel board-panel">' + board + '</div>' +
      '<aside class="side machine"><div class="plate"><span class="rivet"></span><h3>Panel Penerima</h3><span class="count">Benar: ' + R.right + '</span><span class="rivet"></span></div>' +
      '<div class="mc-body side-body">' + side + '</div></aside></section>';
  }

  function endScreen() {
    var n = R.packets.length;
    var rank = R.right === n ? 'Master Penjaga Gerbang' : R.right >= 8 ? 'Penjaga Senior' : R.right >= 5 ? 'Penjaga Junior' : 'Penjaga Magang';
    return topbar(backBtn('go-menu', 'Menu game'), 'Hasil Akhir', '') +
      '<section class="end panel">' +
      img('trophy', 'end-badge') +
      '<h2>' + rank + '</h2>' +
      '<p class="end-score">' + img('star') + '<b>' + R.score + '</b> poin · ' + R.right + '/' + n + ' benar</p>' +
      (R.newBest ? '<p class="new-best">Skor terbaik baru!</p>' : '<p class="muted">Skor terbaik: ' + S.best + '</p>') +
      '<div class="takeaway panel-flat"><h3>Yang sudah kamu pelajari</h3><ul>' +
      '<li>Pengirim menambah <b>1 bit parity</b> supaya jumlah bit 1 sesuai aturan: <b>genap</b> (even parity) atau <b>ganjil</b> (odd parity).</li>' +
      '<li><b>1 bit rusak</b> membuat jumlahnya tidak sesuai aturan, jadi error <b>terdeteksi</b>.</li>' +
      '<li>Penerima <b>tidak tahu bit mana</b> yang rusak, jadi paket diminta kirim ulang.</li>' +
      '<li><b>2 bit rusak</b> membuat jumlahnya kembali sesuai aturan, jadi error <b>lolos</b>.</li>' +
      '</ul></div>' +
      '<div class="end-actions">' +
      '<a class="btn btn-primary btn-lg" href="parity.html">' + img('ic-play') + 'Lanjut ke Tic-Tac-Parity</a>' +
      '<button class="btn btn-lg" data-action="start">' + img('ic-retry') + 'Main lagi</button>' +
      '</div></section>';
  }

  function render() {
    var h;
    switch (S.screen) {
      case 'howto': h = howtoScreen(); break;
      case 'play': h = playScreen(); break;
      case 'end': h = endScreen(); break;
      default: h = menuScreen();
    }
    app.innerHTML = h;
    var sk = S.screen + (R && S.screen === 'play' ? ':' + R.id + ':' + R.idx : '');
    if (sk !== lastScreenKey) { lastScreenKey = sk; UI.screenIn(app); }
  }
  function go(screen) { stopTimer(); S.screen = screen; S.resetArmed = false; render(); window.scrollTo(0, 0); }

  /* ---------- event ---------- */
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    switch (el.dataset.action) {
      case 'go-menu': go('menu'); return;
      case 'go-howto': go('howto'); return;
      case 'start': startRun(); return;
      case 'answer': answer(el.dataset.a); return;
      case 'next': nextPacket(); return;
      case 'reset-best':
        if (S.resetArmed) { S.best = 0; saveBest(0); S.resetArmed = false; }
        else {
          S.resetArmed = true;
          setTimeout(function () { if (S.resetArmed) { S.resetArmed = false; if (S.screen === 'menu') render(); } }, 3000);
        }
        render(); return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (S.screen !== 'play' || !R || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (R.phase === 'play' && (k === 'b' || k === 'e')) { e.preventDefault(); UI.play('click'); answer(k === 'b' ? 'ok' : 'error'); }
    else if (R.phase === 'feedback' && k === 'enter') { e.preventDefault(); UI.play('click'); nextPacket(); }
  });

  render();
})();
