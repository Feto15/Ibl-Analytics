# IBL Team Four Factors

> Status: **Metodologi aktif** | Terakhir diperbarui: **10 Agustus 2026**

## Tujuan

Four Factors pada halaman Advanced membandingkan empat komponen performa tim
yang diperkenalkan Dean Oliver: shooting, turnover, rebounding, dan free throw.
Implementasi mengikuti definisi Basketball Reference dan dihitung dari agregat
box score tim, bukan dari rata-rata persentase setiap pertandingan.

Referensi: <https://www.basketball-reference.com/about/factors.html>

## Formula Offense

```text
eFG%  = 100 * (FGM + 0.5 * 3PM) / FGA
TOV%  = 100 * TOV / (FGA + 0.44 * FTA + TOV)
ORB%  = 100 * ORB / (ORB + opponent DRB)
FT/FGA = 100 * FTM / FGA
```

Nilai eFG%, ORB%, dan FT/FGA yang lebih tinggi lebih baik. TOV% yang lebih
rendah lebih baik.

## Formula Defense

```text
Opp eFG%  = 100 * (opponent FGM + 0.5 * opponent 3PM) / opponent FGA
Opp TOV%  = 100 * opponent TOV
            / (opponent FGA + 0.44 * opponent FTA + opponent TOV)
DRB%      = 100 * DRB / (DRB + opponent ORB)
Opp FT/FGA = 100 * opponent FTM / opponent FGA
```

Nilai Opp eFG% dan Opp FT/FGA yang lebih rendah lebih baik. Opp TOV% dan DRB%
yang lebih tinggi lebih baik karena menunjukkan turnover yang dipaksakan dan
rebound defensif yang diamankan.

## Bobot Interpretasi

- Shooting: 40%.
- Turnover: 25%.
- Rebounding: 20%.
- Free throw: 15%.

Bobot tersebut ditampilkan sebagai prioritas interpretasi. Dashboard tidak
menggabungkannya menjadi satu skor komposit karena Basketball Reference tidak
menetapkan formula skor total resmi dari keempat bobot tersebut.

## Sumber dan Validasi

- Sumber: `team_game_stats` dan baris tim lawan pada pertandingan yang sama.
- Musim mengikuti dataset Advanced yang aktif, saat ini 2026.
- Alias tim diselesaikan dengan canonical team identity yang sama dengan query
  dashboard lainnya.
- Hanya game dengan seluruh input Four Factors untuk kedua tim yang dimasukkan.
- Kolom `Game Valid` menampilkan `game lengkap / seluruh game tim`, sehingga
  kekurangan box score terlihat dan tidak diubah diam-diam menjadi nol.
- FT/FGA memakai free throw **made**, sesuai definisi Basketball Reference;
  metrik ini bukan FTA/FGA.
