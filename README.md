# Peta Aset Kantor 3D (Interactive 3D Office Asset Map)

Aplikasi pemetaan aset kantor 3D interaktif berbasis **Vite, React, TypeScript, Three.js, React Three Fiber, Drei, dan Zustand**. Dirancang standalone (tanpa backend eksternal) sehingga mudah di-zip dan langsung diimpor ke Lovable atau hosting statis.

## Fitur Utama
- **Ruangan Kantor 3D**:
  - Otomatis memuat model kustom dari `public/office.glb` jika tersedia.
  - Jika belum ada `office.glb`, otomatis menampilkan model ruangan kantor prosedural yang sesuai dengan tata letak foto ruang kerja (lemari sliding 3 pintu + rak tengah, kabinet gantung dinding utara, pulau meja tengah bersekat tinggi dengan printer bersama, deret meja jendela + AC split, area pantry kulkas & dispenser, serta rak kayu dinding).
- **Sinkronisasi Excel / CSV ke JSON**:
  - Letakkan spreadsheet Anda di `data/inventory.xlsx` (atau `.csv`), lalu jalankan:
    ```bash
    npm run sync-inventory
    ```
  - Script `scripts/import-inventory.mjs` memetakan kolom bahasa Indonesia maupun Inggris ke skema `src/data/assets.json`, menormalisasi kondisi ke `Active` / `Maintenance` / `Broken`, dan menata koordinat otomatis jika belum tersedia.
- **Pin 3D Berwarna & Interaksi Dua Arah**:
  - Hijau = `Active` (Aktif), Kuning = `Maintenance` (Perawatan), Merah = `Broken` (Rusak).
  - Klik aset di sidebar kiri untuk memfokuskan kamera 3D secara halus & membuka kartu detail di kanan; klik pin di 3D untuk menyorot item di sidebar & membuka kartu detail.
- **Mode Tambah & Pindah Pin (Place Mode)**:
  - Aktifkan tombol **Tambah Pin** lalu klik lantai, meja, atau rak di ruangan 3D untuk menjatuhkan pin aset baru dengan koordinat `[x, y, z]` akurat.
  - Edit, pindahkan titik 3D, atau hapus aset langsung dari panel detail kanan. Semua perubahan tersimpan otomatis ke `localStorage`.
- **Backup & Sinkronisasi**:
  - **Ekspor JSON** (cadangan penuh beserta koordinat 3D).
  - **Ekspor CSV** (`id,code,name,category,brand,serial,status,notes,x,y,z`).
  - **Impor JSON / CSV / Excel (.xlsx)** dengan dialog pratinjau & konfirmasi sebelum menimpa data saat ini.

## Menjalankan Proyek
```bash
npm install
npm run dev
```

## Build Produksi
```bash
npm run build
```
