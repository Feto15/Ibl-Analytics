# Laporan Analisis Ter-Update RAPM (Regularized Adjusted Plus/Minus) Pemain & Seri Final IBL Season 2026

Dokumen ini berisi hasil audit ulang dan pembaruan statistik **RAPM (Regularized Adjusted Plus/Minus)** serta **BPM (Box Plus/Minus)** untuk pemain-pemain kunci IBL Season 2026. Nilai-nilai di dalam dokumen ini telah diperbarui berdasarkan dataset kanonisasi terbaru di [`bpm/canonical_base/`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/canonical_base) dan pemrosesan **Structured Rotations** dari 132 pertandingan (*3.566 interval rotasi 5v5 terverifikasi*) dengan **Held-out 3-Fold Cross Validation** ($\lambda = 1000$).

---

## 📑 1. Audit Dataset & Metodologi Structured Rotation RAPM (Ter-Update)

Seluruh nama pemain dan variasi alias telah diaudit menggunakan parser kanonisasi [`bpm/audit_aliases.py`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/audit_aliases.py) dan disinkronkan secara presisi dengan [`bpm/canonical_base/base_season_2026_canonical.json`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/canonical_base/base_season_2026_canonical.json).

* **Metodologi Rotasi**: Menggunakan data *Structured Rotation Intervals* dari 123 game terverifikasi (3.566 interval 5v5).
* **Hyperparameter Tuning**: Regularisasi Ridge L2 ditentukan secara otomatis menggunakan **Held-Out 3-Fold Game Cross Validation** ($\lambda = 1000$ memberikan *out-of-sample error* terkecil $5845.81$).
* **Jumlah Pemain Terkualifikasi (*Qualified Players*)**: 179 Pemain.
* **Baseline Offense Liga**: 101.40 poin per 100 posesi.
* **Formulasi Utama**:
  $$\text{RAPM} = \text{ORAPM (Offensive Impact)} + \text{DRAPM (Defensive Impact)}$$
  *(Catatan: DRAPM diinversi sehingga nilai **positif (+)** menunjukkan kemampuan mencegah/menahan poin lawan per 100 posesi).*

---

## 📊 2. Tabel Audit RAPM Ter-Update (Structured Rotation RAPM $\lambda=1000$)

| Rank | Nama Pemain (Kanonis) | Tim | Stint Mins | Stint Poss | ORAPM | DRAPM | Total RAPM | Status & Peran Analitis |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **#1** | **Donell Cooper II** | DUB | 830.0 | 3,154.0 | **+6.59** | **-0.50** | **+6.09** | 🏆 **#1 Overall RAPM Liga** (Primary Playmaker) |
| **#2** | **Joshua Bryan Ibarra** | DUB | 674.1 | 2,561.5 | **+7.63** | **-1.66** | **+5.97** | 👑 **#1 League ORAPM Center** (Interior Dominance) |
| **#3** | **Niven Antone Glover** | SMP | 316.0 | 1,235.0 | **+3.26** | **+2.54** | **+5.80** | 🔥 Elite Two-Way Wing (Satria Muda) |
| **#6** | **Travin Marquell Thibodeaux** | BHB | 939.5 | 3,405.0 | **+5.06** | **-1.00** | **+4.06** | 📈 **Naik ke Top 6 Liga!** (MVP / Champion Engine) |
| **#32** | **Argus Sanyudy** | KBS | 151.2 | 574.5 | **+0.06** | **+1.40** | **+1.46** | 🛡️ Top Local Defensive Impact (+1.40 DRAPM) |
| **#61** | **Perrin Levon Buford** | PJB | 585.9 | 2,240.0 | **+1.28** | **-1.36** | **-0.08** | 🎯 **Teresolusi Sangat Stabil!** (BPM +23.78, ORAPM +1.28) |
| **#71** | **David Liberty Nuban** | BHB | 650.3 | 2,370.0 | **+1.67** | **-2.13** | **-0.46** | 🏹 Perimeter Floor Spacer (ORAPM Positif +1.67) |
| **#92** | **Muhammad Fhirdan Maulana Guntara** | BHB | 432.3 | 1,590.0 | **+1.31** | **-2.31** | **-1.00** | ⚡ Bench Connector & Game 5 Finals Hero (+11 +/-) |
| **#165** | **Teemo Tan ("Teemo Teemo")** | SWS | 530.4 | 1,870.0 | **-4.47** | **+0.25** | **-4.22** | 🏀 Primary PG on Young Squad |

---

## 🏀 3. Analisis Mendalam Individu Pemain (Pembaruan Data Rotasi Presisi)

### 1️⃣ Donell Cooper II (Dewa United Banten) — Rank #1 Ter-Update (RAPM +6.09)
* **ORAPM: +6.59** | **DRAPM: -0.50** | **Stint Mins: 830.0**
* **Analisis Mendalam**:
  * **Puncak Peringkat Liga (Rank #1)**: Pembuat assist ulung Dewa United ini resmi menduduki **posisi #1 RAPM di seluruh IBL 2026**.
  * Kehadirannya sebagai pengatur serangan murni mendongkrak efisiensi serangan tim sebesar **+6.59 poin per 100 posesi**.

---

### 2️⃣ Joshua Bryan Ibarra (Dewa United Banten) — Rank #2 Ter-Update (RAPM +5.97)
* **ORAPM: +7.63** | **DRAPM: -1.66** | **Stint Mins: 674.1**
* **Analisis Mendalam**:
  * **Dampak Ofensif Tertinggi di Antara Center (+7.63 ORAPM)**: Ibarra mencatatkan nilai serangan tertinggi kedua di liga dan paling tinggi di antara pemain berposisi Big Man.
  * Kehadirannya menarik perhatian pertahanan lawan di *paint*, menciptakan *double-team target* yang memberi ruang tembak bersih bagi penembak luar Dewa United.

---

### 3️⃣ Travin Marquell Thibodeaux (Borneo Hornbills) — Rank #6 Ter-Update (RAPM +4.06)
* **ORAPM: +5.06** | **DRAPM: -1.00** | **Stint Mins: 939.5**
* **Analisis Mendalam**:
  * **Tembus Top 6 Liga (Rank #6)**: Setelah penyesuaian rotasi terstruktur, nilai RAPM Thibodeaux membaik tajam menjadi **+4.06** dengan **ORAPM +5.06**.
  * Berstatus MVP & Juara IBL 2026 (**BPM +18.63, VORP +17.76**). Kehadirannya menjadi garansi efisiensi serangan tingkat tinggi Borneo Hornbills.

---

### 4️⃣ Perrin Levon Buford (Pelita Jaya) — Rank #61 Ter-Update (RAPM -0.08)
* **ORAPM: +1.28** | **DRAPM: -1.36** | **Stint Mins: 585.9**
* **Analisis Mendalam**:
  * **Hasil Resolusi Rotasi Sangat Stabil**: Dengan penyesuaian rotasi interval 5v5, menit stint Buford terhitung presisi pada **585.9 menit**.
  * **ORAPM Positif (+1.28)**: Sejalan dengan dominasi statistik individunya (**BPM +23.78, VORP +12.66** dengan 20.4 PPG, 9.2 RPG, 9.4 APG), nilai ORAPM Buford kini terhitung **POSITIF (+1.28)** dan mendekati nilai netral (RAPM -0.08), secara akurat mencerminkan efisiensi penyerangan tim saat ia bermain.

---

### 5️⃣ David Liberty Nuban (Borneo Hornbills) — Rank #71 Ter-Update (RAPM -0.46)
* **ORAPM: +1.67** | **DRAPM: -2.13** | **Stint Mins: 650.3**
* **Analisis Mendalam**:
  * **Perimeter Floor Spacer**: Nuban mempertahankan efisiensi serangan positif dengan **ORAPM +1.67**.
  * Ancaman tembakan luar (*off-ball gravity*) miliknya terbukti memberi ruang (*spacing*) penting bagi penyerangan Borneo Hornbills.

---

### 6️⃣ Muhammad Fhirdan Maulana Guntara (Borneo Hornbills) — Rank #92 Ter-Update (RAPM -1.00)
* **ORAPM: +1.31** | **DRAPM: -2.31** | **Stint Mins: 432.3**
* **Analisis Mendalam**:
  * Memiliki **ORAPM +1.31**. Terbukti menjadi pahlawan penentu Game 5 Final IBL 2026 dengan mengemas 7 rebound dan nilai **Plus/Minus `+11` (tertinggi dari seluruh pemain Borneo di Game 5)**.

---

### 7️⃣ Argus Sanyudy (Kesatria Bengawan Solo) — Rank #32 Ter-Update (RAPM +1.46)
* **ORAPM: +0.06** | **DRAPM: +1.40** | **Stint Mins: 151.2**
* **Analisis Mendalam**:
  * Tetap membuktikan peran pertahanan lokal yang solid dengan nilai **DRAPM +1.40** (positif menahan poin lawan).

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

## 🔗 Referensi File Terkait

* [`bpm/canonical_base/base_season_2026_canonical.json`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/canonical_base/base_season_2026_canonical.json)
* [`bpm/outputs/2026/rapm_season_2026_leaderboard.csv`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/outputs/2026/rapm_season_2026_leaderboard.csv)
* [`bpm/outputs/2026/rapm_season_2026_data.json`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/outputs/2026/rapm_season_2026_data.json)
* [`bpm/src/calculate_rapm.py`](file:///Users/rezel/Cursor/IBL%20Analytic/bpm/src/calculate_rapm.py)
