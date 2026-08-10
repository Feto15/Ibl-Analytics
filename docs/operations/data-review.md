# Data Review IBL Analytics

> Status: **Aktif** | Ditinjau: **10 Agustus 2026**

Dokumen ini adalah referensi utama untuk data validasi yang ditampilkan pada
halaman **Review** dashboard. Data Review bukan statistik pertandingan baru dan
bukan pengganti box score. Isinya adalah catatan hasil pemeriksaan otomatis
yang membutuhkan perhatian atau memiliki keterbatasan sumber.

## Tujuan

Data Review digunakan untuk:

- menjaga data yang meragukan tetap dapat diaudit tanpa menghapus data sumber;
- menjelaskan alasan sebuah hasil diberi status `needs_review`;
- memisahkan kualitas statistik utama dari kualitas fitur lanjutan seperti shot
  location, rotation, lineup, dan detailed plus-minus;
- menyediakan filter berdasarkan musim, jenis laporan, severity, dan rule.

Issue review tidak otomatis berarti pertandingan atau box score salah. Banyak
issue hanya membatasi penggunaan turunan tertentu. Contohnya,
`shot_marker_count_mismatch` tidak mengubah poin, FGA, atau FGM pemain dari box
score, tetapi shot chart pemain tersebut perlu dibaca dengan hati-hati.

## Alur Data

```text
PDF
  -> extractor
  -> JSON/JSONL hasil ekstraksi
  -> validation JSONL (passed / needs_review)
  -> importer Neon
  -> validation_issues
  -> halaman Review
```

File validation menyimpan hasil `passed` dan `needs_review` sebagai jejak audit.
Importer hanya memasukkan baris `needs_review` ke tabel Neon
`validation_issues`.

Output 2024-2025 dan 2026 saat ini berada pada scope yang berbeda:

- 2024-2025:
  - `data/processed/advanced/advanced_validations.jsonl`
  - `data/processed/shots/shot_validations.jsonl`
- 2026:
  - `data/processed/2026/advanced/advanced_validations.jsonl`
  - `data/processed/2026/shots/shot_validations.jsonl`

Karena itu, tidak adanya baris 2026 pada file validation 2024-2025 tidak boleh
diartikan bahwa semua validation 2026 sudah `passed`.

## Field Validation

Field utama dari hasil extractor adalah:

| Field | Fungsi |
| --- | --- |
| `source_sha256` | Menghubungkan validation dengan laporan sumber. |
| `source_path` | Lokasi PDF asal untuk audit manual. |
| `status` | `passed` atau `needs_review`. |
| `severity` | Tingkat perhatian, saat ini issue aktif berupa `warning`. |
| `rule_code` | Kode stabil untuk filter dan pengelompokan. |
| `message` | Penjelasan singkat hasil pemeriksaan. |
| `issue_key` | Kunci stabil agar import ulang tidak membuat duplikat. |
| Context lain | Tim, pemain, jumlah sumber, jumlah hasil parser, dan nilai pembanding. |

Di Neon, tabel `validation_issues` menyimpan:

- `issue_id` dan `issue_key`;
- hubungan ke `report_id`;
- `source_path`;
- `severity`, `rule_code`, dan `message`;
- detail tambahan dalam `context` JSON;
- waktu sinkronisasi pada `created_at`.

Query halaman Review menambahkan informasi report type, game, musim, dan kode
tim dari tabel terkait.

## Rule Aktif

### `shot_marker_count_mismatch`

Jumlah marker shot yang berhasil dideteksi dari gambar shot chart tidak sama
dengan jumlah attempt/make pada box score pemain.

Kebijakan:

- box score tetap menjadi sumber utama FGA, FGM, 2P, 3P, dan poin;
- marker yang berhasil dideteksi tetap disimpan;
- shot chart harus menampilkan status review atau dapat dikecualikan;
- mismatch tidak boleh digunakan untuk menimpa statistik box score.

### `rotation_totals_mismatch`

Total dari Rotation Summary tidak sepenuhnya berekonsiliasi dengan durasi atau
total pembanding pertandingan.

Kebijakan:

- data rotation tetap tersedia untuk audit;
- fitur yang membutuhkan lineup timeline lengkap harus memfilter input yang
  tidak memenuhi validasi strict;
- issue ini tidak otomatis membatalkan box score pertandingan.

### `plus_minus_crosscheck_unavailable`

Detailed plus-minus berhasil dibaca, tetapi sumber pembanding yang cukup tidak
tersedia untuk cross-check.

Kebijakan:

- nilai disimpan sebagai data sumber;
- dashboard tidak boleh menyebutnya sudah tervalidasi silang.

### `shot_area_box_score_mismatch`

Total Shot Areas tidak sama dengan total shooting pada box score.

Kebijakan:

- Shot Areas dipakai sebagai data analisis lanjutan;
- box score tetap menjadi sumber statistik pertandingan utama.

### `lineup_totals_mismatch`

Total Line Up Analysis tidak berekonsiliasi dengan total pembanding pada
laporan atau pertandingan.

Kebijakan:

- lineup disimpan untuk audit;
- agregasi lineup yang membutuhkan total lengkap harus dapat mengecualikannya.

### `team_metrics_unavailable`

Final box score terstruktur tidak tersedia sehingga possessions, pace, dan
rating tim tidak dapat dihitung dengan aman.

Status saat ini: rule ini tidak aktif pada dataset Neon terbaru. Rule tetap
didokumentasikan karena importer dapat membuatnya lagi untuk input baru yang
tidak memiliki team metrics lengkap.

## Snapshot Neon

Snapshot setelah sinkronisasi 9 Agustus 2026 berisi **2.497 warning** dan tidak
memiliki severity `error`.

### Berdasarkan rule

| Rule | Jumlah |
| --- | ---: |
| `shot_marker_count_mismatch` | 2.412 |
| `rotation_totals_mismatch` | 50 |
| `plus_minus_crosscheck_unavailable` | 21 |
| `shot_area_box_score_mismatch` | 12 |
| `lineup_totals_mismatch` | 2 |
| **Total** | **2.497** |

### Berdasarkan musim

| Musim | Jumlah | Rincian |
| --- | ---: | --- |
| 2024 | 871 | 846 shot marker, 16 rotation, 9 shot area |
| 2025 | 995 | 953 shot marker, 16 rotation, 21 plus-minus, 3 shot area, 2 lineup |
| 2026 | 631 | 613 shot marker, 18 rotation |
| **Total** | **2.497** | |

Issue 2026 masih berlaku menurut output validation terpisah di
`data/processed/2026/`. Angka tersebut bukan hasil ekstraksi baru pada saat
sinkronisasi Neon; importer menggunakan hasil ekstraksi yang sudah tersedia.

## Perilaku Dashboard

Halaman Review membaca `validation_issues` dan menyediakan filter:

- musim;
- report type;
- severity;
- rule code;
- pencarian atau konteks sumber yang tersedia pada UI.

Untuk dashboard statistik utama:

- box score tetap dapat digunakan ketika issue hanya terkait shot marker,
  rotation, lineup, Shot Areas, atau cross-check plus-minus;
- visualisasi yang langsung bergantung pada data bermasalah harus menampilkan
  status review atau menyediakan opsi untuk mengecualikannya;
- data review tidak boleh diam-diam mengubah skor atau statistik pemain.

## Sinkronisasi dan Scope

Importer menghapus dan mengganti managed validation issue hanya untuk laporan
yang tercakup pada file validation input. Mengimpor validation 2024-2025 tidak
menghapus issue 2026, dan sebaliknya.

Untuk pembaruan satu musim, gunakan manifest, advanced validation, shot
validation, dan metrics dari scope musim yang sama. Jalankan `--dry-run`
sebelum mengubah Neon.

## Dokumen Terkait

- `docs/methodology/advanced-extraction.md`: cara ekstraksi advanced dan import Neon.
- `docs/results/2026/ibl-2026-extraction-results.md`: hasil ekstraksi khusus musim 2026.
- `docs/methodology/shot-chart-extraction.md`: metode deteksi dan enrichment shot chart.
- `docs/methodology/schema.md`: struktur tabel database.
- `docs/design/dashboard-design-guide.md`: aturan penyajian dashboard.
