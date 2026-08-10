# Dokumentasi Analisis Pemain & Kasus Khusus BPM/VORP (IBL 2026)

> Status: **Aktif** | Ditinjau: **10 Agustus 2026**

Dokumen ini mencatat analisis mendalam mengenai kasus beberapa pemain spesifik di **IBL Analytics 2026** terkait kalkulasi metrik **Box Plus/Minus (BPM 2.0)** dan **Value Over Replacement Player (VORP)**.

> **Catatan Audit Terbaru (Skala Standar BBR VORP & Pembaruan Formula):**  
> Data di bawah ini telah diperbarui berdasarkan eksekusi pipeline `bpm/src/calculate_bpm.py` terbaru. VORP kini diskalakan menggunakan standar formula *Basketball Reference* (skala $+17.94$ s/d $-10.70$), dan total **179 pemain terkualifikasi** di leaderboard season 2026.

---

## 📑 Ringkasan Metrik Singkat

* **BPM (Box Plus/Minus):** Metrik *rate* (efisiensi per 100 *possessions*) yang membandingkan dampak bersih pemain terhadap rata-rata liga (`0.0`).
* **Raw BPM:** Metrik efisiensi statistik *box score* individu murni **sebelum** dikoreksi oleh *Net Rating* hasil menang/kalah tim.
* **VORP (Value Over Replacement Player):** Metrik *volume* terstandardisasiBasketball Reference yang mengukur kontribusi total pemain sepanjang musim dibanding *Replacement Level Player* (`-2.0` BPM):
  $$\text{VORP} = \left[ \text{BPM} - (-2.0) \right] \times \left( \frac{\text{Total Menit Bermain}}{\text{Musim Games} \times 40} \right)$$

---

## 🏀 Case Study Pemain

### 1. Teemo ("Teemo Teemo") — Satya Wacana Salatiga (SWS #25)

* **Statistik Utama:** 20 GP | 530.4 Menit (26.5 MPG) | 6.6 PPG | 2.7 RPG | 3.0 APG
* **Metrik Dampak (Audit Terbaru):**
  * **Final BPM:** **-27.83** ($\text{OBPM}: -20.44$, $\text{DBPM}: -7.39$)
  * **Raw BPM:** **+4.21**
  * **Final VORP:** **-10.70** (Peringkat **179 / 179 — Paling Bawah**)

#### 🔍 Alasan Peringkat Terbawah:
1. **Inefisiensi Tembakan Ber-Volume (FG% 29.5% & 3PT% 25.6%):**  
   Teemo meleset 117 kali dari 166 percobaan tembakan (FGA). Penalti tembakan meleset ($c_{\text{fga}} \times \text{FGA}$) mengalahkan kontribusi poin positifnya.
2. **Penalti Turnover Tinggi (49 TOV vs 59 AST):**  
   Turnover mendapat penalti paling berat di BPM ($c_{\text{tov}} = -0.964$). Rasio assist-to-turnover yang buruk menjatuhkan nilai OBPM.
3. **Penalti Marjin Tim SWS:**  
   Satya Wacana Salatiga mengalami banyak kekalahan besar di 2026, sehingga penalti *Team Adjustment* menarik Final BPM ke $-27.83$.
4. **Catatan Provenance Identitas Pemain:**  
   Pemain ini adalah **Teemo Tan** (guard Satya Wacana Salatiga 2026, mantan pemain Prawira Bandung). Parser PDF menduplikasi nama depan menjadi `"Teemo Teemo"` akibat laporan FIBA yang mencantumkan nama tunggal.

---

### 2. Avan Seputra — Kesatria Bengawan Solo (KBS #16)

* **Statistik Utama:** 23 GP | 638.6 Menit (27.8 MPG) | 10.0 PPG | 2.7 RPG | 1.7 APG
* **Metrik Dampak (Audit Terbaru):**
  * **Final BPM:** **-8.31** ($\text{OBPM}: -0.23$, $\text{DBPM}: -8.08$)
  * **Raw BPM:** **+4.14**
  * **Final VORP:** **-3.15** (Peringkat **161 / 179**)

#### 🔍 Alasan BPM Negatif & VORP Rendah:
1. **Shot Volume Inefficiency (34.3% FG & 32.1% 3PT):**  
   Avan mengambil 254 FGA untuk mencetak 229 poin. Penalti tembakan meleset menghapus sebagian besar poin positifnya.
2. **Kontribusi Non-Skor Rendah untuk 27.8 MPG:**  
   Sebagai *starter/rotation wing* dengan jam main tinggi, angka 1.7 APG dan 0.48 SPG tergolong di bawah rata-rata per 100 *possessions*.
3. **Analisis Efisiensi Tembakan (FG% vs eFG% vs TS%):**
   * **FG% (34.3%):** Akurasi murni tanpa bobot 3-pointer ($\frac{87}{254}$).
   * **eFG% (41.3%):** Memperhitungkan bonus 1.5x tembakan 3 angka ($\frac{87 + 0.5 \times 34}{254}$).
   * **TS% (43.6%):** Memperhitungkan akurasi total termasuk Free Throw. Angka $43.6\%$ masih jauh di bawah rata-rata liga ($53\%–56\%$).

---

### 3. Rio Disi — Dewa United Banten (DUB)

* **Statistik Utama:** 26 GP | 625.0 Menit (24.0 MPG) | 10.6 PPG | 2.1 RPG | 2.3 APG
* **Metrik Dampak (Audit Terbaru):**
  * **Final BPM:** **+3.25** ($\text{OBPM}: +4.96$, $\text{DBPM}: -1.71$)
  * **Raw BPM:** **+7.73**
  * **Final VORP:** **+2.56** (Peringkat **32 / 179**)

#### 🔍 Mengapa Teratas di Tabel Lokal Dashboard tapi Bukan di BPM/VORP?
1. **Sorting Tabel Lokal Dashboard (Volume Scoring):**  
   Tabel di dashboard secara *default* diurutkan berdasarkan **Total Poin / PPG**. Rio Disi adalah pencetak poin terbanyak untuk kategori pemain lokal Indonesia (10.6 PPG), sehingga menempati **Peringkat #1 di Tabel Lokal Dashboard**.
2. **Leaderboard BPM / VORP (Overall Net Efficiency):**  
   Rio Disi menempati **Peringkat 32 Liga** dengan BPM positif $+3.25$ dan OBPM $+4.96$. Pemain lokal lain seperti **Andakara Prastawa (+16.24 BPM)** dan **Yudha Saputera (+10.45 BPM)** memiliki dampak efisiensi *playmaking/court spacing* yang lebih tinggi.

---

### 4. Adonnecy Joshua Bramah — Pacific Caesar Surabaya (PCF)

* **Statistik Utama:** 20 GP | 786.3 Menit (39.3 MPG) | **30.4 PPG** | **12.8 RPG** | **5.3 APG**
* **Metrik Dampak (Audit Terbaru):**
  * **Final BPM:** **-7.76** ($\text{OBPM}: +1.91$, $\text{DBPM}: -9.68$)
  * **Raw BPM:** **+18.42** 🟢 *(Monster Individual Production)*
  * **Final VORP:** **-3.54** (Peringkat **164 / 179**)

#### 开启 Paradoks EFF/Game Sangat Tinggi vs BPM Negatif:
1. **Raw BPM Individual Luar Biasa (+18.42):**  
   Statistik *box score* individu Bramah sangat dominan (30.4 PPG, 12.8 RPG, 5.3 APG), menghasilkan **Raw BPM sebesar +18.42** (salah satu yang tertinggi di seluruh liga secara statistik murni).
2. **Penalti Koreksi Marjin Kekalahan Tim (Team Adjustment):**  
   Bramah bermain untuk Pacific Caesar Surabaya (PCF) yang mengalami marjin kekalahan rata-rata **-14.0 poin per game** (Net Rating $\approx -30.0$). Algoritma memberikan penalti *Team Adjustment* besar kepada seluruh pemain PCF agar total BPM tim seimbang dengan efisiensi riil tim di lapangan, menyeret Final BPM Bramah menjadi **-7.76**.
3. **Inefisiensi Individu Ber-Volume (81 TOV & 258 Missed Shots):**  
   Bramah melakukan 4.05 *turnover* per game, akurasi 3-pointer hanya 16.0% (12/75), dan meleset 68 kali di garis Free Throw (115/183 FT).

---

### 5. Muhammad Fhirdan Maulana Guntara — Bogor Hornbills (BHB #30)

* **Statistik Utama:** 32 GP | 470.8 Menit (14.7 MPG) | 3.0 PPG | 3.1 RPG | 1.8 APG
* **Metrik Dampak (Audit Terbaru):**
  * **Final BPM:** **+3.41** ($\text{OBPM}: +1.72$, $\text{DBPM}: +1.69$)
  * **Raw BPM:** **+6.24**
  * **Final VORP:** **+1.99** (Peringkat **38 / 179**)

#### 🔍 Mengapa Angkanya Lebih Tinggi di Offense (+1.72) Dibanding Defense (+1.69)?
1. **Offensive Role Adjustment Bonus (+2.774):**  
   Fhirdan bermain sangat hemat tembakan buruk (hanya 78 FGA dalam 470.8 menit). Algoritma BPM 2.0 mengklasifikasikannya sebagai *Role 5.0 (Receiver)* yang mendapatkan bonus peran $+2.774$ karena menjaga *spacing* dan tidak membuang-buang *possession*.
2. **Tinggi Angka Offensive Rebound (45 ORB vs 55 DRB):**  
   Hampir 50% rebound Fhirdan adalah *Offensive Rebound* ($o_{\text{orb}} = 0.395$). Statistik ini memberi bobot positif langsung pada komponen serangan.
3. **Keterbatasan Metrik DBPM Berbasis Box Score:**  
   Pekerjaan utama Fhirdan sebagai *perimeter/wing defensive specialist* (menempel bintang lawan, *deny pass*, *contest shot*) **tidak tercatat sebagai angka di box score**. Statistik pertahanan box score hanya mencatat STL, BLK, dan DRB, sehingga nilai DBPM murni tercatat **+1.69** (tetap positif dan solid di atas rata-rata liga).

---

*Dokumen ini diperbarui secara otomatis berdasarkan audit pipeline BPM 2.0 IBL Analytics terbaru.*
