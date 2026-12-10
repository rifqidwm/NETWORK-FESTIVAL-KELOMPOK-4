/* Gerbang Parity: logika inti simple parity (parity 1D).
   Paket = DATA_BITS bit data + 1 bit parity di ujung kanan.
   Tiap paket punya aturan:
     'even' (parity genap)  = jumlah bit 1 di seluruh paket harus genap
     'odd'  (parity ganjil) = jumlah bit 1 di seluruh paket harus ganjil */
(function (root) {
  'use strict';

  var DATA_BITS = 7;
  var ROUNDS = 10;      // jumlah paket per permainan
  var INTACT = 4;       // paket utuh di antara 9 paket biasa (sisanya error 1 bit)
  var ODD_COUNT = 5;    // banyak paket beraturan ganjil dari 10 paket (sisanya genap)

  function countOnes(bits) { return bits.reduce(function (a, b) { return a + b; }, 0); }

  // Bit parity dipilih pengirim supaya total bit 1 sesuai aturan.
  // even: data ganjil -> 1, data genap -> 0.  odd: kebalikannya.
  function parityBit(data, rule) {
    var p = countOnes(data) % 2;
    return rule === 'odd' ? 1 - p : p;
  }

  function withParity(data, rule) { return data.concat(parityBit(data, rule)); }

  function flip(bits, positions) {
    var o = bits.slice();
    positions.forEach(function (i) { o[i] ^= 1; });
    return o;
  }

  // Hasil pemeriksaan penerima: 'ok' kalau jumlah bit 1 sesuai aturan, 'error' kalau tidak
  function check(packet, rule) {
    var even = countOnes(packet) % 2 === 0;
    return (rule === 'odd' ? !even : even) ? 'ok' : 'error';
  }

  function randInt(rng, n) { return Math.floor(rng() * n); }

  function randomData(rng) {
    var d = [];
    for (var i = 0; i < DATA_BITS; i++) d.push(randInt(rng, 2));
    return d;
  }

  // Pilih `count` posisi berbeda dari 0..len-1
  function pickPositions(rng, len, count) {
    var pool = [], out = [];
    for (var i = 0; i < len; i++) pool.push(i);
    for (var k = 0; k < count; k++) out.push(pool.splice(randInt(rng, pool.length), 1)[0]);
    return out.sort(function (a, b) { return a - b; });
  }

  function shuffle(rng, a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(rng, i + 1), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Buat 1 paket. errors = banyak bit yang dibalik noise (0, 1, atau 2).
     rule = 'even' atau 'odd' (default 'even'). */
  function makePacket(rng, errors, rule) {
    rule = rule || 'even';
    var original = withParity(randomData(rng), rule);
    var flipped = pickPositions(rng, original.length, errors);
    var received = flip(original, flipped);
    return {
      rule: rule,
      original: original,
      received: received,
      flipped: flipped,          // posisi bit yang rusak (dihitung dari 0)
      errors: errors,
      expected: check(received, rule), // jawaban yang benar menurut aturan parity
      twist: errors >= 2 && check(received, rule) === 'ok'
    };
  }

  /* Satu permainan: 9 paket acak (4 utuh + 5 error 1 bit, urutan diacak)
     lalu paket ke-10 = plot twist, 2 bit rusak tapi tetap lolos pemeriksaan.
     Aturan tiap paket diacak: 5 genap + 5 ganjil, paket pertama selalu genap
     supaya pemain mulai dari aturan yang paling umum. */
  function buildRound(rng) {
    rng = rng || Math.random;
    var kinds = [];
    for (var i = 0; i < ROUNDS - 1; i++) kinds.push(i < INTACT ? 0 : 1);
    shuffle(rng, kinds);
    kinds.push(2);
    var rules = [];
    for (var r = 0; r < ROUNDS; r++) rules.push(r < ODD_COUNT ? 'odd' : 'even');
    shuffle(rng, rules);
    if (rules[0] === 'odd') {
      var j = rules.indexOf('even');
      rules[j] = 'odd'; rules[0] = 'even';
    }
    return kinds.map(function (k, idx) { return makePacket(rng, k, rules[idx]); });
  }

  /* Menilai jawaban pemain. answer: 'ok' | 'error' | 'timeout' */
  function judge(p, answer) {
    if (answer === 'timeout') return { correct: false, code: 'timeout' };
    var correct = answer === p.expected;
    var code;
    if (p.twist) code = correct ? 'twist-ok' : 'twist-error';
    else if (p.expected === 'ok') code = correct ? 'ok-correct' : 'ok-wrong';
    else code = correct ? 'error-correct' : 'error-wrong';
    return { correct: correct, code: code };
  }

  var api = {
    DATA_BITS: DATA_BITS, ROUNDS: ROUNDS,
    countOnes: countOnes, parityBit: parityBit, withParity: withParity, flip: flip,
    check: check, makePacket: makePacket, buildRound: buildRound, judge: judge
  };
  root.SimpleParity = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
