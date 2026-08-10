# Rencana Fitur Lanjutan IBL Analytics

> Status: **Rencana** | Ditinjau: **10 Agustus 2026**

## Status Dokumen

Dokumen ini merupakan roadmap awal. Seluruh fitur di bawah masih berstatus
**rencana** dan belum diimplementasikan, kecuali komponen data dasar yang sudah
tersedia pada extractor, Neon, dan dashboard saat ini.

Tujuan roadmap adalah menentukan urutan pengembangan berdasarkan nilai untuk
analis/pelatih, kesiapan data, risiko kesalahan interpretasi, dan kompleksitas
implementasi.

## Prinsip Pengembangan

- Statistik utama tetap berasal dari data terstruktur yang dapat diaudit.
- Box score final menjadi acuan untuk total statistik pertandingan.
- Shot location digunakan sebagai data lokasi dan divalidasi terhadap FGA/FGM.
- Data `needs_review` tidak dibuang dan harus dapat disertakan atau dikecualikan.
- PBP ambigu tidak boleh dipaksakan menjadi satu event.
- Rekomendasi harus menampilkan ukuran sampel dan tidak dianggap sebagai
  keputusan mutlak pelatih.
- Frontend tidak mengakses Neon secara langsung; akses data tetap melalui
  backend/query server.

## 1. Perbandingan Pemain

### Tujuan

Membandingkan dua atau lebih pemain dalam satu musim, antar musim, atau pada
kondisi pertandingan tertentu.

### Rencana Data

- games dan minutes;
- points, rebounds, assists, steals, dan blocks;
- efficiency, eFG%, dan TS%;
- plus-minus;
- shot profile 2P/3P;
- distribusi serta akurasi area tembakan;
- statistik per game dan per 40 menit;
- tren pertandingan terakhir;
- performa melawan tim tertentu;
- perbandingan antar musim.

### Batasan

- wajib tersedia filter minimum games/minutes;
- pemain dengan sampel kecil harus diberi indikator;
- data shot review harus ditandai atau dapat dikecualikan.

### Kesiapan

**Tinggi.** Sebagian besar data dan metrik sudah tersedia.

## 2. Laporan Pertandingan Otomatis

### Tujuan

Menghasilkan laporan pertandingan yang konsisten setelah data selesai diimpor.

### Rencana Isi

- skor akhir dan skor per period/overtime;
- perbandingan statistik kedua tim;
- pemain dengan kontribusi utama;
- faktor kemenangan dari shooting, rebound, turnover, dan free throw;
- perubahan momentum berdasarkan PBP;
- shot chart dan area tembakan;
- lineup penting;
- status kualitas data;
- ringkasan teks otomatis;
- export PDF.

### Metode Awal

Versi pertama memakai template dan aturan terstruktur. AI hanya dapat digunakan
untuk memperhalus narasi; seluruh angka dan kesimpulan dasar harus berasal dari
query yang dapat diverifikasi.

### Kesiapan

**Tinggi.** Game, box score, player stats, PBP, shots, lineup, dan metrics sudah
tersedia.

## 3. Analisis Kecenderungan Tembakan

### Tujuan

Menjelaskan pola shot pemain atau tim, bukan hanya menampilkan titik shot chart.

### Rencana Analisis

- persentase attempt dari restricted area, paint, mid-range, corner three,
  wing, dan top three;
- akurasi per area;
- kecenderungan sisi kiri, tengah, atau kanan;
- made/missed berdasarkan area;
- tren area tembakan per pertandingan;
- perubahan shot profile sepanjang musim;
- perbandingan shot profile dengan lawan;
- breakdown per period bila PBP match cukup pasti.

### Batasan

- tampilkan confidence klasifikasi;
- marker unresolved tidak dibuatkan koordinat estimasi;
- period/clock hanya ditampilkan jika match PBP tidak ambigu;
- filter `needs_review` harus tersedia.

### Kesiapan

**Tinggi dengan quality guard.** Koordinat dan area sudah tersedia, tetapi
sebagian pemain masih memiliki shot-marker mismatch.

## 4. Laporan Scouting Lawan

### Tujuan

Menyediakan satu halaman persiapan pertandingan terhadap tim tertentu.

### Rencana Isi

- performa 5 dan 10 pertandingan terakhir;
- offensive, defensive, dan net rating;
- pace dan estimasi possessions;
- pemain utama berdasarkan minutes, efficiency, dan plus-minus;
- area tembakan favorit dan area paling efisien;
- lineup paling sering digunakan;
- lineup terbaik dan terburuk dengan ukuran sampel;
- performa home/away;
- head-to-head;
- kecenderungan performa per period;
- catatan kualitas data.

### Output

- halaman scouting interaktif;
- mode cetak;
- export PDF;
- filter season dan competition phase.

### Kesiapan

**Tinggi.** Membutuhkan penggabungan beberapa query yang sudah tersedia.

## 5. Rekomendasi Lineup Historis

### Tujuan

Menampilkan kombinasi pemain yang memiliki hasil historis kuat untuk konteks
tertentu.

### Rencana Penilaian

- minutes played together;
- points for dan points against;
- plus-minus;
- offensive dan defensive rating lineup;
- rebounds, assists, steals, dan turnovers;
- starting dan closing lineup;
- performa melawan lawan tertentu;
- konsistensi lintas pertandingan.

### Bentuk Rekomendasi

- lineup ofensif terbaik;
- lineup defensif terbaik;
- lineup dengan performa paling stabil;
- lineup yang perlu ditinjau;
- alternatif berdasarkan pemain yang wajib disertakan.

### Batasan

- wajib memakai minimum minutes dan minimum games;
- tampilkan ukuran sampel pada setiap hasil;
- gunakan label "rekomendasi berdasarkan data historis";
- tidak memperhitungkan cedera, kondisi fisik, strategi pelatih, atau matchup
  yang tidak tersedia dalam dataset;
- rotation issue harus dapat dikecualikan.

### Kesiapan

**Menengah.** Data tersedia, tetapi metodologi ranking dan batas minimum sampel
harus disepakati terlebih dahulu.

## 6. API Statistik

### Tujuan

Menyediakan statistik untuk aplikasi atau layanan lain tanpa memberikan akses
langsung ke Neon.

### Rencana Endpoint

```text
GET /api/v1/seasons
GET /api/v1/teams
GET /api/v1/games
GET /api/v1/games/:id
GET /api/v1/players/:id
GET /api/v1/standings
GET /api/v1/shots
GET /api/v1/lineups
GET /api/v1/review
```

### Persyaratan

- authentication/API key;
- pagination;
- filter season, phase, team, player, dan status review;
- rate limiting;
- versioning `/api/v1`;
- kontrak response yang stabil;
- status kualitas data;
- dokumentasi OpenAPI;
- logging dan monitoring penggunaan.

### Kesiapan

**Menengah-tinggi.** Query backend tersedia, tetapi keamanan dan kontrak API
perlu dirancang sebelum dipublikasikan.

## Fitur Tambahan

Fitur berikut dapat dipertimbangkan setelah enam fitur utama:

- trend dan splits home/away, regular/playoffs, last 5, dan last 10;
- head-to-head tim dan matchup pemain;
- lineup explorer dengan minimum sample;
- Data Quality Center untuk penyelesaian issue review;
- perbandingan musim 2024, 2025, dan 2026;
- halaman game preparation;
- export CSV dan PDF;
- saved views/filter;
- alert perubahan performa, shooting slump, atau turnover spike;
- pemisahan akses publik dan internal.

## Urutan Prioritas

| Prioritas | Fitur | Kesiapan | Alasan |
| ---: | --- | --- | --- |
| 1 | Perbandingan pemain | Tinggi | Nilai tinggi dan risiko perhitungan rendah |
| 2 | Laporan pertandingan otomatis | Tinggi | Data game sudah lengkap dan dapat diaudit |
| 3 | Analisis kecenderungan tembakan | Tinggi | Memanfaatkan shot location yang sudah tersedia |
| 4 | Laporan scouting lawan | Tinggi | Menggabungkan hasil fitur sebelumnya |
| 5 | Rekomendasi lineup historis | Menengah | Membutuhkan aturan minimum sample |
| 6 | API statistik | Menengah-tinggi | Membutuhkan desain keamanan dan kontrak |

## Tahapan Umum Implementasi

Setiap fitur sebaiknya melewati tahapan berikut:

1. Tetapkan kebutuhan pengguna dan definisi metrik.
2. Audit kesiapan serta kualitas data.
3. Buat query backend dan test perhitungan.
4. Tambahkan status review dan batas minimum sampel.
5. Implementasikan UI dan state filter.
6. Verifikasi terhadap pertandingan sampel.
7. Jalankan lint, typecheck, build, dan pengujian runtime.
8. Dokumentasikan asumsi dan keterbatasan.

## Keputusan yang Belum Dibuat

- batas minimum minutes/games untuk lineup recommendation;
- formula ranking lineup;
- format laporan PDF;
- kebutuhan akses publik atau internal;
- penggunaan AI untuk narasi laporan;
- kebijakan rate limit dan API key;
- apakah data `needs_review` disertakan secara default pada setiap fitur.
