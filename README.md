# Dasbor Sebaran Bantuan Pangan — Wilayah Perbatasan

Dasbor spasial realisasi penyaluran bantuan pangan (beras & minyak goreng) tingkat desa/kelurahan di kabupaten/kota wilayah perbatasan, dengan peta OpenStreetMap, analisis peringkat wilayah, dan unduhan data.

**Cakupan data:** 3.117 desa/kelurahan · 301 kecamatan · 74 kabupaten/kota · 18 provinsi
(sumber: berkas `untuk_Biro_PKH-bhn_FINAL.xlsx`)

## Isi berkas

```
index.html   # halaman dasbor (HTML + CSS), memuat seluruh data secara embed
app.js       # logika dasbor: filter, peta, grafik, tabel, unduh CSV
README.md    # berkas ini
```

Tidak ada proses build. Kedua berkas (`index.html` + `app.js`) cukup diletakkan bersebelahan di server statis mana pun.

## Cara deploy ke GitHub Pages

1. Buat repository baru di GitHub (bisa publik atau privat bila memakai GitHub Pro/Enterprise untuk Pages privat).
2. Unggah `index.html` dan `app.js` ke root repository (bisa lewat web UI "Add file → Upload files", atau via git):
   ```bash
   git init
   git add index.html app.js README.md
   git commit -m "Dasbor sebaran bantuan pangan perbatasan"
   git branch -M main
   git remote add origin https://github.com/<username>/<nama-repo>.git
   git push -u origin main
   ```
3. Di repository GitHub: **Settings → Pages** → pada **Build and deployment**, pilih Source: **Deploy from a branch**, Branch: **main**, folder **/(root)** → **Save**.
4. Tunggu 1–2 menit, dasbor akan tersedia di:
   `https://<username>.github.io/<nama-repo>/`

Tidak diperlukan server backend, database, maupun API key — seluruh data dan logika berjalan di sisi browser (client-side).

## Metodologi titik koordinat

Data sumber hanya berisi nama provinsi, kabupaten/kota, kecamatan, dan desa/kelurahan (tanpa koordinat). Titik koordinat pada peta diperoleh dengan mencocokkan nama wilayah tersebut secara otomatis terhadap basis data wilayah administrasi Indonesia (mengacu Permendagri No. 72 Tahun 2019, ~83 ribu entri desa/kelurahan se-Indonesia beserta koordinatnya).

Tingkat kecocokan:
- **95,7%** (2.982 desa) — cocok tepat pada nama desa/kelurahan.
- **3,2%** (99 desa) — nama desa tidak ditemukan; titik memakai estimasi pusat kecamatan (rata-rata koordinat desa-desa lain dalam kecamatan yang sama).
- **1,2%** (36 desa) — nama kecamatan juga tidak ditemukan; titik memakai estimasi pusat kabupaten/kota.

Tingkat kecocokan ini ditandai pada setiap titik (badge "Titik Desa" / "Estimasi Kec." / "Estimasi Kab.") di popup peta dan kolom "Sumber Titik" pada tabel data, agar transparan bagi pengguna.

## Sumber & atribusi

- Data realisasi penyaluran: berkas kerja Biro PKH, 2026.
- Basis koordinat wilayah administrasi: dataset terbuka *geografis* (lisensi MIT), disusun dari data Kemendagri, Kebijakan Satu Peta, dan OpenStreetMap.
- Peta dasar: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- Pustaka: [Leaflet](https://leafletjs.com/) + [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster), [Chart.js](https://www.chartjs.org/).

## Catatan

Seluruh data (3.117 baris) di-embed langsung di dalam `index.html` sehingga dasbor tetap berfungsi penuh meski dibuka secara lokal (`file://`) tanpa server maupun koneksi internet untuk datanya — hanya peta (ubin OpenStreetMap) dan pustaka JS/CSS dari CDN yang memerlukan koneksi internet.
