# Desain Data

> Status: **Aktif** | Ditinjau: **11 Agustus 2026**

Satu pertandingan disimpan sekali di `games`, sedangkan semua PDF sumber
dicatat di `reports`. Statistik pemain, statistik tim, dan play-by-play selalu
menunjuk kembali ke laporan sumber agar angka dashboard bisa diaudit.

Data utama dashboard:

- `games` dan `game_periods`: jadwal, hasil, dan skor quarter.
- `team_game_stats`: statistik tim per pertandingan.
- `player_game_stats`: statistik pemain.
- `play_by_play_events`: kronologi pertandingan.

Identitas pemain:

- `players`: catatan nama mentah yang tetap dipakai semua data sumber.
- `player_identities`: satu identitas kanonis, nama tampilan, dan kategori
  lokal/import untuk setiap pemain.
- `player_identity_members`: pemetaan setiap `players.player_id` mentah ke
  identitas kanonis tanpa mengubah foreign key statistik yang sudah ada.
- `player_identity_aliases`: variasi nama eksplisit dari konfigurasi untuk
  audit dan sinkronisasi importer.

Data lanjutan:

- `shots`: lokasi, 2P/3P, area, dan hasil tembakan.
- `shot_pbp_candidates`: kandidat play-by-play untuk shot yang belum bisa
  dipasangkan secara unik.
- `game_rosters`: roster, posisi, tinggi, umur, rata-rata kompetisi, serta
  starter yang diturunkan dari rotation.
- `lineup_summaries`: performa aggregate kombinasi lima pemain.
- `lineup_stints`: urutan kombinasi lima pemain di lapangan.
- `rotation_segments`: waktu pemain berada di lapangan.
- `player_plus_minus_details`: perbandingan statistik saat pemain on/off.
- `shot_area_report_totals`: total laporan Shot Areas untuk validasi silang.
- `team_game_metrics`: possessions, pace, dan rating turunan.
- `analytics_runs`: versi metode, hash sumber, metadata kualitas, dan penanda
  run aktif untuk metrik Advanced per musim.
- `player_bpm_metrics`: BPM, OBPM, DBPM, VORP, dan komponen raw per run.
- `player_rapm_metrics`: RAPM, ORAPM, DRAPM, menit stint, dan possession per run.
- `player_individual_ratings`: Individual ORtg/DRtg, Floor%, Stop%, possession,
  dan status validasi per run.
- `validation_issues`: data yang harus diperiksa.

Tabel metrik Advanced menunjuk ke identitas pemain kanonis. Dashboard hanya
memilih satu run aktif untuk masing-masing `bpm`, `rapm`, dan
`individual_ratings` pada musim terbaru yang ketiganya lengkap. JSON hasil
kalkulator tetap menjadi artefak audit, bukan sumber data browser.

`shots.event_id`, quarter, dan waktu hanya diisi untuk status `unique` atau
`area_constrained`. Status `ambiguous` tetap dapat dipakai untuk shot chart,
tetapi tidak untuk analisis urutan waktu sampai kandidatnya diselesaikan.

PDF asli tetap berada di Documents. Teks mentah sebaiknya disimpan sebagai JSON
atau object storage, sedangkan Neon hanya menyimpan data terstruktur.
