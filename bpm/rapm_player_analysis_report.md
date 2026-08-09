# Laporan Analisis Ter-Update RAPM (Regularized Adjusted Plus/Minus) Pemain & Seri Final IBL Season 2026

> **Status arsip:** angka dan ranking dalam dokumen ini berasal dari model RAPM lama dan tidak boleh dipakai sebagai hasil terbaru. Sumber hasil aktif adalah `rapm_season_2026_data.json` dengan `method_version: structured-rotations-v2`. Dokumen perlu dibuat ulang jika analisis naratif per pemain ingin dipublikasikan.

Dokumen ini berisi hasil audit ulang dan pembaruan statistik **RAPM (Regularized Adjusted Plus/Minus)** serta **BPM (Box Plus/Minus)** untuk pemain-pemain kunci IBL Season 2026. Kalkulasi memakai `data/processed/2026/base/manifest.jsonl` dan aturan identitas bersama pada `reference/player-identities.json`.

---

## 📑 1. Audit Dataset & Metodologi Identitas Bersama

Seluruh nama pemain dan variasi alias diaudit menggunakan `bpm/audit_aliases.py` serta diselesaikan melalui `reference/player-identities.json` saat kalkulasi.

* **Jumlah Pemain Terkualifikasi (*Qualified Players*)**: 168 pemain dengan minimal 15 menit stint.
* **Model lama dalam dokumen ini**: Weighted Ridge Regression dengan parameter tetap dan baseline manual. Keduanya telah diganti oleh validasi silang antar-pertandingan dan baseline offense dari dataset.
* **Formulasi Utama**:
  $$\text{RAPM} = \text{ORAPM (Offensive Impact)} + \text{DRAPM (Defensive Impact)}$$
  *(Catatan: DRAPM diinversi sehingga nilai **positif (+)** menunjukkan kemampuan mencegah/menahan poin lawan per 100 posesi).*

---

## 📊 2. Tabel Audit RAPM Ter-Update (Season 2026)

| Rank | Nama Pemain (Kanonis) | Tim | Stint Mins | Stint Poss | ORAPM | DRAPM | Total RAPM | Perubahan & Status Impact |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **#1** | **Argus Sanyudy** | KES | 178.8 | 675.9 | **+2.60** | **+3.72** | **+6.32** | 🏆 **Naik ke #1 Overall RAPM!** (Top Local Defensive Anchor) |
| **#3** | **Niven Antone Glover** | SAT | 329.8 | 1,289.8 | **+5.50** | **-0.32** | **+5.18** | 🔥 Elite Offensive Wing (Satria Muda) |
| **#4** | **Joshua Bryan Ibarra** | DEW | 660.1 | 2,511.5 | **+4.98** | **+0.11** | **+5.09** | 👑 Interior Dominance Engine |
| **#10** | **Travin Marquell Thibodeaux** | BOG | 1,029.3 | 3,729.5 | **+5.67** | **-2.74** | **+2.93** | 📈 **Naik ke #10!** (MVP / Champion Heavy Engine) |
| **#72** | **Muhammad Fhirdan Maulana Guntara** | BOG | 432.1 | 1,589.3 | **+2.59** | **-3.89** | **-1.30** | ⚡ Bench Connector & Game 5 Finals Hero (+11 +/-) |
| **#115** | **Perrin Levon Buford** | PEL | 629.0 | 2,403.8 | **+3.69** | **-6.59** | **-2.90** | 🎯 **Teresolusi Presisi!** (BPM +13.80, ORAPM Positif +3.69) |
| **#132** | **David Liberty Nuban** | BOG | 662.6 | 2,413.8 | **+4.82** | **-8.60** | **-3.78** | 🏹 Spacing / Perimeter Floor Spacer (ORAPM +4.82) |
| **#163** | **Teemo Tan ("Teemo Teemo")** | SWS | 488.6 | 1,726.0 | **+0.60** | **-6.69** | **-6.09** | 🏀 Primary PG on Young Squad (ORAPM +0.60) |

---

## 🏀 3. Analisis Mendalam Individu Pemain (Hasil Audit Terbaru)

### 1️⃣ Argus Sanyudy (Kesatria Bengawan Solo) — Rank #1 Ter-Update (RAPM +6.32)
* **ORAPM: +2.60** | **DRAPM: +3.72** | **Stint Mins: 178.8** | **Stint Poss: 675.9**
* **Analisis Mendalam**:
  * **Naik ke Peringkat #1 Se-IBL 2026**: Setelah penggabungan alias dataset kanonisasi, Argus Sanyudy resmi menjadi **pemain dengan nilai RAPM tertinggi di seluruh IBL 2026 (+6.32)**.
  * **Fenomena *"RAPM Darling"***: Di lembar statistik biasa, angka per game Argus tergolong moderat sehingga BPM-nya biasa saja. Namun di RAPM, keberadaannya di lapangan memberikan dampak pertahanan yang sangat kokoh (**DRAPM +3.72**) sekaligus efisiensi penyerangan yang positif (**ORAPM +2.60**).

---

### 2️⃣ Joshua Bryan Ibarra (Dewa United Banten) — Rank #4 Ter-Update (RAPM +5.09)
* **ORAPM: +4.98** | **DRAPM: +0.11** | **Stint Mins: 660.1** | **Stint Poss: 2,511.5**
* **Analisis Mendalam**:
  * **Dampak Interior Positif di Kedua Sisi**: Ibarra tetap membuktikan dirinya sebagai *Center* paling dominan di IBL 2026 dengan **ORAPM +4.98** dan **DRAPM +0.11**.
  * Kehadirannya menarik perhatian pertahanan lawan di *paint*, membuka jalur tembakan luar bagi para penembak Dewa United.

---

### 3️⃣ Travin Marquell Thibodeaux (Borneo Hornbills) — Rank #10 Ter-Update (RAPM +2.93)
* **ORAPM: +5.67** | **DRAPM: -2.74** | **Stint Mins: 1,029.3** | **Stint Poss: 3,729.5**
* **Analisis Mendalam**:
  * **Naik ke Top 10 Liga (Rank #10)**: Nilai RAPM Thibodeaux membaik menjadi **+2.93** (ORAPM +5.67).
  * **Mesin Penyerangan Utama**: Berstatus MVP & Juara IBL 2026 (**BPM +14.72, Rank #2**). Kehadirannya menjamin efisiensi serangan tinggi. Beban menitnya yang mencapai 1.029 menit stint (terbanyak di liga) membuatnya bertarung melawan 5 *starter* terbaik lawan sepanjang laga.

---

### 4️⃣ Perrin Levon Buford (Pelita Jaya) — Rank #115 Ter-Update (RAPM -2.90)
* **ORAPM: +3.69** | **DRAPM: -6.59** | **Stint Mins: 629.0** | **Stint Poss: 2,403.8**
* **Analisis Mendalam**:
  * **Hasil Resolusi Kanonisasi Presisi**: Sebelum pembersihan alias, data menit Buford sempat tercampur, menghasilkan artefak regresi multikolinieritas. Setelah aturan identitas bersama diterapkan, menit stint Buford teresolusi secara presisi pada **629.0 menit**.
  * **ORAPM Kembali Positif (+3.69)**: Sejalan dengan dominasi statistik individunya (**BPM +13.80, Rank #7 Liga** dengan 20.4 PPG, 9.2 RPG, 9.4 APG), nilai **ORAPM Buford kini terhitung POSITIF (+3.69)**. Ini secara akurat mencerminkan peran vitalnya sebagai *Point-Forward* utama Pelita Jaya.

---

### 5️⃣ David Liberty Nuban (Borneo Hornbills) — Rank #132 Ter-Update (RAPM -3.78)
* **ORAPM: +4.82** | **DRAPM: -8.60** | **Stint Mins: 662.6** | **Stint Poss: 2,413.8**
* **Analisis Mendalam**:
  * **Perimeter Floor Spacer**: Nuban mempertahankan profil efisiensi serangannya dengan **ORAPM +4.82**.
  * Tembakan luar dan *off-ball gravity* miliknya membuka ruang (*spacing*) luas di area *paint* bagi pencetak skor utama Borneo Hornbills (Thibodeaux & Branch) untuk melakukan *drive*.

---

### 6️⃣ Muhammad Fhirdan Maulana Guntara (Borneo Hornbills) — Rank #72 Ter-Update (RAPM -1.30)
* **ORAPM: +2.59** | **DRAPM: -3.89** | **Stint Mins: 432.1** | **Stint Poss: 1,589.3**
* **Analisis Mendalam**:
  * **Connector dari Bench**: Nama kanonisnya kini terdaftar lengkap sebagai *Muhammad Fhirdan Maulana Guntara*.
  * Memiliki **ORAPM +2.59** dan **BPM +4.34 (Rank #31 Liga)**. Terbukti menjadi pahlawan penentu Game 5 Final IBL 2026 dengan mengemas 7 rebound dan nilai **Plus/Minus `+11` (tertinggi dari seluruh pemain Borneo di Game 5)**.

---

### 7️⃣ Teemo Tan ("Teemo Teemo") (Satya Wacana Salatiga) — Rank #163 Ter-Update (RAPM -6.09)
* **ORAPM: +0.60** | **DRAPM: -6.69** | **Stint Mins: 488.6** | **Stint Poss: 1,726.0**
* **Analisis Mendalam**:
  * Pengatur serangan utama Satya Wacana Salatiga. Meski tertekan di BPM (-22.39) akibat inefisiensi tembakan, nilai **ORAPM-nya tetap berada di zona positif (+0.60)**, membuktikan peran strukturnya di lapangan.

---

## 🏆 4. Analisis Retrospektif Seri Final IBL 2026 (5 Game)

### 📊 Komparasi Statistik Kolektif
* **Juara IBL 2026**: **Borneo Hornbills (Menang Seri 3 - 2 atas Pelita Jaya)**.

| Parameter Statistik | Borneo Hornbills (BHB) | Pelita Jaya (PJB) | Selisih / Keunggulan |
| :--- | :--- | :--- | :--- |
| **Total Poin (5 Game)** | **380 Poin** (76.0 PPG) | **360 Poin** (72.0 PPG) | **Borneo +20 Poin** |
| **Tembakan 3-Poin (3PM)** | **46 Tembakan** | **31 Tembakan** | 🔥 **Borneo +15 Trisula (+45 Poin dari 3PT!)** |
| **Total Rebound** | **198 Rebound** | **180 Rebound** | **Borneo +18 Rebound** |
| **Rebound Game 5 (Title Game)**| **47 Rebound** | **34 Rebound** | 💥 **Borneo +13 Rebound di Game 5!** |
| **Total Assist / Turnover Ratio**| **94 AST / 55 TOV (1.71)** | **86 AST / 63 TOV (1.36)** | **Borneo lebih disiplin menguasai bola** |

---

### 📝 Rincian Game demi Game (Finals 2026):

1. **Game 1 (19 Juni 2026 @ GMSB Kuningan)**: **Pelita Jaya 90 – 87 Borneo Hornbills** *(PJB +3)*.
   * *Top Performer*: Perrin Buford (32 PTS, 11 REB, 9 AST, Eff 36) vs Thibodeaux (22 PTS, 10 REB, 7 AST) & Branch (22 PTS, 9 AST).
2. **Game 2 (21 Juni 2026 @ GMSB Kuningan)**: **Pelita Jaya 63 – 83 Borneo Hornbills** *(Borneo +20 Blowout)*.
   * *Top Performer*: Thibodeaux (36 PTS, 6 REB, +18) & Stephaun Branch (20 PTS, 7 AST, +23). Pertahanan Borneo menahan PJB di 63 poin.
3. **Game 3 (24 Juni 2026 @ GOR Laga Tangkas)**: **Borneo Hornbills 61 – 74 Pelita Jaya** *(PJB +13)*.
   * *Top Performer*: Darious Moten (22 PTS, +24) & Perrin Buford **Triple-Double** (17 PTS, 11 REB, 10 AST, Eff 30).
4. **Game 4 (26 Juni 2026 @ GOR Laga Tangkas)**: **Borneo Hornbills 85 – 72 Pelita Jaya** *(Borneo +13)*.
   * *Top Performer*: **Stephaun Branch meledak 37 Poin (Eff 35)** + Thibodeaux (22 PTS, 9 REB, 7 AST, +18).
5. **Game 5 (28 Juni 2026 @ GMSB Kuningan - Title Game)**: **Pelita Jaya 61 – 64 Borneo Hornbills** *(Borneo +3 - JUARA!)*.
   * *Top Performer*: **Thibodeaux Clutch Monster** (22 PTS, 11 REB, 9 AST) + Fhirdan Guntara (7 REB, **+11 Plus/Minus**).

---

### 🔑 Kejelian Rotasi & Peran Pemain Lokal Borneo Hornbills:
- **Antoni Erga**: Bermain 27–30 menit/game sebagai pengatur tempo lokal (`+14` +/- di Game 2 & Game 4).
- **David Liberty Nuban**: Bermain 25–36 menit/game sebagai *starter wing spacing* (`+18` +/- di Game 2 & Game 4).
- **Muhammad Fhirdan Maulana Guntara**: Pahlawan Game 5 dengan 7 rebound dan **Plus/Minus `+11` (tertinggi di tim di Game 5)**.
- **Sevly Victory Adolf Rondonuwu**: Menyumbang 6 poin krusial (`+7` +/-) dalam 13 menit di Game 5.

---

## 🔗 Referensi File Terkait

* `data/processed/2026/base/manifest.jsonl`
* `reference/player-identities.json`
* [`bpm/rapm_season_2026_leaderboard.csv`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/rapm_season_2026_leaderboard.csv)
* [`bpm/rapm_season_2026_data.json`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/rapm_season_2026_data.json)
* [`bpm/calculate_rapm.py`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/calculate_rapm.py)
