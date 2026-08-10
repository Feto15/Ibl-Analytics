# Individual Offensive dan Defensive Rating

> Status: **Metodologi dan integrasi Neon aktif** | Terakhir diperbarui: **11 Agustus 2026**

## Tujuan

`extractor/derive_player_ratings.py` menghitung Individual Offensive Rating
dan Individual Defensive Rating dengan metode Dean Oliver yang dipublikasikan
Basketball Reference. Kalkulator bekerja dari JSON hasil ekstraksi dan belum
mengubah data sumber. Hasil kalkulasi kemudian diimpor ke Neon sebagai run
berversi yang dapat diaudit.

Referensi: <https://www.basketball-reference.com/about/ratings.html>

## Perbedaan dengan Rating Tim

Rating tim memakai poin per 100 estimated team possessions. Rating individu
memakai estimasi kontribusi dan possession yang dapat dikaitkan ke pemain.

```text
Individual ORtg = 100 * Points Produced / Individual Total Possessions

Individual Total Possessions =
  Scoring Possessions
  + Missed FG Possessions
  + Missed FT Possessions
  + Turnovers
```

Points Produced membagi kredit field goal, assist, free throw, dan offensive
rebound dengan konteks statistik tim. Nilai yang lebih tinggi lebih baik.

Individual DRtg memakai Defensive Stops:

```text
Stops = Stops1 + Stops2

DRtg = Team DRtg
       + 0.2 * (100 * Defensive Points per Scoring Possession
                * (1 - Stop%) - Team DRtg)
```

Stops1 berasal dari steal, block, dan defensive rebound. Stops2 membagikan
estimasi forced misses dan forced turnovers yang tidak tercatat kepada pemain
berdasarkan menit, serta memasukkan dampak personal foul. Nilai DRtg yang lebih
rendah lebih baik.

## Team Possessions yang Dipakai

Kalkulator individual memakai estimasi stabil dua tim dari Basketball
Reference:

```text
Poss = 0.5 * (
  Tm FGA + 0.4 * Tm FTA
  - 1.07 * Tm ORB% * (Tm FGA - Tm FGM)
  + Tm TOV
  + Opp FGA + 0.4 * Opp FTA
  - 1.07 * Opp ORB% * (Opp FGA - Opp FGM)
  + Opp TOV
)
```

Bobot free throw `0.4` mengikuti metode Individual Ratings. Ini sengaja tidak
menggunakan estimator sederhana `FGA + 0.44 * FTA - ORB + TOV` yang dipakai
rating tim lama dalam pipeline.

## Menjalankan

```bash
python3 extractor/derive_player_ratings.py \
  --manifest data/processed/2026/base/manifest.jsonl \
  --output data/processed/2026/player-ratings \
  --season 2026
```

Output:

- `player_ratings.json`: sumber import deterministik dan artefak audit.
- `player_ratings.jsonl`: satu rating gabungan per pemain dan musim.
- `player_rating_splits.jsonl`: rating per pemain, tim, dan musim.
- `player_rating_validations.jsonl`: status dan alasan review setiap split.
- `player_ratings.csv`: bentuk tabel untuk audit manual.
- `summary.json`: jumlah game, pemain, split, dan status validasi.

Pemain yang berpindah tim dihitung per konteks tim lebih dahulu. Rating musim
gabungan memakai individual possessions sebagai bobot ORtg dan defensive
possessions sebagai bobot DRtg.

## Hasil Audit 2026

Eksekusi awal terhadap manifest 2026 menghasilkan:

- 132 pertandingan diproses.
- 11 konteks tim.
- 182 split pemain-tim.
- 179 pemain kanonis.
- 179 split `passed`.
- 3 split `needs_review`.

Alasan tiga review:

- `individual_possessions_zero`: dua pemain bermain sangat singkat tanpa
  menggunakan possession ofensif, sehingga ORtg tidak dapat dihitung.
- `stop_percent_out_of_range`: satu pemain hanya bermain 4,83 menit sehingga
  estimasi stops pada sampel sangat kecil melebihi 100%.

Data review tetap disimpan. Tab Player Ratings di halaman Advanced secara
default menampilkan data valid dengan minimum 200 menit. Filter status dapat
dipakai untuk melihat data review, dan nilai `null` ditampilkan sebagai `-`.

## Batas Penggunaan

- Individual DRtg sangat dipengaruhi Team DRtg karena box score tidak mencatat
  seluruh forced misses, forced turnovers, matchup, dan positioning.
- Pemain besar cenderung mendapat keuntungan dari block dan defensive rebound.
- Rating ini bukan on/off rating, RAPM, atau possession-exact tracking metric.
- Nilai pemain lintas tim adalah gabungan berbobot dari split tim, bukan hasil
  menggabungkan konteks tim yang berbeda ke satu formula nonlinear.
- `extractor/import_advanced_metrics.py` memasukkan hasil gabungan ke
  `player_individual_ratings` dan mencatat provenance di `analytics_runs`.
- Halaman Advanced membaca run Neon aktif, bukan file JSON yang dibundel ke
  dashboard. JSON tetap disimpan lokal untuk reproduksi dan audit.
