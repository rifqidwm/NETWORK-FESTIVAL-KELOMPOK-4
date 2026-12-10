/* Buku Materi: kartu konsep mengembang jadi buku layar penuh dengan halaman yang bisa dibalik.
   Navigasi: tombol, panah keyboard, Esc. Alamat: #materi/<halaman> (bisa di-back). */
(function () {
  'use strict';
  var IMG = 'assets/img/';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function play(n, p) { if (window.UI) UI.play(n, p); }

  /* ---------- helper DOM ---------- */
  function cells(str, cls, attr) {
    return str.split('').map(function (ch, i) {
      return '<span class="bk ' + (ch === '1' ? 'one ' : '') + (cls || '') + '" data-i="' + i + '"' + (attr || '') + '>' + ch + '</span>';
    }).join('');
  }
  function $(root, sel) { return root.querySelector(sel); }
  function $$(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function setBit(el, v) { el.textContent = v; el.classList.toggle('one', v === '1' || v === 1); }

  // penjadwal animasi yang bisa dibatalkan saat halaman berganti
  function Runner() {
    var t = [];
    return {
      at: function (ms, fn) { t.push(setTimeout(fn, reduced ? 0 : ms)); },
      clear: function () { t.forEach(clearTimeout); t = []; }
    };
  }

  /* =========================================================
     VISUAL TIAP HALAMAN (semua berbasis angka)
     ========================================================= */
  var V = {};

  V.stream = function (el, R) {
    var rows = '';
    for (var r = 0; r < 5; r++) {
      var bytes = '';
      for (var k = 0; k < 8; k++) {
        var b = '';
        for (var j = 0; j < 8; j++) b += Math.random() < .5 ? '1' : '0';
        bytes += '<span class="byte">' + cells(b) + '</span>';
      }
      rows += '<div class="st-row" style="--dur:' + (26 + r * 5) + 's;--dir:' + (r % 2 ? 'reverse' : 'normal') + '"><div class="st-track">' + bytes + bytes + '</div></div>';
    }
    el.innerHTML = '<div class="v-stream">' + rows + '</div><p class="v-cap">Semua data yang lewat jaringan hanyalah deretan bit 0 dan 1.</p>';
    function flick() {
      var all = $$(el, '.bk'), c = all[Math.floor(Math.random() * all.length)];
      if (c) { c.classList.add('hit'); setBit(c, c.textContent === '1' ? '0' : '1'); }
      R.at(650, flick);
    }
    R.at(500, flick);
    return 0;
  };

  V.ascii = function (el, R) {
    function block(ch, bin, parts) {
      return '<div class="asc"><div class="glyph">' + ch + '</div><div class="asc-main">' +
        '<div class="asc-w">' + [128, 64, 32, 16, 8, 4, 2, 1].map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>' +
        '<div class="asc-b" data-bin="' + bin + '">' + cells('--------', 'empty') + '</div>' +
        '<div class="asc-sum">' + parts + '</div></div></div>';
    }
    el.innerHTML = '<div class="v-ascii">' + block('H', '01001000', '64 + 8 = <b>72</b>') + block('I', '01001001', '64 + 8 + 1 = <b>73</b>') +
      '</div><p class="v-cap">Kode ASCII: setiap karakter disimpan sebagai angka 8 bit.</p>';
    var t = 0;
    $$(el, '.asc').forEach(function (a) {
      var bin = $(a, '.asc-b').dataset.bin, cs = $$(a, '.asc-b .bk');
      R.at(t, function () { a.classList.add('on'); });
      bin.split('').forEach(function (b, i) {
        R.at(t += 170, function () { cs[i].classList.remove('empty'); setBit(cs[i], b); cs[i].classList.add('pop'); if (b === '1') $$(a, '.asc-w span')[i].classList.add('hit'); });
      });
      R.at(t += 350, function () { a.classList.add('done'); });
      t += 500;
    });
    return t + 2200;
  };

  V.noise = function (el, R) {
    el.innerHTML = '<div class="v-wire">' +
      '<div class="w-end"><small>Pengirim</small><div class="w-byte">' + cells('01001000') + '</div><span class="w-chr">H</span></div>' +
      '<div class="w-line"><span class="w-pkt">' + cells('01001000') + '</span>' +
      '<svg class="w-zap" viewBox="0 0 120 60" aria-hidden="true"><path d="M4 30 L22 8 L36 46 L52 12 L66 48 L82 10 L96 44 L116 30"/></svg></div>' +
      '<div class="w-end recv"><small>Penerima</small><div class="w-byte out">' + cells('????????', 'empty') + '</div><span class="w-chr out">?</span></div>' +
      '</div><p class="v-cap">Satu bit terbalik di jalan, huruf yang diterima ikut berubah.</p>';
    var pkt = $(el, '.w-pkt'), zap = $(el, '.w-zap');
    R.at(300, function () { pkt.classList.add('go'); });
    R.at(1400, function () { zap.classList.add('on'); play('zap'); });
    R.at(1550, function () { var c = $$(pkt, '.bk')[7]; setBit(c, '1'); c.classList.add('hit'); });
    R.at(2700, function () {
      var out = $$(el, '.w-byte.out .bk');
      '01001001'.split('').forEach(function (b, i) { out[i].classList.remove('empty'); setBit(out[i], b); if (i === 7) out[i].classList.add('hit'); });
      var ch = $(el, '.w-chr.out'); ch.textContent = 'I'; ch.classList.add('bad');
      pkt.classList.add('gone');
    });
    return 5200;
  };

  V.parity1 = function (el, R) {
    var data = '1011001';
    el.innerHTML = '<div class="v-par1">' +
      '<div class="p1-row">' + cells(data) + '<span class="bk par empty" data-p>?</span></div>' +
      '<div class="p1-count">Jumlah bit 1: <b>0</b></div>' +
      '<div class="p1-msg"></div></div>' +
      '<p class="v-cap">Even parity: bit tambahan dipilih supaya jumlah bit 1 genap.</p>';
    var cs = $$(el, '.p1-row .bk:not(.par)'), cnt = $(el, '.p1-count b'), msg = $(el, '.p1-msg'), par = $(el, '[data-p]');
    var t = 300, n = 0;
    cs.forEach(function (c, i) {
      R.at(t += 330, function () {
        cs.forEach(function (x) { x.classList.remove('scan'); });
        c.classList.add('scan');
        if (data[i] === '1') { n++; cnt.textContent = n; cnt.parentNode.classList.add('tick'); setTimeout(function () { cnt.parentNode.classList.remove('tick'); }, 200); }
      });
    });
    R.at(t += 500, function () {
      cs.forEach(function (x) { x.classList.remove('scan'); });
      par.classList.remove('empty'); setBit(par, '0'); par.classList.add('pop');
      msg.innerHTML = '4 bit 1 = <b>genap</b>, jadi parity = <b>0</b>. Dikirim: <b class="mono">10110010</b>';
      msg.className = 'p1-msg ok';
    });
    R.at(t += 2200, function () {
      var c = cs[3]; setBit(c, '0'); c.classList.add('hit'); play('zap');
      msg.innerHTML = 'Noise membalik 1 bit...'; msg.className = 'p1-msg';
    });
    R.at(t += 1100, function () {
      cnt.textContent = 3;
      msg.innerHTML = 'Penerima menghitung: 3 bit 1 = <b>ganjil</b>. Error terdeteksi!'; msg.className = 'p1-msg bad';
    });
    return t + 2600;
  };

  // tabel parity 2D (data 3x3 + parity)
  var D2 = [[1, 0, 1], [0, 1, 1], [1, 0, 0]];
  function full2(d) {
    var g = d.map(function (r) { return r.concat(r.reduce(function (a, b) { return a ^ b; }, 0)); });
    var last = [];
    for (var c = 0; c < 4; c++) { var p = 0; for (var r = 0; r < 3; r++) p ^= g[r][c]; last.push(p); }
    g.push(last);
    return g;
  }
  function gridHTML(g, opt) {
    opt = opt || {};
    var h = '<div class="g2' + (opt.mini ? ' mini' : '') + '">';
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var par = r === 3 || c === 3;
        var v = par && opt.blankParity ? '' : g[r][c];
        h += '<span class="bk' + (par ? ' par' : '') + (v === 1 ? ' one' : '') + (v === '' ? ' empty' : '') + '" data-r="' + r + '" data-c="' + c + '">' + v + '</span>';
      }
      if (opt.labels) h += '<span class="g2-lbl" data-row="' + r + '"></span>';
    }
    if (opt.labels) for (var c2 = 0; c2 < 4; c2++) h += '<span class="g2-lbl" data-col="' + c2 + '"></span>';
    return h + '</div>';
  }
  function cellAt(el, r, c) { return $(el, '.bk[data-r="' + r + '"][data-c="' + c + '"]'); }
  function oddLines(el) {
    var rows = [], cols = [];
    for (var i = 0; i < 4; i++) {
      var sr = 0, sc = 0;
      for (var j = 0; j < 4; j++) { sr += +cellAt(el, i, j).textContent; sc += +cellAt(el, j, i).textContent; }
      if (sr % 2) rows.push(i);
      if (sc % 2) cols.push(i);
    }
    return { rows: rows, cols: cols };
  }

  V.parity2 = function (el, R) {
    var g = full2(D2);
    el.innerHTML = '<div class="v-par2">' + gridHTML(g, { blankParity: true, labels: true }) + '<div class="p2-msg">Data 3 × 3 bit. Kolom dan baris kuning untuk bit parity.</div></div>' +
      '<p class="v-cap">Setiap baris dan setiap kolom diberi bit parity sendiri.</p>';
    var msg = $(el, '.p2-msg'), t = 400;
    function line(kind, i) { return $$(el, '.bk[data-' + kind + '="' + i + '"]'); }
    [0, 1, 2].forEach(function (r) {
      R.at(t += 600, function () {
        $$(el, '.scan').forEach(function (x) { x.classList.remove('scan'); });
        line('r', r).forEach(function (x) { x.classList.add('scan'); });
        var p = cellAt(el, r, 3); p.classList.remove('empty'); setBit(p, String(g[r][3])); p.classList.add('pop');
        msg.innerHTML = 'Baris ' + (r + 1) + ': parity = <b>' + g[r][3] + '</b>';
      });
    });
    [0, 1, 2, 3].forEach(function (c) {
      R.at(t += 600, function () {
        $$(el, '.scan').forEach(function (x) { x.classList.remove('scan'); });
        line('c', c).forEach(function (x) { x.classList.add('scan'); });
        var p = cellAt(el, 3, c); p.classList.remove('empty'); setBit(p, String(g[3][c])); p.classList.add('pop');
        msg.innerHTML = c < 3 ? 'Kolom ' + (c + 1) + ': parity = <b>' + g[3][c] + '</b>' : 'Pojok = parity dari parity: <b>' + g[3][3] + '</b>';
      });
    });
    R.at(t += 900, function () {
      $$(el, '.scan').forEach(function (x) { x.classList.remove('scan'); });
      var c = cellAt(el, 1, 1); setBit(c, '0'); c.classList.add('hit'); el.querySelector('.g2').classList.add('shake'); play('zap');
      msg.innerHTML = 'Dikirim... noise membalik 1 bit!';
    });
    R.at(t += 1200, function () {
      var o = oddLines(el);
      o.rows.forEach(function (r) { line('r', r).forEach(function (x) { x.classList.add('odd'); }); $(el, '[data-row="' + r + '"]').textContent = 'ganjil'; });
      o.cols.forEach(function (c) { line('c', c).forEach(function (x) { x.classList.add('odd'); }); $(el, '[data-col="' + c + '"]').textContent = 'ganjil'; });
      msg.innerHTML = 'Baris 2 dan kolom 2 jadi <b>ganjil</b>.';
    });
    R.at(t += 1400, function () { cellAt(el, 1, 1).classList.add('ring'); msg.innerHTML = 'Perpotongannya = bit yang rusak.'; });
    R.at(t += 1400, function () {
      var c = cellAt(el, 1, 1); setBit(c, '1'); c.classList.remove('hit', 'ring'); c.classList.add('fixed');
      $$(el, '.odd').forEach(function (x) { x.classList.remove('odd'); });
      $$(el, '.g2-lbl').forEach(function (x) { x.textContent = ''; });
      msg.innerHTML = 'Bit dibalik lagi: <b>data diperbaiki</b>.'; msg.classList.add('ok');
      play('correct');
    });
    return t + 2600;
  };

  V.limits = function (el, R) {
    var g = full2(D2);
    var cases = [
      { err: [[0, 1]], title: '1 error', res: 'diperbaiki', cls: 'ok' },
      { err: [[1, 0], [1, 2]], title: '2 error', res: 'terdeteksi saja', cls: 'warn' },
      { err: [[0, 0], [0, 2], [2, 0], [2, 2]], title: '4 error persegi', res: 'lolos', cls: 'bad' }
    ];
    el.innerHTML = '<div class="v-lim">' + cases.map(function (k, i) {
      return '<div class="lim" data-k="' + i + '"><h4>' + k.title + '</h4>' + gridHTML(g, { mini: true }) + '<p class="lim-res">&nbsp;</p></div>';
    }).join('') + '</div><p class="v-cap">Merah = bit yang terbalik. Garis merah muda = baris atau kolom ganjil.</p>';
    var t = 300;
    cases.forEach(function (k, i) {
      var box = $(el, '.lim[data-k="' + i + '"]');
      R.at(t += 500, function () { box.classList.add('on'); });
      k.err.forEach(function (e) {
        R.at(t += 380, function () { var c = cellAt(box, e[0], e[1]); setBit(c, c.textContent === '1' ? '0' : '1'); c.classList.add('hit'); play('flip', 1.2); });
      });
      R.at(t += 600, function () {
        var o = oddLines(box);
        o.rows.forEach(function (r) { $$(box, '.bk[data-r="' + r + '"]').forEach(function (x) { x.classList.add('odd'); }); });
        o.cols.forEach(function (c) { $$(box, '.bk[data-c="' + c + '"]').forEach(function (x) { x.classList.add('odd'); }); });
        var res = $(box, '.lim-res'); res.textContent = k.res; res.className = 'lim-res ' + k.cls;
      });
      t += 500;
    });
    return t + 3000;
  };

  // lembar penjumlahan biner bersusun
  function sumRows(a, b) {
    return '<div class="ws">' +
      '<div class="ws-row carry"><span class="op"></span><span class="ov"></span>' + cells('    ', 'c') + '</div>' +
      '<div class="ws-row a"><span class="op"></span><span class="ov"></span>' + cells(a) + '</div>' +
      '<div class="ws-row b"><span class="op">+</span><span class="ov"></span>' + cells(b) + '</div>' +
      '<div class="ws-line"></div>' +
      '<div class="ws-row s"><span class="op"></span><span class="ov bk empty" data-ov></span>' + cells('    ', 'empty') + '</div>' +
      '<div class="ws-row w"><span class="op">↻</span><span class="ov"></span>' + cells('    ', 'ghost') + '</div>' +
      '<div class="ws-line w2"></div>' +
      '<div class="ws-row f"><span class="op">=</span><span class="ov"></span>' + cells('    ', 'empty') + '</div>' +
      '</div>';
  }
  function animateSum(el, R, t, a, b, label) {
    var A = parseInt(a, 2), B = parseInt(b, 2);
    var ws = $(el, '.ws');
    R.at(t, function () {
      ws.className = 'ws';
      $(el, '.ws-step').innerHTML = label;
      $$(ws, '.a .bk').forEach(function (c, i) { setBit(c, a[i]); });
      $$(ws, '.b .bk').forEach(function (c, i) { setBit(c, b[i]); });
      $$(ws, '.carry .bk').forEach(function (c) { c.textContent = ''; });
      $$(ws, '.s .bk:not([data-ov]), .f .bk').forEach(function (c) { c.textContent = ''; c.className = 'bk empty'; });
      $$(ws, '.w .bk').forEach(function (c) { c.textContent = ''; c.className = 'bk ghost'; });
      var ov = $(ws, '[data-ov]'); ov.textContent = ''; ov.className = 'ov bk empty';
    });
    var carry = 0;
    for (var k = 0; k < 4; k++) {
      (function (k) {
        var bitA = (A >> k) & 1, bitB = (B >> k) & 1, s = bitA + bitB + carry, out = s & 1;
        carry = s >> 1;
        var cOut = carry;
        R.at(t += 520, function () {
          var col = 3 - k;
          var sc = $$(ws, '.s .bk:not([data-ov])')[col]; sc.className = 'bk pop' + (out ? ' one' : ''); sc.textContent = out;
          if (cOut && k < 3) { var cc = $$(ws, '.carry .bk')[col - 1]; cc.textContent = '1'; cc.classList.add('pop'); }
          play('flip', 0.9 + k * 0.08);
        });
      })(k);
    }
    var overflow = carry, low = (A + B) & 15, result = low + overflow;
    if (overflow) {
      R.at(t += 600, function () { var ov = $(ws, '[data-ov]'); ov.className = 'ov bk hit pop'; ov.textContent = '1'; play('zap'); });
      R.at(t += 900, function () {
        ws.classList.add('wrap');
        var from = $(ws, '[data-ov]'), to = $$(ws, '.w .bk')[3];
        var tok = document.createElement('span');
        tok.className = 'ws-token'; tok.textContent = '1';
        tok.style.left = from.offsetLeft + 'px'; tok.style.top = from.offsetTop + 'px';
        ws.appendChild(tok);
        requestAnimationFrame(function () { requestAnimationFrame(function () { tok.style.left = to.offsetLeft + 'px'; tok.style.top = to.offsetTop + 'px'; }); });
        play('carry');
        setTimeout(function () { to.className = 'bk hit'; to.textContent = '1'; tok.remove(); }, reduced ? 0 : 900);
      });
      R.at(t += 1300, function () {
        ws.classList.add('final');
        $$(ws, '.f .bk').forEach(function (c, i) { var v = (result >> (3 - i)) & 1; c.className = 'bk pop res' + (v ? ' one' : ''); c.textContent = v; });
      });
    } else {
      R.at(t += 600, function () {
        ws.classList.add('final', 'nowrap');
        $$(ws, '.f .bk').forEach(function (c, i) { var v = (result >> (3 - i)) & 1; c.className = 'bk pop res' + (v ? ' one' : ''); c.textContent = v; });
      });
    }
    return t;
  }

  V.csum = function (el, R) {
    el.innerHTML = '<div class="v-csum"><div class="ws-step"></div>' + sumRows('0000', '0000') + '<div class="ws-note"></div></div>' +
      '<p class="v-cap">Carry yang keluar dari kiri diputar balik ke bit paling kanan.</p>';
    var note = $(el, '.ws-note');
    var t = animateSum(el, R, 300, '0110', '1011', 'Langkah 1: word 1 + word 2');
    R.at(t += 300, function () { note.innerHTML = '0110 + 1011 = 1 0001, carry diputar → <b>0010</b>'; });
    t = animateSum(el, R, t + 2600, '0010', '0101', 'Langkah 2: hasil + word 3');
    R.at(t += 300, function () { note.innerHTML = '0010 + 0101 = <b>0111</b>, tidak ada carry'; });
    return t + 2600;
  };

  V.complement = function (el, R) {
    el.innerHTML = '<div class="v-comp">' +
      '<div class="cp-lbl">Hasil penjumlahan</div><div class="cp-big">' + cells('0111') + '</div>' +
      '<div class="cp-lbl second">Dibalik semua bitnya = checksum</div>' +
      '<div class="cp-pkt"><span class="w">' + cells('0110') + '</span><span class="w">' + cells('1011') + '</span><span class="w">' + cells('0101') + '</span><span class="sep"></span><span class="w ck">' + cells('????', 'empty') + '</span></div>' +
      '</div><p class="v-cap">1 jadi 0, 0 jadi 1. Hasilnya ditempel di belakang data.</p>';
    var big = $$(el, '.cp-big .bk'), t = 500;
    big.forEach(function (c, i) {
      R.at(t += 520, function () {
        c.classList.add('turn');
        setTimeout(function () { setBit(c, c.textContent === '1' ? '0' : '1'); c.classList.add('done'); }, reduced ? 0 : 180);
        play('flip', 1 + i * 0.05);
      });
    });
    R.at(t += 700, function () { el.querySelector('.v-comp').classList.add('show2'); });
    R.at(t += 600, function () {
      var ck = $$(el, '.cp-pkt .ck .bk');
      '1000'.split('').forEach(function (b, i) { ck[i].classList.remove('empty'); setBit(ck[i], b); ck[i].classList.add('pop'); });
      el.querySelector('.cp-pkt').classList.add('on');
      play('correct');
    });
    return t + 3000;
  };

  V.verify = function (el, R) {
    function lane(id, title, words, hl) {
      return '<div class="lane" data-l="' + id + '"><h4>' + title + '</h4><div class="ln-words">' +
        words.map(function (w, i) { return (i === 3 ? '<span class="sep"></span>' : '') + '<span class="w' + (i === 3 ? ' ck' : '') + '">' + cells(w, '', '') + '</span>'; }).join('') +
        '</div><div class="ln-res"><span class="ln-k">jumlah</span><span class="ln-sum">' + cells('????', 'empty') + '</span><span class="ln-k">dibalik</span><span class="ln-inv">' + cells('????', 'empty') + '</span></div><p class="ln-v">&nbsp;</p></div>';
    }
    el.innerHTML = '<div class="v-ver">' + lane(0, 'Paket utuh', ['0110', '1011', '0101', '1000']) + lane(1, 'Satu bit terbalik', ['0100', '1011', '0101', '1000']) + '</div>' +
      '<p class="v-cap">Penerima menjumlahkan semua word termasuk checksum, lalu membalik hasilnya.</p>';
    $$(el, '.lane[data-l="1"] .w')[0].querySelectorAll('.bk')[2].classList.add('hit');
    var t = 300;
    [['1111', '0000', 'ok', '0000 = utuh, TERIMA'], ['1101', '0010', 'bad', 'bukan 0000 = rusak, TOLAK']].forEach(function (L, i) {
      var lane = $(el, '.lane[data-l="' + i + '"]');
      R.at(t += 500, function () { lane.classList.add('on'); });
      R.at(t += 900, function () { $$(lane, '.ln-sum .bk').forEach(function (c, k) { c.classList.remove('empty'); setBit(c, L[0][k]); c.classList.add('pop'); }); play('flip'); });
      R.at(t += 900, function () { $$(lane, '.ln-inv .bk').forEach(function (c, k) { c.classList.remove('empty'); setBit(c, L[1][k]); c.classList.add('pop'); }); });
      R.at(t += 500, function () { var v = $(lane, '.ln-v'); v.textContent = L[3]; v.className = 'ln-v ' + L[2]; lane.classList.add(L[2]); play(L[2] === 'ok' ? 'correct' : 'wrong'); });
    });
    return t + 3000;
  };

  V.weak = function (el, R) {
    el.innerHTML = '<div class="v-weak">' +
      '<div class="lane" data-l="0"><h4>Urutan tertukar</h4><div class="ln-words swap"><span class="w" data-w="0">' + cells('0110') + '</span><span class="w" data-w="1">' + cells('1011') + '</span><span class="w">' + cells('0101') + '</span><span class="sep"></span><span class="w ck">' + cells('1000') + '</span></div><p class="ln-v">&nbsp;</p></div>' +
      '<div class="lane" data-l="1"><h4>Dua bit saling menutupi</h4><div class="ln-words"><span class="w" data-w="a">' + cells('0110') + '</span><span class="w">' + cells('1011') + '</span><span class="w" data-w="b">' + cells('0101') + '</span><span class="sep"></span><span class="w ck">' + cells('1000') + '</span></div><p class="ln-v">&nbsp;</p></div>' +
      '</div><p class="v-cap">Jumlahnya tetap 1111, jadi checksum tidak melihat perubahan.</p>';
    var t = 300;
    var l0 = $(el, '.lane[data-l="0"]'), l1 = $(el, '.lane[data-l="1"]');
    R.at(t += 400, function () { l0.classList.add('on'); });
    R.at(t += 700, function () {
      var a = $(l0, '[data-w="0"]'), b = $(l0, '[data-w="1"]');
      var dx = b.offsetLeft - a.offsetLeft;
      a.style.transform = 'translateX(' + dx + 'px)'; b.style.transform = 'translateX(' + (-dx) + 'px)';
      a.classList.add('hitw'); b.classList.add('hitw'); play('flip');
    });
    R.at(t += 1300, function () { var v = $(l0, '.ln-v'); v.innerHTML = 'jumlah tetap <b class="mono">1111</b>, lolos'; v.className = 'ln-v bad'; play('twist'); });
    R.at(t += 900, function () { l1.classList.add('on'); });
    R.at(t += 700, function () { var c = $$($(l1, '[data-w="a"]'), '.bk')[3]; setBit(c, '1'); c.classList.add('hit'); play('flip', 1.2); });
    R.at(t += 600, function () { var c = $$($(l1, '[data-w="b"]'), '.bk')[3]; setBit(c, '0'); c.classList.add('hit'); play('flip', .8); });
    R.at(t += 1000, function () { var v = $(l1, '.ln-v'); v.innerHTML = '0111 + 1011 + 0100 + 1000 = <b class="mono">1111</b>, lolos'; v.className = 'ln-v bad'; play('twist'); });
    return t + 3200;
  };

  V.summary = function (el, R) {
    var rows = [
      ['Data cek', '1 bit tiap baris dan kolom', '1 word hasil penjumlahan'],
      ['Mendeteksi', 'semua error 1, 2, dan 3 bit', 'error 1 bit dan banyak pola lain'],
      ['Memperbaiki', '<b>ya</b>, 1 bit', '<b>tidak</b>, minta kirim ulang'],
      ['Lolos jika', '4 bit membentuk persegi', 'urutan tertukar, bit saling menutupi'],
      ['Contoh pemakaian', 'memori, dasar kode koreksi error', 'header IPv4, TCP, UDP']
    ];
    el.innerHTML = '<div class="v-sum"><table class="sum-t"><thead><tr><th></th><th>Parity 2D</th><th>Checksum</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      '<div class="sum-cta"><a class="btn btn-primary" href="parity.html"><img src="' + IMG + 'ic-play.webp" alt="">Main Tic-Tac-Parity</a><a class="btn" href="checksum.html"><img src="' + IMG + 'ic-play.webp" alt="">Main Checkpoint Kurir</a></div></div>';
    $$(el, '.sum-t tbody tr').forEach(function (tr, i) { R.at(250 + i * 220, function () { tr.classList.add('on'); }); });
    return 0;
  };

  /* =========================================================
     ISI HALAMAN
     ========================================================= */
  var PAGES = [
    { ch: 'Daftar Isi', vis: 'stream', html:
      '<span class="eyebrow">Buku Materi · Kelompok 4</span><h2>Deteksi Error pada Jaringan</h2>' +
      '<p>Materi singkat berbasis angka. Klik bab untuk langsung membuka halamannya.</p><ol class="toc"></ol>' },
    { ch: 'Bab 1 · Bit', vis: 'ascii', html:
      '<span class="eyebrow">Bab 1</span><h2>Data adalah deretan bit</h2>' +
      '<p>Semua data yang dikirim komputer, baik teks, gambar, maupun suara, disimpan sebagai deretan <b>bit</b>: 0 atau 1.</p>' +
      '<p>Huruf <b>H</b> disimpan sebagai angka 72, atau <b class="mono">01001000</b> dalam biner (kode ASCII).</p>' +
      '<div class="inti"><b>Inti:</b> 1 karakter = 8 bit. Tiap posisi bit bernilai 128, 64, 32, 16, 8, 4, 2, 1.</div>' },
    { ch: 'Bab 1 · Noise', vis: 'noise', html:
      '<span class="eyebrow">Bab 1</span><h2>Noise membalik bit</h2>' +
      '<p>Saat dikirim lewat kabel atau sinyal radio, gangguan listrik (<b>noise</b>) bisa membalik bit: 0 jadi 1, atau 1 jadi 0.</p>' +
      '<p>Satu bit saja cukup untuk mengubah makna. Bit terakhir <b class="mono">01001000</b> (H) terbalik menjadi <b class="mono">01001001</b>, yang dibaca sebagai <b>I</b>.</p>' +
      '<div class="inti"><b>Inti:</b> penerima tidak bisa tahu data rusak, kecuali pengirim menambahkan <b>data cek</b>.</div>' },
    { ch: 'Bab 2 · Parity bit', vis: 'parity1', html:
      '<span class="eyebrow">Bab 2</span><h2>Parity bit</h2>' +
      '<p>Pengirim menghitung jumlah bit 1, lalu menambah 1 bit di akhir supaya jumlahnya <b>genap</b> (even parity).</p>' +
      '<p><b class="mono">1011001</b> punya 4 bit 1, sudah genap, jadi bit parity-nya 0: <b class="mono">10110010</b>. Kalau 1 bit terbalik, jumlahnya jadi ganjil dan penerima tahu ada error.</p>' +
      '<p>Ada juga <b>odd parity</b>: bit parity dipilih supaya jumlah bit 1 <b>ganjil</b>. Data yang sama jadi <b class="mono">10110011</b> (5 bit 1). Pengirim dan penerima harus sepakat memakai aturan yang sama.</p>' +
      '<div class="inti"><b>Batasnya:</b> parity 1D tidak tahu letak error. Kalau 2 bit terbalik, jumlahnya kembali sesuai aturan dan error lolos.</div>' },
    { ch: 'Bab 3 · Parity 2D', vis: 'parity2', html:
      '<span class="eyebrow">Bab 3</span><h2>Parity dua dimensi</h2>' +
      '<p>Bit disusun menjadi tabel. Setiap baris dan setiap kolom diberi bit parity sendiri. Pojok kanan bawah adalah parity dari parity.</p>' +
      '<p>Saat 1 bit terbalik, tepat <b>1 baris dan 1 kolom</b> menjadi ganjil. Perpotongannya menunjuk bit yang rusak, jadi bit itu bisa dibalik lagi.</p>' +
      '<div class="inti"><b>Inti:</b> parity 2D bisa <b>mendeteksi sekaligus memperbaiki</b> 1 bit error.</div>' },
    { ch: 'Bab 3 · Batas parity 2D', vis: 'limits', html:
      '<span class="eyebrow">Bab 3</span><h2>Batas parity 2D</h2>' +
      '<ul class="pts"><li><b>1 bit error:</b> 1 baris dan 1 kolom ganjil, letaknya jelas, bisa diperbaiki.</li>' +
      '<li><b>2 bit error:</b> ada baris atau kolom ganjil, tapi tidak menunjuk 1 titik. Terdeteksi, lalu minta kirim ulang.</li>' +
      '<li><b>4 bit error di sudut persegi:</b> semua baris dan kolom tetap genap. Error lolos.</li></ul>' +
      '<div class="inti"><b>Inti:</b> semua error 1, 2, dan 3 bit pasti terdeteksi. Sebagian pola 4 bit bisa lolos.</div>' },
    { ch: 'Bab 4 · Checksum', vis: 'csum', html:
      '<span class="eyebrow">Bab 4</span><h2>Checksum: menjumlahkan word</h2>' +
      '<p>Checksum dipakai di internet (IPv4, TCP, UDP). Data dipotong menjadi <b>word</b> sama panjang: 16 bit di internet, 4 bit di contoh ini.</p>' +
      '<p>Semua word dijumlahkan secara biner. Carry yang keluar dari bit paling kiri <b>tidak dibuang</b>, tapi diputar balik dan ditambahkan ke bit paling kanan (<i>wraparound</i>).</p>' +
      '<div class="inti"><b>Contoh:</b> 0110 + 1011 + 0101 = <b class="mono">0111</b></div>' },
    { ch: 'Bab 4 · Membalik bit', vis: 'complement', html:
      '<span class="eyebrow">Bab 4</span><h2>Membalik semua bit</h2>' +
      '<p>Hasil penjumlahan dibalik semua bitnya (<i>one\'s complement</i>): 1 jadi 0, 0 jadi 1.</p>' +
      '<p><b class="mono">0111</b> dibalik menjadi <b class="mono">1000</b>. Inilah <b>checksum</b> yang dikirim bersama data.</p>' +
      '<div class="inti"><b>Yang dikirim:</b> <span class="mono">0110 · 1011 · 0101</span> dan checksum <b class="mono">1000</b>.</div>' },
    { ch: 'Bab 5 · Pemeriksaan', vis: 'verify', html:
      '<span class="eyebrow">Bab 5</span><h2>Penerima memeriksa</h2>' +
      '<p>Penerima menjumlahkan semua word <b>termasuk checksum</b> dengan cara yang sama, lalu membalik hasilnya.</p>' +
      '<p>Jika utuh: <b class="mono">1111</b>, dibalik <b class="mono">0000</b>. Nol berarti tidak ada error.</p>' +
      '<p>Jika 0110 berubah jadi 0100: jumlahnya <b class="mono">1101</b>, dibalik <b class="mono">0010</b>. Bukan nol, paket dibuang dan dikirim ulang.</p>' +
      '<div class="inti"><b>Inti:</b> checksum hanya <b>mendeteksi</b>, tidak memperbaiki.</div>' },
    { ch: 'Bab 5 · Kelemahan', vis: 'weak', html:
      '<span class="eyebrow">Bab 5</span><h2>Kelemahan checksum</h2>' +
      '<p>Penjumlahan tidak peduli urutan. Word yang <b>tertukar posisi</b> menghasilkan jumlah yang sama.</p>' +
      '<p>Dua bit di posisi yang sama bisa terbalik <b>berlawanan arah</b>, satu 0 jadi 1 dan satu 1 jadi 0. Jumlahnya tetap, jadi error lolos.</p>' +
      '<div class="inti"><b>Karena itu</b> lapisan jaringan lain memakai pengecekan yang lebih kuat, misalnya CRC di Ethernet.</div>' },
    { ch: 'Ringkasan', vis: 'summary', html:
      '<span class="eyebrow">Penutup</span><h2>Ringkasan</h2>' +
      '<ul class="pts"><li>Data adalah bit, dan noise bisa membaliknya.</li>' +
      '<li><b>Parity</b> menambah bit supaya jumlah bit 1 genap (even) atau ganjil (odd). Versi 2D bisa memperbaiki 1 bit error.</li>' +
      '<li><b>Checksum</b> menjumlahkan word dengan carry diputar balik, lalu membalik semua bit. Penerima harus mendapat 0000.</li>' +
      '<li>Keduanya punya pola error yang bisa lolos.</li></ul>' +
      '<div class="inti">Sudah paham? Coba langsung di game.</div>' }
  ];

  /* =========================================================
     BUKU
     ========================================================= */
  var root = null, idx = 0, busy = false, runner = Runner(), loopT = null, openFrom = null;

  function isNarrow() { return window.innerWidth <= 900; }

  function textPage(i) {
    var p = PAGES[i];
    return '<div class="pg-text">' + p.html + '<div class="pg-no">' + (i + 1) + ' / ' + PAGES.length + '</div></div>';
  }
  function visualPage(i) {
    return '<div class="pg-vis"><div class="stage" data-vis="' + PAGES[i].vis + '"></div>' +
      (PAGES[i].vis !== 'summary' && PAGES[i].vis !== 'stream' ? '<button class="btn btn-sm replay" data-book="replay">' + '<img src="' + IMG + 'ic-retry.webp" alt="">Ulangi animasi</button>' : '') + '</div>';
  }
  function fillToc(scope) {
    var toc = scope.querySelector('.toc');
    if (!toc) return;
    toc.innerHTML = PAGES.slice(1).map(function (p, k) {
      return '<li><button data-book="goto" data-p="' + (k + 1) + '"><span class="toc-no">' + (k + 1 < 10 ? '0' : '') + (k + 1) + '</span><span>' + p.ch + '</span></button></li>';
    }).join('');
  }

  function startVisual() {
    runner.clear(); clearTimeout(loopT);
    var stage = root.querySelector('.page.right .stage') || root.querySelector('.page.single .stage');
    if (!stage) return;
    var name = stage.dataset.vis;
    function run() {
      runner.clear();
      var dur = V[name](stage, runner);
      if (dur > 0) loopT = setTimeout(run, reduced ? 60000 : dur);
    }
    run();
  }

  function renderSpread(i) {
    var L = root.querySelector('.page.left'), Rr = root.querySelector('.page.right'), Sg = root.querySelector('.page.single');
    if (isNarrow()) {
      Sg.innerHTML = textPage(i) + visualPage(i);
      fillToc(Sg);
    } else {
      L.innerHTML = textPage(i); Rr.innerHTML = visualPage(i);
      fillToc(L);
    }
    root.querySelector('.bk-chapter').textContent = PAGES[i].ch;
    root.querySelector('.bk-count').textContent = (i + 1) + ' / ' + PAGES.length;
    root.querySelector('[data-book="prev"]').disabled = i === 0;
    var nx = root.querySelector('[data-book="next"]');
    nx.disabled = i === PAGES.length - 1;
    root.querySelector('.bk-progress span').style.width = ((i + 1) / PAGES.length * 100) + '%';
    startVisual();
  }

  function flipTo(target) {
    if (busy || target === idx || target < 0 || target >= PAGES.length) return;
    var dir = target > idx ? 1 : -1;
    play('flip', dir > 0 ? 1.1 : 0.9);
    if (reduced) { idx = target; renderSpread(idx); setHash(); return; }
    busy = true; runner.clear(); clearTimeout(loopT);
    var book = root.querySelector('.book'), fl = root.querySelector('.flipper');
    var front = fl.querySelector('.front'), back = fl.querySelector('.back');
    if (isNarrow()) {
      var Sg = root.querySelector('.page.single');
      front.innerHTML = Sg.innerHTML; back.innerHTML = '';
      fl.className = 'flipper full ' + (dir > 0 ? 'next' : 'prev');
      Sg.innerHTML = textPage(target) + visualPage(target); fillToc(Sg);
    } else {
      var L = root.querySelector('.page.left'), Rr = root.querySelector('.page.right');
      if (dir > 0) {
        front.innerHTML = Rr.innerHTML; back.innerHTML = textPage(target); fillToc(back);
        Rr.innerHTML = visualPage(target);
        fl.className = 'flipper next';
      } else {
        front.innerHTML = L.innerHTML; back.innerHTML = visualPage(target);
        L.innerHTML = textPage(target); fillToc(L);
        fl.className = 'flipper prev';
      }
    }
    void fl.offsetWidth;
    fl.classList.add('turning');
    book.classList.add('busy');
    setTimeout(function () {
      idx = target;
      fl.className = 'flipper'; front.innerHTML = ''; back.innerHTML = '';
      book.classList.remove('busy');
      busy = false;
      renderSpread(idx);
      setHash();
    }, 760);
  }

  function setHash() {
    var h = '#materi/' + (idx + 1);
    if (location.hash !== h) history.replaceState(null, '', h);
  }

  function build() {
    root = document.createElement('div');
    root.className = 'bk-overlay';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Buku materi');
    root.innerHTML =
      '<div class="bk-top">' +
      '<button class="btn btn-sm" data-book="close"><img src="' + IMG + 'ic-back.webp" alt="">Tutup</button>' +
      '<div class="bk-title"><span>Buku Materi</span><b class="bk-chapter"></b></div>' +
      '<button class="btn btn-sm" data-book="goto" data-p="0">Daftar isi</button>' +
      '</div>' +
      '<div class="bk-stage"><div class="book">' +
      '<div class="page left"></div><div class="page right"></div><div class="page single"></div>' +
      '<div class="spine" aria-hidden="true"></div>' +
      '<div class="flipper"><div class="face front"></div><div class="face back"></div></div>' +
      '</div></div>' +
      '<div class="bk-bottom">' +
      '<button class="btn" data-book="prev"><img src="' + IMG + 'ic-back.webp" alt="">Sebelumnya</button>' +
      '<div class="bk-mid"><span class="bk-count"></span><div class="bk-progress"><span></span></div></div>' +
      '<button class="btn btn-primary" data-book="next">Berikutnya<img class="flip-x" src="' + IMG + 'ic-back.webp" alt=""></button>' +
      '</div>';
    document.body.appendChild(root);

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]');
      if (!b || b.disabled) return;
      var a = b.dataset.book;
      if (a === 'next') flipTo(idx + 1);
      else if (a === 'prev') flipTo(idx - 1);
      else if (a === 'goto') flipTo(+b.dataset.p);
      else if (a === 'replay') startVisual();
      else if (a === 'close') close();
    });
    var touchX = null;
    root.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 60) flipTo(idx + (dx < 0 ? 1 : -1));
    });
  }

  function open(page, fromEl) {
    if (!root) build();
    idx = Math.max(0, Math.min(PAGES.length - 1, page || 0));
    openFrom = fromEl || null;
    document.documentElement.classList.add('bk-lock');
    function show() {
      root.classList.add('open');
      renderSpread(idx);
      setHash();
      var nx = root.querySelector('[data-book="next"]'); if (nx) nx.focus({ preventScroll: true });
    }
    if (fromEl && !reduced) {
      // kartu mengembang jadi layar penuh
      var r = fromEl.getBoundingClientRect(), ex = document.createElement('div');
      ex.className = 'bk-expander';
      ex.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
      document.body.appendChild(ex);
      requestAnimationFrame(function () { requestAnimationFrame(function () { ex.classList.add('grow'); }); });
      setTimeout(function () { show(); setTimeout(function () { ex.remove(); }, 260); }, 460);
    } else show();
  }

  function close() {
    if (!root || !root.classList.contains('open')) return;
    runner.clear(); clearTimeout(loopT);
    root.classList.remove('open');
    document.documentElement.classList.remove('bk-lock');
    history.replaceState(null, '', '#konsep');
    if (openFrom && !reduced) {
      var r = openFrom.getBoundingClientRect(), ex = document.createElement('div');
      ex.className = 'bk-expander grow';
      document.body.appendChild(ex);
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        ex.classList.remove('grow');
        ex.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
        ex.classList.add('shrink');
      }); });
      setTimeout(function () { ex.remove(); }, 480);
    }
  }

  document.addEventListener('keydown', function (e) {
    if (!root || !root.classList.contains('open')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); flipTo(idx + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); flipTo(idx - 1); }
    else if (e.key === 'Escape') close();
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open-book]');
    if (!t) return;
    e.preventDefault();
    open(+t.dataset.openBook, t.closest('.mcard') || t);
  });

  function fromHash() {
    var m = /^#materi(?:\/(\d+))?$/.exec(location.hash);
    if (m) {
      var p = m[1] ? +m[1] - 1 : 0;
      if (root && root.classList.contains('open')) { if (p !== idx) flipTo(p); }
      else open(p);
    } else if (root && root.classList.contains('open')) close();
  }
  window.addEventListener('hashchange', fromHash);
  var lastNarrow = isNarrow();
  window.addEventListener('resize', function () {
    if (root && root.classList.contains('open') && isNarrow() !== lastNarrow && !busy) { lastNarrow = isNarrow(); renderSpread(idx); }
  });
  if (/^#materi/.test(location.hash)) document.addEventListener('DOMContentLoaded', fromHash);

  window.Book = { open: open, close: close, pages: PAGES.length };
})();
