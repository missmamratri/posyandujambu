POSYANDU KELUARGA V2 — PETUNJUK PEMASANGAN

Isi paket:
- Code.gs: backend Google Apps Script dan pembuatan tab spreadsheet.
- Index.html: antarmuka aplikasi, input keluarga/anggota/pemeriksaan, cetak 58 mm.
- WHO_LMS_TEMPLATE.csv: format tabel LMS WHO yang harus diisi dari dataset resmi WHO.

PEMASANGAN
1. Buat Google Spreadsheet baru khusus Posyandu.
2. Buka Extensions > Apps Script.
3. Ganti isi Code.gs dengan file Code.gs dari paket.
4. Klik + > HTML, beri nama persis Index, lalu tempel isi Index.html.
5. Simpan, jalankan fungsi setupSheets_ sekali dari editor, dan berikan izin.
6. Deploy > New deployment > Web app.
7. Execute as: Me. Who has access: pilih sesuai kebijakan organisasi (hindari akses publik bila berisi NIK/data kesehatan).
8. Deploy, salin URL Web App. Buka URL tersebut di browser perangkat kader.

SHEET YANG DIBUAT OTOMATIS
Families, Members, Visits, WHO_LMS.

WHO Z-SCORE — PENTING
WHO_LMS harus diisi dengan data LMS resmi, bukan angka perkiraan. Header:
indicator, sex, x, L, M, S
Gunakan kode indikator WFA, HFA, WFH, BFA; sex M/F.
- WFA: x = umur dalam bulan; nilai pengukuran = BB kg.
- HFA: x = umur dalam bulan; nilai pengukuran = panjang/tinggi cm.
- WFH: x = panjang/tinggi cm; nilai pengukuran = BB kg.
- BFA: x = umur dalam bulan; nilai pengukuran = IMT kg/m2.
Gunakan tabel WHO Child Growth Standards 0–5 tahun untuk anak di bawah 5 tahun. Untuk usia 5–19 tahun gunakan WHO Growth Reference 2007 (perlu pengembangan tabel dan aturan klasifikasi tersendiri). Jangan mencampur dataset atau indikator.
Sumber dokumentasi resmi:
https://www.who.int/tools/child-growth-standards
https://www.who.int/tools/growth-reference-data-for-5to19-years

Catatan teknis:
- Implementasi ini menghitung z-score dari tabel LMS yang diimpor. Tanpa tabel LMS, aplikasi akan menampilkan bahwa WHO LMS belum tersedia; jangan gunakan hasil kosong sebagai status normal.
- Aplikasi menyimpan NIK dan data kesehatan. Batasi akses, gunakan akun Google organisasi, jangan aktifkan akses publik tanpa pertimbangan perlindungan data.
- Cetak 58 mm memakai dialog print browser. Pilih printer thermal yang sudah tersambung dan ukuran kertas 58 mm.
- Klasifikasi tensi anak tidak disimpulkan dari batas dewasa. Aplikasi memberi pesan bahwa perlu interpretasi sesuai usia/tinggi oleh tenaga kesehatan.
- Gula darah sewaktu/puasa adalah skrining, bukan diagnosis diabetes. Konfirmasi sesuai pedoman klinis.
- Rentang asam urat dapat berbeda antar laboratorium; sesuaikan rentang rujukan alat/lab setempat.
- Kolesterol total menggunakan batas dewasa umum sebagai penanda awal; nilai anak memerlukan interpretasi khusus.
