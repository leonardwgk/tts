# Clash of ISG 2026 — Grand Final TTS

Aplikasi Teka-Teki Silang untuk empat Kingdom. Panel operator mengendalikan layar proyektor, klasemen, hitung mundur, dan efek suara dari satu komputer. Paket **Babak Utama** berisi 10 soal yang langsung bisa dimainkan.

## Jalankan di komputer Anda

Pasang [Git](https://git-scm.com/downloads) dan [Node.js](https://nodejs.org/) versi LTS (Node.js 20.19+ pada seri 20 atau 22.12+). Kemudian jalankan:

```sh
git clone https://github.com/leonardwgk/tts.git
cd tts
npm ci
npm run dev
```

1. Buka [Panel Operator](http://localhost:5173/control) di Chrome, Edge, Firefox, atau Safari versi terbaru.
2. Klik **Buka Layar Proyektor (Stage)**. Jika terbuka sebagai tab, pindahkan tab itu ke jendela baru, tarik ke monitor proyektor, lalu gunakan mode layar penuh browser. Anda juga bisa langsung membuka [Layar Panggung](http://localhost:5173/stage).
3. Gunakan **browser dan profil yang sama** untuk kedua jendela. Gunakan alamat yang sama persis, termasuk host dan port. Pertahankan terminal dan panel operator dalam keadaan terbuka selama acara.
4. Klik **Aktifkan audio** di panel operator, lalu uji **Benar**. Arahkan keluaran audio komputer ke sistem suara ruangan. Setelah memuat ulang panel operator, aktifkan lagi audio agar bunyi hitung mundur bisa diputar.

Koneksi internet dibutuhkan untuk mengunduh dependensi saat pemasangan. Selama pertandingan, server lokal menyajikan aplikasi, font, dan aset. Audio bawaan dibuat oleh browser, dan file audio kustom diputar dari penyimpanan lokal.

## Kendali pertandingan

- **Skor Kingdom.** Tambahkan **+40** untuk jawaban benar dan **+10** untuk bonus kata, atau kurangi **−20** untuk penalti. Kolom **Poin khusus** menambahkan atau mengurangi jumlah yang dimasukkan dari skor saat ini. Masukkan total Sprint sebagai penambahan saat skor masih nol. Klasemen diurutkan dari skor tertinggi. Jika skor seri, urutan awalnya adalah PEKKA, Golem, Yeti, lalu Giant. Gunakan penyesuaian poin untuk memasukkan hasil tie-breaker sebelum memainkan fanfare.
- **Kendali Soal.** Pilih **Mendatar** atau **Menurun**. Klik **Sorot Soal** untuk menampilkan petunjuk, kemudian **Buka Jawaban** untuk membalik huruf satu per satu. **Sembunyikan** menutup kembali kata tersebut. Huruf yang juga termasuk dalam kata lain yang sudah dibuka tetap terlihat.
- **Hitung Mundur.** Pilih **10 dtk**, **60 dtk**, atau **20 mnt**, lalu klik **Mulai**. **Jeda** mempertahankan waktu tersisa. **Reset** mengembalikan waktu ke durasi awal. Bunyi detik mulai pada lima detik terakhir, diikuti nada saat waktu habis.
- **Efek Suara.** **Picu TETOT!** menyalakan buzzer dan overlay panggung selama dua detik. **Fanfare Juara** menampilkan konfeti dan nama Kingdom di peringkat J1. Efek suara dan perubahan skor dikendalikan secara terpisah.

## Ganti atau tambahkan audio

1. Di panel operator, buka **Soundboard**. Klik **Ganti** di samping efek yang ingin diubah, lalu pilih file audio. Tombol putar menguji suara dari panel ini. Untuk mengembalikan efek bawaan, klik tombol pulihkan di samping file.
2. Di **Suara tambahan**, isi **Nama tombol**, pilih file, lalu klik **Tambah suara**. Tombolnya muncul di bagian **Efek Suara** pada tab **Pertandingan**.
3. Gunakan **Hentikan audio** untuk menghentikan suara yang sedang diputar. Memutar efek pertandingan lain menggantikan efek yang sedang diputar. Jika bunyi detik terakhir diganti, setiap detik memutar hingga 0,95 detik pertama file tersebut.

Gunakan file audio yang didukung browser, seperti MP3 atau WAV, maksimal 15 MB dan 2 menit per file. File dan tombol disimpan di IndexedDB pada profil browser dan alamat aplikasi yang digunakan. Ekspor JSON paket soal hanya memuat soal dan tata letaknya. Siapkan file audio di komputer yang akan dipakai saat acara.

## Siapkan paket soal sendiri

1. Buka **Paket Soal** dan isi nama paket. Masukkan 1–24 soal. Setiap jawaban harus unik dan berupa satu kata A–Z dengan maksimal 24 huruf. Isi petunjuk dan, jika diperlukan, penjelasan yang akan tampil setelah jawaban dibuka.
2. Klik **Buat Ulang Tata Letak** untuk menghasilkan kisi dan memeriksa pratinjau. Klik lagi untuk mencoba susunan lain. Jika beberapa kata tidak bisa dipertemukan secara legal dalam hasil generator, kata-kata itu muncul di kelompok terpisah.
3. Klik **Terapkan ke Panggung** untuk mengganti paket aktif. **Ekspor JSON** menyimpan paket yang sedang dipratinjau, termasuk seed untuk mengembalikan susunannya. **Impor JSON** menerapkan file paket yang dipilih. Saat soal sedang disorot atau sudah ada jawaban terbuka, penggantian paket meminta konfirmasi.

Skor dan waktu dipertahankan saat paket diganti. File JSON memuat kunci jawaban, jadi simpan di sisi operator. Gunakan **Ekspor JSON** atau terapkan paket untuk menyimpan hasil edit sebelum memuat ulang halaman.

## Build dan uji lokal

```sh
npm run build
npm run preview
```

Buka [panel operator hasil build](http://localhost:4173/control) dan [layar panggung hasil build](http://localhost:4173/stage). Untuk hosting statis, sajikan folder `dist/` dan arahkan permintaan `/stage` serta `/control` ke `index.html`.

Untuk menjalankan pengujian browser otomatis:

```sh
npx playwright install chromium
npm test
```

Lakukan gladi bersih sebelum acara. Buka kedua jendela, sorot dan buka satu soal, cek perubahan skor, jalankan timer 10 detik, dan uji TETOT serta fanfare. Muat ulang kedua halaman untuk memastikan progres pulih.

## Penyimpanan dan sinkronisasi

`BroadcastChannel` mengirim pembaruan antarjendela pada origin dan profil browser yang sama. `localStorage` menyimpan paket aktif, jawaban terbuka, skor, dan timer. Timer aktif menggunakan batas waktu absolut sehingga terus berjalan selama pemuatan ulang. Jalankan satu panel operator untuk menghindari perubahan serentak. Progres terpisah antara server dev dan preview karena portnya berbeda.

Layar panggung menyembunyikan kunci jawaban dan tombol operator dari tampilan. Gunakan penyiapan ini untuk satu komputer yang dikendalikan operator karena browser yang menjalankan aplikasi menyimpan paket lengkap, termasuk jawaban. Waktu pengiriman antarjendela bergantung pada penjadwalan dan beban browser.
