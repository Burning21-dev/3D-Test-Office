# Peta Aset Kantor 3D (Interactive 3D Office Asset Map)

Aplikasi pemetaan aset kantor 3D interaktif berbasis **Vite, React, TypeScript, Three.js, React Three Fiber, Drei, Zustand, dan SheetJS** dengan dukungan penuh format **KIR (Kartu Inventaris Ruangan)** Excel. Dirancang standalone (tanpa backend eksternal) sehingga siap di-deploy ke Vercel, Netlify, atau Lovable.

## Fitur Utama
- **Data Nyata 79 Aset KIR (`Ruang Subag Keuangan — Lt. 1 Sayap Barat`) & Parser Excel KIR Otomatis**:
  - Mendukung unggah langsung file Excel **Kartu Inventaris Ruangan (KIR)** pemerintahan (otomatis mendeteksi metadata `Nama Ruangan`, header 2 baris `Merk / Type` + `Tahun Perolehan`, `ID KIB`, `Kode Barang`, `Nomor Register`, `Kondisi`, kategori, dan model `.glb`).
  - Seluruh 79 aset KIR ruangan utama sudah dipetakan ke zona nyata sesuai foto ruangan, lengkap dengan pengelompokan **Cluster Pin** untuk workstation, UPS di bawah meja, hardisk di dalam laci, serta mesin ketik di dalam lemari selatan.
- **23 Model Aset 3D `.glb` (`public/models/*.glb`) + Ruang 3D (`public/office.glb`)**:
  - Mencakup seluruh jenis aset KIR: `printer.glb`, `scanner.glb`, `pc-aio.glb`, `laptop.glb`, `monitor.glb`, `cpu.glb`, `meja.glb`, `meja-telepon.glb`, `kursi.glb`, `kursi-besi.glb`, `partisi.glb`, `lemari-kayu.glb`, `lemari-atas.glb`, `rak-arsip.glb`, `filing-cabinet.glb`, `ozonizer.glb`, `ups.glb`, `ac-split.glb`, `dispenser.glb`, `roller-blind.glb`, `hardisk-eksternal.glb`, `mesin-ketik.glb`, dan `kamera.glb`.
  - Termasuk model ruang utuh `public/office.glb` (mendukung *smart cutaway walls* dan **Mode X-Ray** tembus pandang).
  - Generator ulang tersedia lewat `npm run generate-glbs`.
- **Menu Master Data Terpadu (`Master Data`)**:
  - **Master Aset**: kelola seluruh inventaris lintas ruangan, pencarian ID KIB/nama/laci/lemari, upload Excel KIR / CSV, ekspor CSV, dan lompat langsung ke posisi 3D.
  - **Master Kategori**: tambah, edit (otomatis memperbarui aset terkait), dan hapus kategori inventaris lengkap dengan *prefix kode*, model `.glb` default, serta upload/ekspor Excel/CSV.
  - **Katalog `.glb`**: pratinjau turntable 360° untuk seluruh 23 model `.glb`, tombol unduh file `.glb`, dan tombol **Pasang di Peta 3D**.
- **Hero Page (`Beranda`) Standalone & Menu Pengaturan Terpisah (`Pengaturan`)**:
  - **Beranda (`#/`)**: tampilan *full-viewport hero* yang bersih dengan pratinjau turntable 3D interaktif, metrik ruang kerja real-time, serta navigasi cepat ke **Peta 3D**, **Master Data**, dan **Pengaturan** dengan transisi halus.
  - **Pengaturan (`#/pengaturan`)**: seluruh pengaturan ruangan 3D (tambah/edit/hapus ruangan & unduh `office.glb`), preferensi tampilan 3D (sumber `office.glb` vs prosedural, Mode X-Ray, Label Pin, Reset Kamera), Impor Excel KIR / Ekspor CSV & Cadangan JSON, serta ringkasan penyimpanan lokal & Reset Data Awal.

## Menjalankan Proyek
```bash
npm install
npm run dev
```

## Sinkronisasi KIR Excel & Regenerasi `.glb`
```bash
npm run sync-inventory   # Konversi data/inventory.xlsx (KIR / CSV) -> src/data/assets.json
npm run generate-glbs    # Regenerasi 23 public/models/*.glb + public/office.glb
```

## Build & Lint Produksi
```bash
npm run build
npm run lint
```

## Menghubungkan Backend Supabase (PostgreSQL)
1. Buat project gratis di [supabase.com](https://supabase.com), buka **SQL Editor**, lalu jalankan isi file `supabase/schema.sql`.
2. Salin `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (lihat `.env.example`) ke **Vercel → Settings → Environment Variables** atau `.env.local`.
3. Buka menu **Pengaturan → Supabase Cloud** di aplikasi untuk cek koneksi, kirim/seed data awal (79 aset KIR), atau tarik data terbaru dari cloud.

