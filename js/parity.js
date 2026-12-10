/* Tic-Tac-Parity: logika inti parity 2D (even parity).
   Grid lengkap berukuran (n+1) x (m+1): n x m data, kolom terakhir = parity baris,
   baris terakhir = parity kolom, pojok kanan bawah = parity dari parity.
   Nilai: 1 = X, 0 = O. */
(function (root) {
  'use strict';

  function clone(g) { return g.map(function (r) { return r.slice(); }); }

  // Tambahkan parity genap ke data n x m, hasil (n+1) x (m+1)
  function withParity(data) {
    var g = data.map(function (row) {
      var p = row.reduce(function (a, b) { return a ^ b; }, 0);
      return row.concat(p);
    });
    var cols = g[0].length, last = [];
    for (var c = 0; c < cols; c++) {
      var p = 0;
      for (var r = 0; r < g.length; r++) p ^= g[r][c];
      last.push(p);
    }
    g.push(last);
    return g;
  }

  function flipCells(g, cells) {
    var o = clone(g);
    cells.forEach(function (rc) { o[rc[0]][rc[1]] ^= 1; });
    return o;
  }

  function rowSum(g, r) { return g[r].reduce(function (a, b) { return a + b; }, 0); }
  function colSum(g, c) { var s = 0; for (var r = 0; r < g.length; r++) s += g[r][c]; return s; }

  // Cari baris & kolom yang jumlah X-nya ganjil (termasuk bit parity)
  function diagnose(g) {
    var badRows = [], badCols = [];
    for (var r = 0; r < g.length; r++) if (rowSum(g, r) % 2) badRows.push(r);
    for (var c = 0; c < g[0].length; c++) if (colSum(g, c) % 2) badCols.push(c);
    var status = 'ok';
    if (badRows.length || badCols.length) {
      status = (badRows.length === 1 && badCols.length === 1) ? 'single' : 'multi';
    }
    return {
      badRows: badRows,
      badCols: badCols,
      status: status, // ok | single | multi
      suspect: status === 'single' ? [badRows[0], badCols[0]] : null
    };
  }

  function diff(a, b) {
    var out = [];
    for (var r = 0; r < a.length; r++)
      for (var c = 0; c < a[r].length; c++)
        if (a[r][c] !== b[r][c]) out.push([r, c]);
    return out;
  }

  function equal(a, b) { return diff(a, b).length === 0; }

  /* Menilai jawaban pemain.
     verdict: 'fix'      = pemain membalik kotak lalu cek perbaikan
              'none'     = pemain bilang paket aman
              'unfix'    = pemain bilang error > 1, tidak bisa diperbaiki
     Return { valid, correct, code, errors (jumlah bit rusak sebenarnya), twist, lucky } */
  function evaluate(o) {
    var original = o.original, received = o.received, current = o.current;
    var k = diff(received, original).length;       // jumlah error sebenarnya
    var flips = diff(current, received).length;    // kotak yang dibalik pemain (bersih)
    var dRecv = diagnose(received);
    var res = { valid: true, correct: false, code: '', errors: k, twist: false, lucky: false };

    if (o.verdict === 'fix') {
      if (flips === 0) { res.valid = false; res.code = 'no-flip'; return res; }
      if (equal(current, original)) {
        res.correct = true;
        if (k >= 2) { res.lucky = true; res.code = 'fixed-lucky'; }
        else res.code = 'fixed';
        return res;
      }
      res.code = diagnose(current).status === 'ok' ? 'parity-ok-wrong' : 'still-odd';
      return res;
    }

    // Tombol vonis menilai paket awal, jadi tidak boleh ada kotak yang sudah dibalik
    if (flips > 0) { res.valid = false; res.code = 'has-flips'; return res; }

    if (o.verdict === 'none') {
      if (dRecv.status === 'ok') {
        res.correct = true;
        if (k > 0) { res.twist = true; res.code = 'none-twist'; }
        else res.code = 'none-correct';
      } else res.code = 'none-wrong';
      return res;
    }

    if (o.verdict === 'unfix') {
      if (dRecv.status === 'multi') { res.correct = true; res.code = 'unfix-correct'; }
      else if (dRecv.status === 'single') res.code = 'unfix-wrong-single';
      else res.code = 'unfix-wrong-ok';
      return res;
    }

    throw new Error('verdict tidak dikenal: ' + o.verdict);
  }

  // Jawaban yang diharapkan untuk sebuah paket (dipakai untuk "tunjukkan jawaban" dan test)
  function expectedAnswer(original, received) {
    var k = diff(received, original).length;
    var d = diagnose(received);
    if (d.status === 'ok') return k === 0 ? 'none' : 'none-twist';
    if (d.status === 'single') {
      // Dengan >= 3 error, pola bisa menipu seolah 1 error
      return k === 1 ? 'fix' : 'misleading';
    }
    return 'unfix';
  }

  var api = {
    clone: clone, withParity: withParity, flipCells: flipCells,
    rowSum: rowSum, colSum: colSum, diagnose: diagnose,
    diff: diff, equal: equal, evaluate: evaluate, expectedAnswer: expectedAnswer
  };
  root.Parity = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
