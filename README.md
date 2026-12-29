# Peta Aset Kantor 3D (Interactive 3D Office Asset Map)

Aplikasi pemetaan aset kantor 3D interaktif berbasis **Vite, React, TypeScript, Three.js, React Three Fiber, Drei, Zustand, dan SheetJS**. Dirancang standalone (tanpa backend eksternal) sehingga mudah di-deploy ke Vercel, Netlify, atau diimpor ke Lovable.

## Fitur Utama
- **Landing Page (`Beranda`) Interaktif**:
  - Menampilkan pratinjau 3D turntable interaktif langsung di hero untuk memutar 9 model aset `.glb`, ringkasan metrik ruang kerja real-time, katalog model `.glb`, serta navigasi cepat ke **Peta 3D** dan **Master Data**.
- **9 Model Aset 3D `.glb` Siap Pakai (`public/models/*.glb`)**:
  - Tersedia file glTF 2.0 biner ringan yang siap dipasang di peta 3D maupun diunduh langsung:
    - `printer.glb`, `meja.glb`, `kursi.glb`, `mesin-ketik.glb`, `hardisk-eksternal.glb`, `kamera.glb`, `ups.glb`, `cpu.glb`, `monitor.glb`.
  - Dilengkapi generator ulang lewat `npm run generate-glbs`, plus dukungan upload `.glb` custom dengan pengaturan **Rotasi (`0°–355°`)** dan **Skala (`0.5x–2.0x`)**.
- **Menu Master Data Terpadu (`Master Data`)**:
  - **Master Aset**: tabel inventaris lintas ruangan dengan pencarian, filter ruangan/kategori/status, tambah/edit/hapus aset, upload Excel/CSV, ekspor CSV, serta tombol lompat langsung ke posisi 3D.
  - **Master Kategori**: tambah, ubah (otomatis memperbarui seluruh aset terkait), dan hapus kategori inventaris lengkap dengan prefix kode, model 3D `.glb` default, serta **Upload Excel/CSV** & **Ekspor CSV** kategori.
  - **Katalog `.glb`**: pratinjau 360° untuk setiap model `.glb`, tombol unduh file `.glb`, dan tombol **Pasang di Peta 3D** langsung masuk Place Mode.
- **Multi-Ruangan 3D & Mode X-Ray (Aset Dalam Laci / Bawah Meja / Lemari)**:
  - Kelola banyak ruangan (**Ruang Kerja Utama**, **Ruang Rapat**, **Ruangan Kosong**, atau **Upload `.glb` ruangan**).
  - Catat aset yang tersimpan di **Dalam Laci**, **Bawah Meja**, atau **Dalam Lemari**, dikelompokkan otomatis dengan **Cluster Pin bernomor** dan dapat ditinjau tembus pandang menggunakan **Mode X-Ray**.
- **Sinkronisasi Excel, CSV & Cadangan JSON**:
  - Impor file `.xlsx` / `.xls` / `.csv` per ruangan atau untuk Master Kategori.
  - Ekspor **CSV** siap Excel dan cadangan penuh **JSON** (mencakup semua ruangan, master kategori, aset, posisi 3D, serta konfigurasi model).
  - Sinkronisasi CLI juga tersedia: letakkan spreadsheet di `data/inventory.xlsx` (atau `.csv`), lalu jalankan `npm run sync-inventory`.

## Menjalankan Proyek
```bash
npm install
npm run dev
```

## Regenerasi 9 Model `.glb`
```bash
npm run generate-glbs
```

## Build & Lint Produksi
```bash
npm run build
npm run lint
```
