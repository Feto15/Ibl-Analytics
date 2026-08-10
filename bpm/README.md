# BPM dan RAPM

**Terakhir ditinjau:** 10 Agustus 2026

Folder ini memisahkan source kalkulator, unit test, dokumentasi aktif, output
per musim, dan arsip model lama.

## Struktur

```text
bpm/
  src/             source kalkulator dan audit
  tests/           unit test BPM/RAPM
  docs/            metodologi dan catatan perubahan aktif
  outputs/2026/    hasil BPM/RAPM musim 2026
  archive/         laporan atau referensi model lama
```

## Command

Jalankan dari root repository:

```bash
python3 -m bpm.src.calculate_bpm
python3 -m bpm.src.calculate_rapm
python3 -m unittest discover -s bpm/tests -v
```

Output default kedua kalkulator berada di `bpm/outputs/2026`.

## Dokumentasi Aktif

| Dokumen | Status |
| --- | --- |
| `docs/bpm2_specification.md` | Metodologi aktif |
| `docs/rapm_methodology.md` | Metodologi aktif |
| `docs/impact-metrics-update-2026-08-09.md` | Changelog 9 Agustus 2026 |
| `docs/player_analysis_case_studies.md` | Studi kasus dan audit pemain |

## Output Aktif

- `outputs/2026/bpm_season_2026_data.json`
- `outputs/2026/bpm_season_2026_leaderboard.csv`
- `outputs/2026/rapm_season_2026_data.json`
- `outputs/2026/rapm_season_2026_leaderboard.csv`

## Arsip

File pada `archive` tidak boleh digunakan sebagai sumber angka terbaru.
Gunakan output dan metodologi aktif yang tercantum di atas.

