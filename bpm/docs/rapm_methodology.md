# IBL 2026 Rotation RAPM

**Terakhir diperbarui:** 9 Agustus 2026

**Catatan perubahan:** `bpm/docs/impact-metrics-update-2026-08-09.md`

Dokumen ini adalah referensi aktif untuk hasil Rotation RAPM musim 2026.
Laporan `bpm/archive/rapm_player_analysis_report.md` adalah arsip model lama dan tidak boleh
digunakan sebagai sumber angka terbaru.

## Status Hasil

- Method version: `structured-rotations-v2`
- Pertandingan tersedia: 132
- Pertandingan masuk model: 123
- Pertandingan dengan input RAPM tidak lengkap: 9
- Interval lineup 5-lawan-5: 3.566
- Pemain dalam proses regresi: 179
- Pemain pada leaderboard, minimum 15 menit: 168
- League offense baseline: 101,40 poin per 100 possession
- Ridge lambda hasil validasi silang: 1.000
- Cross-validation: 3 fold, dipisahkan berdasarkan pertandingan

## Sumber dan Metode

1. Lineup berasal dari Rotation Summary yang sudah diparsing menjadi timeline
   lima pemain untuk tim home dan away.
2. Kedua timeline digabung menjadi interval 5-lawan-5.
3. Skor berasal dari scoreboard kumulatif Play-by-Play.
4. Jika skor dan substitution memiliki clock yang sama, urutan event PBP
   menentukan apakah poin masuk ke lineup lama atau lineup baru.
5. Semua pemain dalam pertandingan yang diterima masuk proses fitting. Batas
   15 menit hanya digunakan untuk menentukan pemain yang tampil di leaderboard.
6. ORAPM dan DRAPM dihitung bersama menggunakan weighted ridge regression.
   Total RAPM adalah `ORAPM + DRAPM`.
7. Lambda dipilih melalui held-out-game cross-validation. Stint dari satu
   pertandingan tidak dibagi antara training dan validation.

## Possession

Possession setiap pertandingan dihitung dari final box score:

```text
FGA + 0.44 * FTA - ORB + TOV
```

Nilai home dan away dirata-ratakan, lalu dialokasikan ke interval lineup
berdasarkan durasi. Karena belum memakai possession ID aktual, metadata hasil
menyimpan `possession_exact: false`.

Nama yang tepat untuk hasil ini adalah **Rotation RAPM Estimate**, bukan
possession-exact RAPM.

## Sembilan Pertandingan Tidak Lengkap

Pertandingan berikut tetap valid sebagai pertandingan dan tetap digunakan oleh
BPM serta statistik box score. Pertandingan hanya tidak dimasukkan ke RAPM
strict karena input rotation tidak mencakup semua periode yang diperlukan.

### Rotation OT tidak tersedia

Delapan pertandingan memiliki box score dan PBP overtime, tetapi Rotation
Summary berhenti di Q4:

1. `2026:final-game-1`
2. `2026:playoffs-week-2-27-mei-2026-bhb-vs-kbs`
3. `2026:playoffs-week-2-30-mei-2026-game-1-bhb-vs-kbs`
4. `2026:w10:g1:KBS:HTJ`
5. `2026:w10:g2:SMP:RSB`
6. `2026:w14:g2:RJM:KBS`
7. `2026:w1:g2:HTJ:BHB`
8. `2026:w9:g1:RSB:KBS`

Status JSON: `rapm_input_incomplete` dengan alasan
`rotation_ot_missing`.

### Rotation dan pemain belum lengkap

`2026:playoffs-week-2-27-mei-2026-smp-vs-htj` memiliki coverage rotation
92,62% dan 16 referensi pemain rotation yang belum terselesaikan.

Status JSON: `rapm_input_incomplete` dengan alasan
`rotation_coverage_incomplete` dan `rotation_players_unresolved`.

## Kebijakan Inklusi

- Coverage rotation minimum adalah 98%.
- Setiap interval yang digunakan harus tepat lima pemain melawan lima pemain.
- Skor pertandingan yang diterima harus rekonsiliasi dengan final box score.
- Data parsial tidak dimasukkan diam-diam dengan menurunkan threshold.
- Pertandingan yang tidak masuk RAPM tidak dihapus dan tidak diberi label
  pertandingan invalid.

## File Hasil

- `bpm/outputs/2026/rapm_season_2026_data.json`
- `bpm/outputs/2026/rapm_season_2026_leaderboard.csv`
- `bpm/outputs/2026/bpm_season_2026_data.json`, sudah berisi kolom RAPM hasil merge
