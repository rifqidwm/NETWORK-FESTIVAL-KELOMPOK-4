/* Daftar soal. Cukup isi `data` (X=1, O=0) dan posisi `errors`.
   Bit parity dihitung otomatis oleh kode, jadi tidak mungkin salah hitung.
   Koordinat errors = [baris, kolom] pada grid lengkap, mulai dari 0.
   Baris/kolom ke-n (terakhir) adalah parity. */
(function (root) {
  'use strict';
  var LEVELS = [
    {
      id: 1, title: 'Pemanasan', size: '3×3', tutorial: true,
      story: 'Paket pertama dari server. Petunjuk sudah menyala: angka di kanan dan bawah papan menunjukkan jumlah X tiap baris dan kolom.',
      data: [[1, 0, 1], [0, 1, 0], [1, 0, 0]],
      errors: [[1, 1]],
      lesson: 'Cukup 1 baris ganjil dan 1 kolom ganjil untuk menemukan letak error. Itulah kelebihan parity 2D dibanding parity 1D.'
    },
    {
      id: 2, title: 'Paket Kedua', size: '3×3',
      story: 'Petunjuk sekarang mati. Hitung sendiri jumlah X di tiap baris dan kolom, termasuk kotak kuning.',
      data: [[0, 1, 1], [1, 1, 0], [0, 0, 1]],
      errors: [[0, 2]],
      lesson: 'Error di pinggir papan tetap ketemu dengan cara yang sama: perpotongan baris dan kolom yang ganjil.'
    },
    {
      id: 3, title: 'Sinyal Lemah', size: '3×3',
      story: 'Paket ini lewat jalur dengan sinyal lemah. Periksa semuanya, jangan lewatkan kotak kuning.',
      data: [[1, 1, 0], [0, 1, 1], [1, 0, 1]],
      errors: [[1, 3]],
      lesson: 'Bit parity juga ikut dikirim, jadi bit parity juga bisa rusak. Datanya sendiri aman.'
    },
    {
      id: 4, title: 'Paket Misterius', size: '3×3',
      story: 'Paket ini datang dari jalur yang biasanya stabil. Rusak atau tidak?',
      data: [[1, 0, 0], [1, 1, 1], [0, 1, 0]],
      errors: [],
      lesson: 'Kalau semua baris dan kolom genap, penerima menganggap paket aman dan tidak perlu mengubah apa pun.'
    },
    {
      id: 5, title: 'Hujan Deras', size: '3×3',
      story: 'Hujan deras mengganggu kabel di jalan. Temukan kerusakannya.',
      data: [[0, 0, 1], [1, 0, 1], [1, 1, 1]],
      errors: [[3, 0]],
      lesson: 'Baris parity di bawah juga bisa kena noise. Polanya tetap 1 baris ganjil dan 1 kolom ganjil.'
    },
    {
      id: 6, title: 'Kabel Tua', size: '3×3',
      story: 'Kabelnya sudah tua dan sering bermasalah. Kotak mana yang jadi korban?',
      data: [[1, 1, 1], [0, 0, 1], [1, 0, 0]],
      errors: [[3, 3]],
      lesson: 'Kotak pojok adalah parity dari parity. Dia ikut menjaga baris parity dan kolom parity sekaligus.'
    },
    {
      id: 7, title: 'Naik Level 4×4', size: '4×4',
      story: 'Paketnya makin besar, tapi caranya tetap sama.',
      data: [[1, 0, 1, 1], [0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 1, 1]],
      errors: [[2, 1]],
      lesson: 'Semakin besar datanya, bit parity yang dibutuhkan tetap sedikit: 1 per baris, 1 per kolom, plus 1 pojok.'
    },
    {
      id: 8, title: 'Badai Petir', size: '4×4',
      story: 'Petir menyambar kabel. Bisa jadi kerusakannya lebih parah dari biasanya.',
      data: [[0, 1, 1, 0], [1, 0, 0, 1], [1, 1, 1, 0], [0, 1, 0, 1]],
      errors: [[1, 0], [1, 3]],
      lesson: '2 error terdeteksi karena ada yang ganjil, tapi polanya tidak menunjuk 1 kotak. Penerima harus minta kirim ulang.'
    },
    {
      id: 9, title: 'Bos 5×5', size: '5×5',
      story: 'Paket terbesar hari ini. Tetap tenang dan hitung satu per satu.',
      data: [[1, 0, 0, 1, 1], [0, 1, 1, 0, 1], [1, 1, 0, 0, 0], [0, 0, 1, 1, 1], [1, 0, 1, 0, 1]],
      errors: [[3, 2]],
      lesson: 'Sebesar apa pun papannya, 1 bit error selalu bisa ditemukan dan diperbaiki dengan parity 2D.'
    },
    {
      id: 10, title: 'Paket Terakhir', size: '4×4',
      story: 'Paket penutup. Periksa dengan teliti sebelum mengambil keputusan.',
      data: [[1, 0, 1, 0], [0, 1, 1, 1], [1, 1, 0, 0], [0, 0, 1, 1]],
      errors: [[0, 0], [0, 2], [2, 0], [2, 2]],
      lesson: '4 error yang membentuk sudut persegi saling menutupi, jadi parity 2D tidak bisa melihatnya.'
    }
  ];
  root.LEVELS = LEVELS;
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
