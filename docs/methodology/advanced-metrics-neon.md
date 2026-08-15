# Penyimpanan Metrik Advanced di Neon

> Status: **Aktif** | Terakhir diperbarui: **12 Agustus 2026**

## Tujuan

BPM, RAPM, dan Individual Ratings dihitung di luar dashboard agar prosesnya
dapat diuji dan direproduksi. JSON hasil kalkulator tetap menjadi artefak audit,
tetapi dashboard membaca hasil yang sudah dinormalisasi di Neon.

```text
Box score dan rotation di Neon
  -> kalkulator BPM/RAPM/Individual Ratings
  -> JSON audit
  -> import_advanced_metrics.py
  -> analytics_runs + tabel metrik pemain
  -> query server dashboard Advanced
```

## Struktur Penyimpanan

- `analytics_runs` menyimpan musim, jenis metrik, versi metode, SHA-256 file
  sumber, jumlah record, parameter, metadata kualitas, dan status aktif.
- `player_bpm_metrics` menyimpan BPM, OBPM, DBPM, VORP, serta nilai raw.
- `player_rapm_metrics` menyimpan RAPM, ORAPM, DRAPM, menit stint, dan estimasi
  possession stint.
- `player_individual_ratings` menyimpan Individual ORtg/DRtg, Floor%, Stop%,
  possession, points produced, stops, dan status validasi.

Semua baris metrik memakai `canonical_player_id` dari Neon. Identitas dan
kategori Lokal/Import tetap berasal dari `player_identities`, bukan dari daftar
nama khusus di dashboard.

## Prosedur Import

Terapkan `schema.sql` dengan `DIRECT_DATABASE_URL` hanya ketika schema belum
memiliki tabel metrik Advanced. Untuk import rutin gunakan pooled
`DATABASE_URL`.

Validasi ketiga input tanpa koneksi database:

```bash
python3 extractor/import_advanced_metrics.py \
  --ratings data/processed/2026/player-ratings/player_ratings.json \
  --dry-run
```

Impor setelah validasi lolos:

```bash
python3 extractor/import_advanced_metrics.py \
  --ratings data/processed/2026/player-ratings/player_ratings.json
```

Untuk musim selain 2026, isi seluruh path secara eksplisit:

```bash
python3 extractor/import_advanced_metrics.py \
  --bpm bpm/outputs/2027/bpm_season_2027_data.json \
  --rapm bpm/outputs/2027/rapm_season_2027_data.json \
  --ratings data/processed/2027/player-ratings/player_ratings.json
```

Ketiga file harus memakai musim yang sama. Import berlangsung dalam satu
transaksi: jika identitas pemain, kode tim, atau satu input tidak valid, seluruh
paket dibatalkan. Menjalankan file yang sama kembali tidak menambah run atau
baris logis karena `run_id` diturunkan dari musim, jenis metrik, versi metode,
dan hash sumber.

## Aktivasi dan Query Dashboard

Hanya satu run per jenis metrik dan musim yang memiliki `is_active = true`.
Filter musim halaman Advanced hanya menawarkan musim yang mempunyai tiga run
aktif sekaligus. Jika baru satu musim yang lengkap, kontrol tetap menampilkan
musim tersebut tetapi dinonaktifkan. Saat URL tidak menyebut musim, dashboard
memilih musim lengkap terbaru. Dengan aturan ini, hasil BPM baru tidak dicampur
dengan RAPM atau rating pemain dari musim lain.

Four Factors tidak memakai tabel run di atas. Nilainya tetap dihitung oleh
query server dari `team_game_stats` pada musim yang sama.

## Verifikasi 2026

Import awal 11 Agustus 2026 menghasilkan:

| Metrik | JSON audit | Neon aktif | Selisih nilai |
| --- | ---: | ---: | ---: |
| BPM | 179 pemain | 179 pemain | 0 |
| RAPM | 168 pemain | 168 pemain | 0 |
| Individual Ratings | 179 pemain | 179 pemain | 0 |

Import file yang sama telah dijalankan dua kali dan jumlah baris tetap sama.
Status `needs_review` pada Individual Ratings tetap disimpan dan dapat difilter
di dashboard.

## Batas Operasional

- Jangan mengedit angka langsung di tabel metrik; perbaiki kalkulator atau data
  sumber, buat ulang JSON, lalu impor run baru.
- Jangan memasukkan JSON metrik ke bundle frontend. Akses Neon hanya dilakukan
  melalui query server dashboard.
- Simpan output kalkulator untuk audit, tetapi jangan commit data lokal yang
  sudah dicakup aturan `.gitignore`.
- Sebelum mengaktifkan hasil musim baru, bandingkan jumlah pemain, status
  validasi, versi metode, dan nilai utama antara JSON dan Neon.
