# Kelompok 4 - Parity Check & Checksum

Web booth berisi 2 game: **Tic-Tac-Parity** (parity 2D) dan **Checkpoint Kurir** (internet checksum).

## Cara menjalankan
1. Ekstrak zip.
2. Buka `index.html` di Chrome atau Edge. **Tidak perlu internet, tidak perlu server.**
3. Tekan `F11` untuk layar penuh.

## Sebelum tiap pengunjung (panitia)
- **Tic-Tac-Parity**: di menu game, klik *"Pengunjung baru? Reset skor"* **2 kali**.
- **Checkpoint Kurir**: skor tidak perlu direset. Pengunjung cukup menyimpan nama di papan peringkat. Untuk mengosongkan papan, buka Papan Peringkat lalu klik tombol reset **2 kali**.

## Halaman
| File | Isi |
|---|---|
| `index.html` | Landing page, pilih game, dan **Buku Materi** (kartu materi mengembang jadi buku layar penuh, alamat `#materi/1` sampai `#materi/11`) |
| `parity.html` | Tic-Tac-Parity: 10 level + mode Buat Soal Sendiri |
| `checksum.html` | Checkpoint Kurir: Misi 1 Pabrik Pengirim (bikin checksum), Misi 2 Gerbang Penerima (6 paket), mode Normal/Jago, papan peringkat |

## Yang sering diubah
| Mau ubah | Lokasi |
|---|---|
| Nama kelompok | `index.html` (tag `<title>`, navbar `.brand-txt`, footer) dan `<title>` di `parity.html`, `checksum.html` |
| Soal level parity | `js/levels.js` (isi `data` dan `errors`, parity dihitung otomatis) |
| Durasi per paket checksum (Misi 2) | `TIME` di `js/checksum-app.js` (default 40 detik) |
| Warna | variabel di bagian atas `css/common.css` |

## Struktur
```
index.html, parity.html, checksum.html
css/common.css     design system bersama (warna, tombol, panel)
css/landing.css, css/parity.css, css/checksum.css
js/parity.js       logika parity 2D
js/levels.js       daftar level
js/checksum.js     logika checksum
js/parity-app.js, js/checksum-app.js   tampilan dan alur game
assets/img/        aset clay (WebP transparan)
assets/bg/         background halaman (hanya tampil di layar lebar)
assets/fonts/      font Nunito (lisensi OFL)
```

## Konsep checksum di game (versi 4 bit)
1. Data dipecah jadi word 4 bit.
2. Semua word dijumlahkan biner. Carry yang keluar dari bit paling kiri **diputar balik** ke bit paling kanan (di game: tombol carry mengalir lewat pipa).
3. Hasil jumlah **dibalik semua bitnya** = checksum.
4. Penerima menjumlahkan semua word + checksum. Hasil 1111, dibalik 0000 = utuh.

Di internet (header IPv4, TCP, UDP) caranya sama, hanya word-nya 16 bit.

## Efek suara
Bisa dimatikan lewat tombol **Suara** atau tombol **M** di keyboard. Suara dibuat langsung oleh kode (Web Audio), tanpa file.

## Buku Materi
- Buka lewat kartu di bagian **Materi** pada landing page, atau langsung ke `index.html#materi/1`.
- Balik halaman: tombol **Berikutnya/Sebelumnya**, panah kiri/kanan keyboard, atau geser di HP. **Esc** untuk menutup.
- Isi 11 halaman: bit, noise, parity bit, parity 2D, batas parity 2D, checksum (penjumlahan, membalik bit, pemeriksaan, kelemahan), ringkasan. Teks ada di array `PAGES` di `js/book.js`.

## Latar pabrik
Latar bergerak di Checkpoint Kurir dibuat oleh `js/factory-bg.js` (SVG + CSS, tanpa gambar latar). Otomatis disembunyikan di layar HP.
