# Peta Aset Kantor 3D (Interactive 3D Office Asset Map)

Aplikasi pemetaan aset kantor 3D interaktif berbasis **Vite, React, TypeScript, Three.js, React Three Fiber, Drei, dan Zustand**. Dirancang standalone (tanpa backend eksternal) sehingga mudah di-zip dan langsung diimpor ke Lovable atau hosting statis.

## Fitur Utama
- **Multi-Ruangan 3D**:
  - Kelola banyak ruangan dalam satu aplikasi lewat pemilih ruangan di bar atas (**Tambah Ruangan**, edit nama/lantai/dimensi, hapus ruangan, dan pindah antar ruangan secara instan).
  - Pilihan template 3D per ruangan: **Ruang Kerja Utama** (sesuai foto ruangan), **Ruang Rapat**, **Ruangan Kosong (kustom ukuran X × Z)**, atau **Upload `.glb` khusus per ruangan** (plus dukungan otomatis `public/office.glb`).
- **Taruh & Putar Objek 3D per Aset**:
  - Setiap aset dapat dipasangi objek 3D bawaan (*Meja Kerja, Kursi, PC, Laptop, Printer, Lemari Arsip, Kulkas, Dispenser, AC*) atau upload file `.glb` custom lengkap dengan kontrol **Rotasi (`0°–355°`)** dan **Skala (`0.5x–2.0x`)**.
- **Upload & Sinkronisasi Excel / CSV Per Ruangan**:
  - Klik **Impor Excel / CSV** langsung di aplikasi untuk mengunggah file `.xlsx` / `.xls` / `.csv` per ruangan — pilih **Timpa ruangan terpilih saja**, **Gabungkan ke ruangan terpilih**, atau **Otomatis buat ruangan baru dari file Excel tersebut** tanpa mengganggu data ruangan lain.
  - Sinkronisasi CLI juga tersedia: letakkan spreadsheet di `data/inventory.xlsx` (atau `.csv`), lalu jalankan `npm run sync-inventory`.
- **Pin 3D Berwarna & Interaksi Dua Arah**:
  - Hijau = `Active` (Aktif), Kuning = `Maintenance` (Perawatan), Merah = `Broken` (Rusak).
  - Klik aset di sidebar kiri untuk memfokuskan kamera 3D secara halus & membuka kartu detail di kanan; klik pin di 3D untuk menyorot item di sidebar & membuka kartu detail.
- **Mode Tambah & Pindah Pin (Place Mode)**:
  - Aktifkan tombol **Tambah Pin** lalu klik lantai, meja, atau rak di ruangan 3D untuk menjatuhkan pin aset baru dengan koordinat `[x, y, z]` akurat. Semua perubahan tersimpan otomatis ke `localStorage`.
- **Backup & Ekspor**:
  - **JSON**: cadangan penuh seluruh ruangan + semua aset + koordinat & objek 3D (dapat dipulihkan utuh lewat tombol Impor).
  - **CSV**: ekspor inventaris ruangan aktif siap buka di Excel (`id,code,name,category,brand,serial,status,notes,x,y,z`).

## Menjalankan Proyek
```bash
npm install
npm run dev
```

## Build Produksi
```bash
npm run build
```
