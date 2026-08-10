# Indeks Dokumentasi IBL Analytics

**Terakhir ditinjau:** 11 Agustus 2026

Dokumen dikelompokkan berdasarkan fungsi agar metodologi aktif, prosedur
operasional, hasil per musim, dan rencana pengembangan tidak tercampur.

## Metodologi

| Dokumen | Status | Cakupan |
| --- | --- | --- |
| `methodology/advanced-extraction.md` | Aktif | Ekstraksi lineup, rotation, plus-minus, Shot Areas, dan metrik turunan |
| `methodology/advanced-metrics-neon.md` | Aktif | Import, versioning run, dan query BPM, RAPM, serta Individual Ratings di Neon |
| `methodology/four-factors.md` | Aktif | Formula Four Factors offense dan defense pada level tim |
| `methodology/individual-ratings.md` | Aktif | Individual ORtg, DRtg, Floor%, Stop%, validasi, dan penyimpanan Neon |
| `methodology/player-identities.md` | Aktif | Identitas pemain kanonis untuk extractor, Neon, dashboard, BPM, dan RAPM |
| `methodology/schema.md` | Aktif | Struktur dan hubungan data |
| `methodology/shot-chart-extraction.md` | Aktif | Deteksi, klasifikasi, dan enrichment shot chart |

## Operasional

| Dokumen | Status | Cakupan |
| --- | --- | --- |
| `operations/data-review.md` | Aktif | Rule validation, field, kebijakan penggunaan, dan snapshot Neon |

## Desain

| Dokumen | Status | Cakupan |
| --- | --- | --- |
| `design/dashboard-design-guide.md` | Aktif | Struktur halaman, komponen, dan pemetaan data dashboard |

## Hasil

| Dokumen | Status | Cakupan |
| --- | --- | --- |
| `results/2026/ibl-2026-extraction-results.md` | Snapshot | Hasil ekstraksi musim 2026 |
| `results/2026/ibl-2026-data-differences.md` | Snapshot audit | Perbedaan dan audit data musim 2026 |

Dokumen hasil adalah catatan pada waktu tertentu. Untuk metode aktif, gunakan
dokumen pada folder `methodology` dan dokumentasi BPM/RAPM pada `bpm/docs`.

## Rencana

| Dokumen | Status | Cakupan |
| --- | --- | --- |
| `plans/implementation-plan.md` | Rencana | Tahapan implementasi dashboard |
| `plans/ibl-analytics-feature-roadmap.md` | Rencana | Kandidat fitur analitik lanjutan |

## BPM dan RAPM

Dokumentasi impact metric memiliki indeks terpisah di `bpm/README.md` karena
satu paket dengan source, test, output, dan arsip kalkulator.

## Aturan Pemeliharaan

- Tambahkan status dan tanggal peninjauan pada setiap dokumen.
- Pindahkan dokumen yang tidak lagi aktif ke folder `archive` terkait.
- Simpan hasil khusus musim di `results/<musim>`.
- Perbarui indeks ini saat membuat, memindahkan, atau mengarsipkan dokumen.
- Hindari menjadikan dokumen snapshot sebagai sumber metode aktif.
