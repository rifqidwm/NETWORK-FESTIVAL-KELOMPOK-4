/* Checkpoint Kurir: logika inti internet checksum versi 4 bit.
   1. Data dipecah jadi word 4 bit.
   2. Semua word dijumlahkan biner. Carry yang keluar dari bit paling kiri diputar balik
      dan ditambahkan ke bit paling kanan (wraparound, one's complement sum).
   3. Checksum = hasil jumlah yang dibalik semua bitnya (one's complement).
   4. Penerima menjumlahkan semua word + checksum. Utuh → 1111, dibalik → 0000. */
(function (root) {
  'use strict';
  var MAX = 15;

  // Lipat total besar ke rentang 0..15 (kurangi 15 berulang)
  function fold(s) {
    var k = 0;
    while (s > MAX) { s -= MAX; k++; }
    return { value: s, folds: k };
  }

  function sum(nums) { return nums.reduce(function (a, b) { return a + b; }, 0); }
  function onesSum(nums) { return fold(sum(nums)).value; }

  // Tambah 1 langkah dengan wraparound carry (a, b masing-masing 0..15)
  function wrapAdd(a, b) {
    var raw = a + b;
    return raw > MAX ? { raw: raw, value: raw - MAX, carry: true } : { raw: raw, value: raw, carry: false };
  }

  function complement(v) { return (~v) & MAX; }
  function checksumOf(data) { return complement(onesSum(data)); }

  /* Satu langkah penjumlahan biner untuk ditampilkan di Mesin Penjumlah.
     carryRow[i] = carry yang masuk ke kolom bit i (0 = paling kanan).
     overflow = carry yang keluar dari bit paling kiri (harus diputar balik). */
  function addStep(a, b) {
    var c = 0, carryRow = [0, 0, 0, 0];
    for (var i = 0; i < 4; i++) {
      carryRow[i] = c;
      var s = ((a >> i) & 1) + ((b >> i) & 1) + c;
      c = s >> 1;
    }
    var low = (a + b) & MAX;
    return { a: a, b: b, raw: a + b, low: low, overflow: c, carryRow: carryRow, result: low + c };
  }
  function verify(data, ck) { return onesSum(data.concat([ck])) === MAX; }
  function bits(v) { return [8, 4, 2, 1].map(function (b) { return (v & b) ? 1 : 0; }); }
  function bin(v) { return bits(v).join(''); }

  function randInt(rand, lo, hi) { return lo + Math.floor(rand() * (hi - lo + 1)); }
  function shuffle(rand, a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Tipe paket:
     ok         = utuh                        → TERIMA
     flip       = 1 angka data berubah        → TOLAK
     cksum      = label checksum berubah      → TOLAK
     swap       = 2 angka tertukar posisi     → lolos checksum (TERIMA, plot twist)
     compensate = 2 angka berubah saling tutup → lolos checksum (TERIMA, plot twist)
     Data dibatasi 1..14 supaya tidak ada kasus 0 vs 15 (dua bentuk "nol" di one's complement). */
  function makePacket(type, len, rand) {
    rand = rand || Math.random;
    for (var attempt = 0; attempt < 1000; attempt++) {
      var data = [], i, j, v;
      for (i = 0; i < len; i++) data.push(randInt(rand, 1, 14));
      var ck = checksumOf(data);
      var rd = data.slice(), rck = ck, changes = [];

      if (type === 'flip') {            // noise membalik 1 bit di salah satu word data
        i = randInt(rand, 0, len - 1);
        var k = randInt(rand, 0, 3);
        rd[i] = data[i] ^ (1 << k);
        changes.push({ kind: 'data', index: i, from: data[i], to: rd[i], bit: k });
      } else if (type === 'cksum') {    // noise membalik 1 bit di checksum
        var kc = randInt(rand, 0, 3);
        rck = ck ^ (1 << kc);
        changes.push({ kind: 'checksum', from: ck, to: rck, bit: kc });
      } else if (type === 'swap') {
        var pairs = [];
        for (i = 0; i < len; i++) for (j = i + 1; j < len; j++) if (data[i] !== data[j]) pairs.push([i, j]);
        if (!pairs.length) continue;
        var pr = pairs[randInt(rand, 0, pairs.length - 1)];
        rd[pr[0]] = data[pr[1]]; rd[pr[1]] = data[pr[0]];
        changes.push({ kind: 'swap', i: pr[0], j: pr[1], a: data[pr[0]], b: data[pr[1]] });
      } else if (type === 'compensate') { // 2 bit di posisi sama terbalik berlawanan arah (0→1 dan 1→0)
        var opts = [];
        for (i = 0; i < len; i++) for (j = 0; j < len; j++) {
          if (i === j) continue;
          for (var b = 0; b < 4; b++) if (!((data[i] >> b) & 1) && ((data[j] >> b) & 1)) opts.push([i, j, b]);
        }
        if (!opts.length) continue;
        var o = opts[randInt(rand, 0, opts.length - 1)];
        rd[o[0]] = data[o[0]] | (1 << o[2]); rd[o[1]] = data[o[1]] & ~(1 << o[2]);
        changes.push({ kind: 'data', index: o[0], from: data[o[0]], to: rd[o[0]], bit: o[2] });
        changes.push({ kind: 'data', index: o[1], from: data[o[1]], to: rd[o[1]], bit: o[2] });
      } else if (type !== 'ok') {
        throw new Error('tipe paket tidak dikenal: ' + type);
      }

      var valid = verify(rd, rck);
      var tampered = changes.length > 0;
      return {
        type: type,
        original: { data: data, ck: ck },
        received: { data: rd, ck: rck },
        changes: changes,
        valid: valid,
        tampered: tampered,
        expected: valid ? 'accept' : 'reject',
        twist: valid && tampered
      };
    }
    throw new Error('gagal membuat paket ' + type);
  }

  // Misi Penerima = 6 paket: 3 pertama berisi 3 word, 3 terakhir 4 word dengan 2 jebakan
  function buildShift(rand) {
    rand = rand || Math.random;
    var plan = ['ok'].concat(shuffle(rand, ['flip', 'cksum'])).map(function (t) { return { type: t, len: 3 }; })
      .concat(shuffle(rand, ['swap', 'compensate', 'flip']).map(function (t) { return { type: t, len: 4 }; }));
    return plan.map(function (p) { return makePacket(p.type, p.len, rand); });
  }

  // Soal Misi Pengirim: 3 word data yang dijamin memunculkan minimal 1 carry
  function makeSenderTask(rand) {
    rand = rand || Math.random;
    for (var t = 0; t < 1000; t++) {
      var data = [randInt(rand, 3, 14), randInt(rand, 3, 14), randInt(rand, 3, 14)];
      var acc = 0, carries = 0;
      data.forEach(function (w) { var st = addStep(acc, w); carries += st.overflow; acc = st.result; });
      if (carries >= 1 && acc !== MAX) return { data: data, sum: acc, ck: complement(acc), carries: carries };
    }
    throw new Error('gagal membuat soal pengirim');
  }

  // decision: 'accept' | 'reject' | 'timeout'
  function judge(p, decision) {
    if (decision === 'timeout') return { correct: false, code: 'timeout' };
    var correct = decision === p.expected;
    var code;
    if (correct) code = decision === 'reject' ? 'caught' : (p.twist ? 'twist-accept' : 'ok-accept');
    else if (decision === 'accept') code = 'missed';
    else code = p.twist ? 'twist-reject' : 'false-alarm';
    return { correct: correct, code: code };
  }

  var api = {
    MAX: MAX, fold: fold, sum: sum, onesSum: onesSum, wrapAdd: wrapAdd,
    complement: complement, addStep: addStep, checksumOf: checksumOf, verify: verify, bits: bits, bin: bin,
    makePacket: makePacket, buildShift: buildShift, makeSenderTask: makeSenderTask, judge: judge, shuffle: shuffle
  };
  root.Checksum = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
