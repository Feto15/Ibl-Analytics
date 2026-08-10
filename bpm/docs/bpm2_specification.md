# Dokumentasi Spesifikasi dan Metodologi Box Plus/Minus 2.0 (BPM 2.0)

**Terakhir diperbarui:** 9 Agustus 2026

**Catatan perubahan:** `bpm/docs/impact-metrics-update-2026-08-09.md`

Dokumen ini berisi ringkasan teknis komprehensif dari spesifikasi **Box Plus/Minus Version 2.0 (BPM 2.0)** yang dikembangkan oleh Daniel Myers (*Basketball Reference*, Februari 2020), serta panduan implementasinya pada project **IBL Analytics**.

---

## 1. Pendahuluan & Pengertian Utama

**Box Plus/Minus (BPM 2.0)** adalah metrik berbasis *box score* tradisional yang mengestimasi kontribusi bersih seorang pemain bola basket per 100 penguasaan bola (*possessions*) relatif terhadap pemain rata-rata liga (di mana rata-rata liga ditetapkan sebagai `0.0`).

- **Sifat Metrik:** Pure Rate Statistic (Terstandardisasi per 100 penguasaan bola tim).
- **Independen Menit:** BPM tidak memperhitungkan total durasi bermain (total menit dihitung secara terpisah melalui metrik VORP).
- **Data Input:** Hanya membutuhkan data box score tradisional (poin, rebound, assist, steal, block, turnover, foul, FG/FT/3P attempt & made, serta menit bermain tim). Tidak memerlukan data *tracking* posisi kamera atau data *play-by-play* non-tradisional.

---

## 2. Skala dan Standar Nilai (Baseline Metric Scale)

Dalam skala BPM 2.0, nilai `0.0` adalah rata-rata liga. Distribusi nilai pemain digolongkan sebagai berikut:

| Nilai BPM | Kategori / Peran Pemain | Contoh Referensi (NBA / Global) |
| :--- | :--- | :--- |
| **+10.0+** | All-Time Historic Season | Musim puncak Michael Jordan, LeBron James, Nikola Jokic |
| **+8.0** | MVP Level Season | Musim puncak Dirk Nowitzki, Shaquille O'Neal |
| **+6.0** | All-NBA Season | Pemain Utama Tim Juara / All-NBA First/Second Team |
| **+4.0** | All-Star Consideration | Pemain All-Star / Kontributor Utama |
| **+2.0** | Good Starter | Pemain Inti Solid |
| **0.0** | Decent Starter / Solid 6th Man | Pemain Rata-Rata Liga |
| **-2.0** | Replacement Level (Bench) | Pemain Cadangan Standar (Baseline VORP) |
| **< -2.0** | End-of-Bench / Sub-Replacement | Pemain Pelapis / Pemain dengan Dampak Negatif |

---

## 3. Data Input yang Dibutuhkan

Untuk menghitung BPM 2.0 secara presisi, dibutuhkan data berikut:

1. **Statistik Box Score Pemain per 100 Possessions Tim:**
   - Minutes (`MP`), Points (`PTS`), Field Goals Made/Attempted (`FGM`, `FGA`), 3-Point Made (`3PM`), Free Throws Made/Attempted (`FTM`, `FTA`), Offensive Rebounds (`ORB`), Defensive Rebounds (`DRB`), Assists (`AST`), Steals (`STL`), Blocks (`BLK`), Turnovers (`TOV`), Personal Fouls (`PF`).
2. **Efisiensi dan Possessions Tim:**
   - Adjusted Team Efficiency per 100 possessions.
   - Total Menit Tim (*Team Minutes*, misalnya 200 menit per game untuk FIBA 40-menit / IBL).
3. **Estimasi Posisi dan Peran Serangan Pemain:**
   - Posisi lapangan (*Position Spectrum*) dari 1.0 (PG) hingga 5.0 (C).
   - Peran serangan (*Offensive Role Spectrum*) dari 1.0 (Creator) hingga 5.0 (Receiver).

---

## 4. Urutan Langkah Kalkulasi (Sequence of Calculation)

```
[ Data Box Score Pemain & Tim ]
               │
               ▼
   [ 1. Estimasi Posisi & Peran (Position & Offensive Role) ]
               │
               ▼
   [ 2. Penentuan Koefisien Linear berdasarkan Posisi ]
               │
               ▼
   [ 3. Penyesuaian Skor Tembakan Konteks Tim (Adjusted Points) ]
               │
               ▼
   [ 4. Kalkulasi Raw BPM ]
               │
               ▼
   [ 5. Kalkulasi Team Adjustment & Lead Correction ]
               │
               ▼
   [ 6. Final BPM = Raw BPM + Team Adjustment ]
               │
               ▼
   [ 7. Pemisahan OBPM, DBPM & Kalkulasi VORP ]
```

---

## 5. Matriks Koefisien Regresi BPM 2.0

Koefisien statistik berubah secara linear bergantung pada nilai posisi pemain dari **Posisi 1.0 (Point Guard)** hingga **Posisi 5.0 (Center)**:

### A. Koefisien Regresi Total BPM

| Variabel Statistik | Koefisien Posisi 1.0 (PG) | Koefisien Posisi 5.0 (C) | Catatan & Rationale |
| :--- | :---: | :---: | :--- |
| **Pts (Adjusted for Team Context)** | `0.860` | `0.860` | Konstan di semua posisi |
| **3PM (3-Pointer Made)** | `0.389` | `0.389` | Bonus konstan untuk efek *court spacing* |
| **AST (Assists)** | `0.580` | `1.034` | Assist dari Center dinilai jauh lebih tinggi daripada Guard |
| **TO (Turnovers)** | `-0.964` | `-0.964` | Kerugian penguasaan bola konstan |
| **ORB (Offensive Rebounds)** | `0.613` | `0.181` | Offensive rebound oleh Guard lebih berharga |
| **DRB (Defensive Rebounds)** | `0.116` | `0.181` | DRB oleh Guard nilai individunya sangat kecil |
| **STL (Steals)** | `1.369` | `1.008` | Steal oleh Guard sedikit lebih bernilai |
| **BLK (Blocks)** | `1.327` | `0.703` | Block oleh Guard bernilai sangat tinggi |
| **PF (Personal Fouls)** | `-0.367` | `-0.367` | Penalti pelanggaran konstan |

### B. Koefisien Tambahan Berdasarkan Peran Serangan (Offensive Role 1.0 Creator s/d 5.0 Receiver)

| Variabel Statistik | Role 1.0 (Creator) | Role 5.0 (Receiver) | Catatan |
| :--- | :---: | :---: | :--- |
| **FGA (Field Goal Attempts)** | `-0.560` | `-0.780` | Beban missed/attempt lebih besar bagi *low-usage receiver* |
| **FTA (Free Throw Attempts = 0.44 * FGA)** | `-0.246` | `-0.343` | Dihitung seimbang dengan bobot FT |

---

## 6. Konstanta Penyesuaian Posisi & Peran

Selain koefisien variabel di atas, terdapat **konstanta penyesuaian (*adjustment constants*)**:

### A. Position Adjustment Constant
- Posisi 3.0 (SF) s/d 5.0 (C): `0.00`
- Posisi 1.0 (PG): `-0.818` (berubah secara linear dari posisi 3 ke posisi 1).
- *Rationale:* Guard menerima penalti kecil karena banyak kontribusi pertahanan luar (*perimeter defense*) yang tidak tercatat di box score.

### B. Offensive Role Adjustment Constant
- Role 1.0 (Creator): `-2.774`
- Role 3.0 (Neutral): `0.00`
- Role 5.0 (Receiver): `+2.774`
- *Rationale:* Pemain *receiver/play-finisher* dibantu penyesuaian positif karena box score cenderung menekan angka pemain dengan peran serangan kecil.

---

## 7. Penyesuaian Tim (Team Adjustment) & Lead Correction

Setiap pemain dalam satu tim mendapatkan nilai **Team Adjustment** yang sama. Formula ini menyesuaikan total Raw BPM seluruh pemain tim agar sama dengan **Net Rating / Adjusted Efficiency Tim**:

$$\text{Team Adjustment} = \text{Adjusted Team Rating} - \sum \left( \text{Raw BPM}_i \times \% \text{Minutes Played}_i \right)$$

- **Koreksi Keunggulan (Lead Correction):** Tim yang sedang unggul cenderung bermain 0.35 poin/100 possession lebih rendah per 1 poin keunggulan rata-rata. Efek ini disesuaikan sebesar `0.5 * (-0.35 * Average Lead)`.
- Nilai konstanta Team Adjustment biasanya berada di kisaran `-8.0` (sekaligus berfungsi sebagai *intercept* regresi).

---

## 8. Pemisahan OBPM (Offense), DBPM (Defense), dan VORP

### A. Offensive Box Plus/Minus (OBPM)
OBPM dihitung dengan rumus regresi yang sama, namun menggunakan set koefisien khusus serangan (misalnya koefisien `Pts` = `0.605`, `3PM` = `0.477`, dll.).

### B. Defensive Box Plus/Minus (DBPM)
Defensive BPM dihitung dari selisih BPM Total dan OBPM:
$$\text{DBPM} = \text{BPM} - \text{OBPM}$$

### C. Value Over Replacement Player (VORP)
VORP mengukur kontribusi akumulatif total pemain sepanjang musim dibandingkan pemain tingkat pengganti (*replacement level* = `-2.0` BPM):

$$\text{VORP} = \left[ \text{BPM} - (-2.0) \right] \times \left( \frac{\text{Minutes Played}}{\text{Team Games} \times \text{Regulation Minutes}} \right)$$

*Catatan untuk IBL Analytics:* `Regulation Minutes` untuk FIBA/IBL adalah **40 menit** (bukan 48 menit seperti NBA).

---

## 9. Contoh Perhitungan Nyata (LeBron James 2017)

- **Posisi Terestimasi:** 2.3 | **Offensive Role:** 1.0 (Pure Creator)
- **Kalkulasi Variabel Per 100 Possessions:**
  - Pts Adjusted: `26.1`
  - 3PM: `0.9` | AST: `8.4` | TO: `-5.2` | ORB: `0.8` | DRB: `1.3` | STL: `2.0` | BLK: `0.9` | PF: `-0.9`
  - FGA Penalty: `-13.4` | FTA Penalty: `-2.3`
  - **Subtotal Matriks:** `18.7`
- **Position & Role Constants:** `-0.3` (Position) + `-2.8` (Role) = `-3.1`
- **Raw BPM:** `18.7 - 3.1 = 15.6`
- **Team Adjustment (Cleveland 2017):** `-8.0`
- **Final BPM 2.0:** `15.6 - 8.0 = +7.6`

---

## 10. Implementasi IBL Analytics

Implementasi aktif berada di `bpm/src/calculate_bpm.py` dengan versi formula
`bpm-2.0-ibl-season-v2`.

1. Final box score dipilih melalui selector extractor yang menolak laporan HALF sebagai hasil final.
2. Statistik pemain diagregasi per musim dan tim sebelum posisi, offensive role, dan BPM dihitung.
3. Statistik per 100 menggunakan estimasi possession tim saat pemain berada di lapangan: possession pertandingan dikalikan proporsi menit pemain terhadap durasi pertandingan.
4. Posisi dan role menggunakan regresi BPM 2.0, prior 50 menit, batas 1-5, serta normalisasi rata-rata tim ke 3.0.
5. Poin disesuaikan terhadap konteks efisiensi shooting tim dan liga.
6. Koefisien total BPM dan OBPM mengikuti tabel BPM 2.0. DBPM dihitung sebagai `BPM - OBPM`.
7. Team adjustment total diarahkan ke net rating tim. Team adjustment offense diarahkan ke offensive rating relatif terhadap liga.
8. VORP memakai replacement level `-2.0`, durasi regulasi FIBA 40 menit, dan jumlah pertandingan maksimum tim pada dataset sebagai denominator musim.

### Batasan

- Belum ada strength-of-schedule adjustment.
- Belum ada average-lead correction.
- Estimasi possession memakai formula box score `FGA + 0.44 * FTA - ORB + TOV`, bukan possession ID aktual.
- Angka ini adalah adaptasi season-level BPM 2.0 untuk IBL, bukan reproduksi identik nilai Basketball Reference.
- Tidak ada shrinkage tambahan pada nilai BPM akhir. Prior hanya digunakan untuk stabilisasi estimasi posisi dan role.

Metadata keterbatasan dan versi formula disimpan bersama hasil JSON agar dashboard tidak menampilkan metrik tanpa provenance.

## 11. Rotation RAPM

Implementasi `bpm/src/calculate_rapm.py` memakai lineup lima pemain dari Rotation Summary, bukan menebak lineup berdasarkan urutan pemain di PBP.

1. Timeline home dan away digabung menjadi interval 5-lawan-5.
2. Skor berasal dari scoreboard kumulatif PBP. Jika skor dan substitution memiliki clock yang sama, urutan event menentukan lineup lama atau baru.
3. Pertandingan dengan coverage rotation kurang dari 98%, pemain rotation unresolved, atau skor akhir yang tidak rekonsiliasi dikeluarkan dari model.
4. Semua pemain yang muncul di pertandingan valid masuk ke regresi. Ambang 15 menit hanya digunakan untuk leaderboard akhir.
5. Ridge lambda dipilih dengan validasi silang berdasarkan pertandingan, sehingga stint dari pertandingan yang sama tidak bocor antara data train dan validation.
6. ORAPM dan DRAPM dihitung bersama; RAPM adalah jumlah keduanya.

Possession per stint masih merupakan estimasi possession final box score yang diprorata berdasarkan durasi interval. Karena itu metadata menandai `possession_exact: false`; hasil ini harus disebut **rotation RAPM estimate**, bukan possession-exact RAPM.
