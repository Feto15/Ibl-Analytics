# Dokumentasi Analisis Pemain & Kasus Khusus BPM/VORP (IBL 2026)

> **Status arsip:** angka BPM/VORP pada studi kasus di bawah berasal dari formula lama dan tidak boleh dipakai sebagai hasil terbaru. Sumber aktif adalah `bpm_season_2026_data.json` dengan `method_version: bpm-2.0-ibl-season-v2`. Narasi perlu dihitung ulang sebelum dipublikasikan.

Dokumen ini mencatat analisis mendalam mengenai kasus beberapa pemain spesifik di **IBL Analytics 2026** terkait kalkulasi metrik **Box Plus/Minus (BPM 2.0)** dan **Value Over Replacement Player (VORP)**.

> **Catatan Audit (Raw Manifest & Shared Identity Config):**  
> Data di bawah ini dihitung dari `data/processed/2026/base/manifest.jsonl` dengan aturan nama bersama pada `reference/player-identities.json`. Alias pemain diselesaikan saat kalkulasi tanpa membuat salinan manifest kanonis terpisah. Hasil BPM saat ini memiliki **179 pemain terkualifikasi** untuk musim 2026.

---

## 📑 Ringkasan Metrik Singkat

* **BPM (Box Plus/Minus):** Metrik *rate* (efisiensi per 100 *possessions*) yang membandingkan dampak bersih pemain terhadap rata-rata liga (`0.0`).
* **Raw BPM:** Metrik efisiensi statistik *box score* individu murni **sebelum** dikoreksi oleh *Net Rating* hasil menang/kalah tim.
* **VORP (Value Over Replacement Player):** Metrik *volume* (akumulatif kumulatif semusim) yang membandingkan kontribusi total pemain terhadap *Replacement Level Player* (`-2.0` BPM):
  $$\text{VORP} = \left[ \text{BPM} - (-2.0) \right] \times \left( \frac{\text{Total Menit Bermain}}{\text{Pertandingan Musim} \times 40} \right)$$

---

## 🏀 Case Study Pemain

### 1. Teemo ("Teemo Teemo") — Satya Wacana Salatiga (SWS #25)

* **Statistik Utama:** 20 GP | 530.6 Menit (26.5 MPG) | 6.6 PPG | 2.7 RPG | 3.0 APG
* **Metrik Dampak (Hasil Terbaru):**
  * **Final BPM:** **-22.39** ($\text{OBPM}: -16.11$, $\text{DBPM}: -6.28$)
  * **Raw BPM:** **+0.94** | **Raw VORP:** **+38.97**
  * **Final VORP:** **-270.42** (Peringkat **178 / 179**)

#### 🔍 Alasan Peringkat Terbawah (Paling Bawah):
1. **Inefisiensi Tembakan Ber-Volume (FG% 29.5% & 3PT% 25.6%):**  
   Teemo meleset 117 kali dari 166 percobaan tembakan (FGA). Dalam rumus BPM 2.0, penalti tembakan meleset ($c_{\text{fga}} \times \text{FGA}$) mengalahkan kontribusi positif dari poin yang dicetak.
2. **Penalti Turnover Tinggi (49 TOV vs 59 AST):**  
   Turnover adalah statistik individu dengan penalti terberat dalam BPM ($c_{\text{tov}} = -0.964$). Rasio *assist-to-turnover* yang mendekati 1:1 menjatuhkan nilai OBPM secara signifikan.
3. **Penalti Akumulasi Menit Bermain (530.6 Menit):**  
   Karena Final BPM Teemo jauh di bawah *replacement level* ($-22.39$ vs $-2.0$), setiap menit ia berada di lapangan menumpuk penalti VORP negatif yang sangat besar semusim ($-270.42$).
4. **Catatan Provenance Identitas Pemain:**  
   Pemain ini adalah **Teemo Tan** (guard Satya Wacana Salatiga 2026, mantan pemain Prawira Bandung). Karena lembar PDF resmi IBL/FIBA hanya mencantumkan nama tunggal "Teemo", sistem parser PDF menduplikasi nama depan menjadi `"Teemo Teemo"`.

---

### 2. Avan Seputra — Kesatria Bengawan Solo (KBS #16)

* **Statistik Utama:** 23 GP | 638.7 Menit (27.8 MPG) | 10.0 PPG | 2.7 RPG | 1.7 APG
* **Metrik Dampak (Hasil Terbaru):**
  * **Final BPM:** **-7.63** ($\text{OBPM}: -5.75$, $\text{DBPM}: -1.88$)
  * **Raw BPM:** **+2.48** | **Raw VORP:** **+71.54**
  * **Final VORP:** **-89.85** (Peringkat **168 / 179**)

#### 🔍 Alasan BPM Negatif & VORP Rendah:
1. **Shot Volume Inefficiency (34.3% FG & 32.1% 3PT):**  
   Avan mencetak 229 poin dari 254 percobaan tembakan (FGA). Penalti FGA ($-0.670 \times 254 = -170.2$) menghapus sebagian besar kontribusi poin positifnya.
2. **Kontribusi Non-Skor Rendah untuk 27.8 MPG:**  
   Sebagai *starter/rotation wing* dengan jam main tinggi, angka 1.7 APG dan 0.48 SPG tergolong di bawah rata-rata per 100 *possessions*.
3. **Analisis Efisiensi Tembakan (FG% vs eFG% vs TS%):**
   * **FG% (34.3%):** Akurasi murni tanpa bobot tembakan 3 angka ($\frac{87}{254}$).
   * **eFG% (41.3%):** Memperhitungkan bobot bonus 1.5x tembakan 3-pointer ($\frac{87 + 0.5 \times 34}{254}$).
   * **TS% (43.6%):** Memperhitungkan akurasi total termasuk Free Throw ($\frac{229}{2 \times (254 + 0.44 \times 27)}$).
   * *Meskipun TS% Avan 43.6%, angka ini masih di bawah rata-rata liga (53%–56%), sehingga BPM tetap bernilai negatif.*

---

### 3. Rio Disi — Dewa United Banten (DUB)

* **Statistik Utama:** 26 GP | 625.3 Menit (24.1 MPG) | 10.6 PPG | 2.1 RPG | 2.3 APG
* **Metrik Dampak (Hasil Terbaru):**
  * **Final BPM:** **+0.15** ($\text{OBPM}: -0.40$, $\text{DBPM}: +0.56$)
  * **Raw BPM:** **+4.36** | **Raw VORP:** **+99.42**
  * **Final VORP:** **+33.67** (Peringkat **48 / 179**)

#### 🔍 Mengapa Teratas di Tabel Lokal Dashboard tapi Bukan di BPM/VORP?
1. **Sorting Tabel Lokal Dashboard (Volume Scoring):**  
   Tabel pemain di dashboard secara *default* diurutkan berdasarkan **Total Poin / PPG**. Rio Disi adalah pencetak poin terbanyak untuk kategori pemain lokal Indonesia (10.6–12.0 PPG), sehingga menempati **Peringkat #1 di Tabel Lokal Dashboard**.
2. **Leaderboard BPM / VORP (Overall Net Efficiency):**  
   BPM/VORP mengukur dampak efisiensi serbaguna per 100 *possessions* (skor, assist, rebound, steal, block, minus turnover). 
   Pemain lokal lain seperti **Andakara Prastawa (+10.11 BPM)**, **Agassi Goantara (+8.85 BPM)**, dan **Yudha Saputera (+7.19 BPM)** berada jauh di atas Rio Disi (+0.15 BPM) karena kontribusi *playmaking*, *defense*, *steal*, dan efisiensi *court spacing* yang lebih tinggi.

---

### 4. Adonnecy Joshua Bramah — Pacific Caesar Surabaya (PCF)

* **Statistik Utama:** 20 GP | 786.3 Menit (39.3 MPG) | **30.4 PPG** | **12.8 RPG** | **5.3 APG**
* **Metrik Dampak (Hasil Terbaru):**
  * **Final BPM:** **-6.94** ($\text{OBPM}: -6.82$, $\text{DBPM}: -0.11$)
  * **Raw BPM:** **+14.27** | **Raw VORP:** **+319.75** 🟢 *(Monster Individual Production)*
  * **Final VORP:** **-97.04** (Peringkat **169 / 179**)

#### 🔍 Paradoks EFF/Game Sangat Tinggi vs BPM Negatif:
1. **Raw BPM Individual Sangat Tinggi (+14.27):**  
   Statistik *box score* individu Bramah memang luar biasa (30.4 PPG, 12.8 RPG, 5.3 APG), menghasilkan **Raw BPM sebesar +14.27** dan **Raw VORP +319.75** (salah satu yang tertinggi di liga secara statistik murni).
2. **Penalti Koreksi Marjin Kekalahan Tim (Team Adjustment):**  
   Bramah bermain untuk Pacific Caesar Surabaya (PCF) yang mengalami marjin kekalahan rata-rata **-14.0 poin per game** (Net Rating $\approx -30.0$). Algoritma BPM 2.0 memberikan penalti *Team Adjustment* besar kepada seluruh pemain PCF agar total BPM tim sama dengan efisiensi riil di lapangan, menyeret Final BPM Bramah menjadi **-6.94**.
3. **Inefisiensi Individu Ber-Volume (81 TOV & 258 Missed Shots):**  
   Bramah melakukan 4.05 *turnover* per game (81 total TOV), akurasi 3-pointer hanya 16.0% (12/75), dan meleset 68 kali di garis Free Throw (115/183 FT).
4. **Penalti Jam Main Ekstrem (39.3 MPG):**  
   Bramah bermain hampir penuh 40 menit tiap pertandingan (786.3 menit total). Karena Final BPM-nya berada di bawah *replacement level* ($-6.94$), jam main raksasa tersebut mengakumulasi VORP negatif hingga **-97.04**.

---

### 5. Muhammad Fhirdan Maulana Guntara — Bogor Hornbills (BHB #30)

* **Statistik Utama:** 32 GP | 470.6 Menit (14.7 MPG) | 3.0 PPG | 3.1 RPG | 1.8 APG
* **Metrik Dampak (Hasil Terbaru):**
  * **Final BPM:** **+4.34** ($\text{OBPM}: +2.84$, $\text{DBPM}: +1.50$)
  * **Raw BPM:** **+3.48** | **Raw VORP:** **+64.43**
  * **Final VORP:** **+74.57** (Peringkat **30 / 179**)

#### 🔍 Mengapa Angkanya Lebih Tinggi di Offense (+2.84) Dibanding Defense (+1.50)?
1. **Offensive Role Adjustment Bonus (+2.774):**  
   Fhirdan bermain sangat hemat tembakan buruk (hanya 78 FGA dalam 470.6 menit). Algoritma BPM 2.0 mengklasifikasikannya sebagai *Role 5.0 (Receiver)* yang mendapatkan bonus peran $+2.774$ karena menjaga *spacing* dan tidak membuang-buang *possession*.
2. **Tinggi Angka Offensive Rebound (45 ORB vs 55 DRB):**  
   Hampir 50% rebound Fhirdan adalah *Offensive Rebound* ($o_{\text{orb}} = 0.395$). Statistik ini memberi bobot positif langsung pada komponen serangan.
3. **Keterbatasan Metrik DBPM Berbasis Box Score:**  
   Pekerjaan utama Fhirdan sebagai *perimeter/wing defensive specialist* (menempel bintang lawan, *deny pass*, *contest shot*) **tidak tercatat sebagai angka di box score**. Statistik pertahanan box score hanya mencatat STL, BLK, dan DRB, sehingga nilai DBPM murni tercatat **+1.50** (tetap positif dan solid di atas rata-rata liga).

---

*Dokumen ini diperbarui secara otomatis setelah konsolidasi penggabungan alias pemain IBL 2026.*
