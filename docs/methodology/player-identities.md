# Identitas Pemain Kanonis

> Status: **Aktif** | Ditinjau: **10 Agustus 2026**

## Tujuan

Laporan PDF dapat memakai variasi nama untuk pemain yang sama. Data mentah
tetap disimpan apa adanya agar sumber dapat diaudit, tetapi semua tampilan dan
agregasi memakai satu identitas kanonis. Aturan ini berlaku untuk importer,
Neon, dashboard, BPM, dan RAPM.

## Sumber aturan

`reference/player-identities.json` adalah satu-satunya sumber konfigurasi.
Isinya terdiri dari:

- `aliases`: nama ternormalisasi dari laporan ke nama ternormalisasi kanonis.
- `display_names`: nama tampilan resmi untuk identitas tertentu.
- `foreign_player_names`: nama kanonis yang dikategorikan sebagai pemain
  import.
- `version`: versi konfigurasi yang disimpan bersama hasil sinkronisasi Neon.

Nama dinormalisasi dengan aturan extractor: huruf kecil, aksen dan tanda baca
dihilangkan, serta spasi dirapikan. Jangan menambahkan ID database ke file
konfigurasi karena ID dapat berbeda antar database.

## Sinkronisasi ke Neon

`extractor/import_neon.py` membaca konfigurasi setiap import dan mengisi:

- `player_identities`: satu baris untuk setiap identitas kanonis.
- `player_identity_members`: seluruh player ID mentah menuju identitasnya.
- `player_identity_aliases`: alias eksplisit dari konfigurasi.

Apabila nama kanonis belum ada di data mentah, importer membuat record
`players` minimal agar ID kanonis tetap stabil. Statistik, shot, roster, dan
lineup tidak dipindahkan atau ditimpa; foreign key sumbernya tetap dipertahankan.

Terapkan `schema.sql` atau migrasi dashboard sebelum import pertama setelah
fitur ini ditambahkan. Import berikutnya bersifat idempotent.

## Menambah atau memperbaiki aturan

1. Tambahkan alias atau nama tampilan di `reference/player-identities.json`.
2. Naikkan `version` apabila makna aturan berubah.
3. Jalankan tes konfigurasi dan importer dengan `--dry-run`.
4. Jalankan import normal untuk menyinkronkan Neon.
5. Verifikasi daftar pemain, detail pemain, shot chart, lineup, dan keluaran
   BPM untuk pemain tersebut.

Jangan memperbaiki variasi nama hanya di frontend atau hanya di skrip BPM,
karena keduanya akan membuat hasil dashboard tidak konsisten.
