# Update Metodologi BPM dan RAPM

**Tanggal pembaruan:** 9 Agustus 2026

**Musim data:** IBL 2026

**Status:** aktif

Dokumen ini mencatat perubahan logika dan teknik perhitungan BPM serta RAPM.
Dokumen spesifikasi lengkap tetap berada di `bpm/docs/bpm2_specification.md`
dan `bpm/docs/rapm_methodology.md`.

## Ringkasan Hasil

| Metrik | Metode aktif | Hasil utama |
| --- | --- | --- |
| BPM | `bpm-2.0-ibl-season-v2` | 132 pertandingan, 179 pemain |
| RAPM | `structured-rotations-v2` | 123 pertandingan, 3.566 interval, 179 pemain fitting |
| RAPM leaderboard | Minimum 15 menit | 168 pemain |
| Ridge lambda | 3-fold held-out-game cross-validation | 1.000 |

## Perubahan BPM

### 1. Pemilihan final box score

Selector final box score menolak laporan `HALF` sebagai hasil akhir. Input BPM
menggunakan laporan Q4/FULL atau periode final yang benar.

Perbaikan ini mencegah skor dan statistik halftime dipakai sebagai statistik
akhir pertandingan.

### 2. Agregasi season-level

Statistik pemain dihitung sepanjang musim dan dipisahkan per tim sebelum team
adjustment dilakukan. Pemain yang berpindah tim kemudian digabung dengan bobot
menit. Kode tim pada output menggunakan tim terbaru pemain.

### 3. Estimasi possession

Possession tim dihitung dari box score:

```text
FGA + 0.44 * FTA - ORB + TOV
```

Nilai home dan away dirata-ratakan untuk memperoleh possession pertandingan.
Possession pemain diperkirakan dari possession pertandingan dikalikan proporsi
menit pemain terhadap durasi pertandingan.

### 4. Estimasi posisi dan offensive role

Posisi 1-5 dan offensive role creator-receiver diestimasi dari profil box
score. Implementasi aktif menambahkan:

- prior 50 menit untuk menstabilkan sampel kecil;
- batas nilai 1-5;
- normalisasi rata-rata posisi dan role pemain tim ke 3,0.

### 5. Koefisien BPM 2.0

Raw BPM dan Raw OBPM memakai koefisien BPM 2.0 untuk adjusted points, 3PM,
assist, turnover, offensive rebound, defensive rebound, steal, block,
personal foul, FGA, dan FTA.

Koefisien tertentu diinterpolasi berdasarkan posisi atau offensive role. DBPM
tidak dihitung dari regresi terpisah:

```text
DBPM = BPM - OBPM
```

### 6. Adjusted points

Poin pemain disesuaikan terhadap efisiensi shooting tim dan liga. Tujuannya
adalah mengurangi pengaruh konteks shooting tim terhadap evaluasi scorer.

### 7. Team adjustment

Final BPM dihitung sebagai:

```text
Final BPM = Raw BPM + Team BPM Adjustment
Final OBPM = Raw OBPM + Team OBPM Adjustment
Final DBPM = Final BPM - Final OBPM
```

Team BPM Adjustment mengarahkan rata-rata Raw BPM berbobot menit ke net rating
tim. Team OBPM Adjustment mengarahkan Raw OBPM berbobot menit ke offensive
rating tim relatif terhadap offensive rating liga.

### 8. VORP

VORP menggunakan Final BPM, replacement level `-2.0`, dan durasi regulasi
FIBA/IBL 40 menit:

```text
VORP = (Final BPM + 2.0) * minutes
       / (season games denominator * 40)
```

Raw VORP tidak diterbitkan karena VORP resmi memakai Final BPM yang sudah
direkonsiliasi dengan performa tim.

## Perubahan RAPM

### 1. Lineup dari Rotation Summary

Lineup tidak ditebak dari urutan pemain pada PBP. Timeline lima pemain home dan
away berasal dari Rotation Summary, lalu digabung menjadi interval 5-lawan-5.

### 2. Waktu pertandingan dan overtime

Perhitungan waktu mendukung empat quarter regulasi dan periode overtime.
Pertandingan overtime yang Rotation Summary-nya berhenti di Q4 tidak
dimasukkan ke RAPM strict.

### 3. Pembagian skor ke interval

Perubahan skor berasal dari scoreboard kumulatif PBP. Apabila skor dan
substitusi memiliki clock yang sama, urutan event PBP menentukan apakah poin
diberikan kepada lineup lama atau lineup baru.

### 4. Validasi input strict

Pertandingan hanya masuk model apabila:

- coverage Rotation Summary minimal 98%;
- setiap interval tepat lima pemain melawan lima pemain;
- tidak ada pemain rotation unresolved;
- skor interval dapat direkonsiliasi dengan final box score.

Sembilan pertandingan tidak memenuhi input RAPM strict. Delapan tidak memiliki
rotation overtime dan satu memiliki coverage rotation 92,62% serta pemain
unresolved. Pertandingan tersebut tetap valid untuk box score dan BPM.

### 5. Possession interval

Possession pertandingan dihitung dari final box score, lalu dialokasikan ke
interval berdasarkan proporsi durasi. Karena belum memakai possession ID
aktual, hasil diberi nama **Rotation RAPM Estimate** dan metadata menyimpan:

```text
possession_exact: false
```

### 6. Observasi regresi

Setiap interval menghasilkan dua observasi, satu untuk offense home dan satu
untuk offense away. Target observasi adalah:

```text
100 * points in interval / estimated interval possessions
- league average offensive rating
```

Pemain offense diberi koefisien `+1`. Pemain lawan ditempatkan pada blok
koefisien defense dengan nilai `-1`.

### 7. Weighted Ridge

Regresi memakai Ridge L2 dengan bobot possession interval. ORAPM dan DRAPM
dihitung dalam satu model:

```text
RAPM = ORAPM + DRAPM
```

Bobot possession mencegah interval sangat pendek mendapat pengaruh yang sama
dengan interval yang memiliki sampel possession lebih besar.

### 8. Pemilihan lambda

Model lama dan tampilan awal memakai lambda tetap `300`. Implementasi aktif
memilih lambda dari beberapa kandidat menggunakan 3-fold cross-validation.

Fold dipisahkan berdasarkan pertandingan. Seluruh interval dari satu
pertandingan selalu berada pada fold yang sama agar data pertandingan tidak
bocor antara training dan validation.

Lambda terbaik untuk data 2026 adalah `1.000`.

### 9. Kebijakan minimum menit

Semua pemain pada pertandingan yang lolos validasi masuk fitting. Ambang 15
menit hanya menentukan pemain yang ditampilkan pada leaderboard, bukan pemain
yang memengaruhi estimasi model.

## Perubahan Hasil RAPM

| Bagian | Tampilan/model lama | Implementasi aktif |
| --- | ---: | ---: |
| Pertandingan | 131 | 123 strict |
| Interval | 3.663 | 3.566 |
| Ridge lambda | 300 | 1.000 dari cross-validation |
| Possession exact | Tidak dijelaskan | `false`, dinyatakan eksplisit |

Angka lama tidak boleh digunakan sebagai referensi hasil terbaru.

## Perubahan Dashboard Advanced

Dashboard diperbarui agar:

- membaca metadata BPM dan RAPM dari snapshot hasil aktif;
- membedakan Raw BPM dan Final BPM secara benar;
- hanya menampilkan VORP pada Final BPM;
- menampilkan percentile dan reliabilitas berdasarkan menit;
- menampilkan jumlah pertandingan RAPM diterima/dikecualikan;
- menampilkan alasan input RAPM tidak lengkap;
- menyediakan filter tim, minimum menit, serta kategori Lokal/Import;
- memakai nama **IBL BPM 2.0 Adaptation** dan **Rotation RAPM Estimate**.

## Batasan Aktif

### BPM

- Belum memakai strength-of-schedule adjustment.
- Belum memakai average-lead correction.
- Belum memakai shrinkage tambahan pada Final BPM.
- Possession berasal dari estimasi box score, bukan possession ID aktual.

### RAPM

- Possession interval dialokasikan berdasarkan durasi.
- Sembilan pertandingan tidak masuk model strict karena input rotation tidak
  lengkap.
- Hasil sensitif terhadap sampel lineup dan regularisasi sehingga harus dibaca
  bersama percentile, menit, dan reliability.

## File Aktif

- `bpm/src/calculate_bpm.py`
- `bpm/src/calculate_rapm.py`
- `bpm/outputs/2026/bpm_season_2026_data.json`
- `bpm/outputs/2026/bpm_season_2026_leaderboard.csv`
- `bpm/outputs/2026/rapm_season_2026_data.json`
- `bpm/outputs/2026/rapm_season_2026_leaderboard.csv`
- `bpm/docs/bpm2_specification.md`
- `bpm/docs/rapm_methodology.md`
