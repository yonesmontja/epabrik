# MARTEN — Sistem Manajemen Pabrik Pakan
## PT Kampung Papua Global (KPG) · Wonorejo, Nabire, Papua Tengah

Aplikasi **Web** dan **Android** terpadu untuk pengelolaan operasional Pabrik Pakan **MARTEN** milik **PT Kampung Papua Global (KPG)**. Seluruh kalkulasi nutrisi, komposisi bahan, kontrol kualitas kadar air, manajemen stok, pembukuan penjualan, jadwal listrik PLN, prosedur K3, serta papan tugas serah terima 4W1H disusun selaras dengan dokumen operasional KPG (`Kalkulator_Bahan_Pakan_KPG_v3`, `Worksheet_Formulasi_Marten_v9_1`, `Panduan Prosedur Pengadukan Basah & Penggunaan Lignobond`, `Laporan Penjualan Pakan`, dan `4W1H_Serah_Terima_Theo_Pabrik_Marten`).

---

## Arsitektur Sistem

```
marten-kpg/
├── backend/    # Node.js 22 + Express + SQLite (node:sqlite) REST API & Engine Formulasi ME
├── web/        # React 18 + Vite + Vanilla CSS (Desain Papua Agri-Industrial)
└── android/    # Flutter 3.50 (Material 3) Aplikasi Android Native Offline-First + Sync API
```

### Fitur Utama (Web & Android)
1. **Dashboard Eksekutif & KPI Produksi**
   - Total batch, output (sak 25 kg & 50 kg, kg efektif), Yield Valid (alarm < 98%), stok pakan jadi, pemakaian inhouse (babi KPG), penjualan, dan saldo kas.
   - Pelacakan Target Serah Terima (Minimum 170 sak / Stretch 400 sak @50 kg) dan Target Bulanan (600 sak @25 kg) beserta perbandingan Skenario Model Tambal Sulam v4.
   - **Generator Laporan Sore WhatsApp 17:00 WIT** otomatis (1-klik salin atau buka WhatsApp).

2. **Formulasi Pakan ME Solver & Kalkulator Mixing**
   - **Solver ME 2-Persamaan Skenario B (Tanpa Minyak)** & Skenario A (Minyak 2,6%), Preset Tepung Ikan `Formula Baru v3` (33/27/21%) & `Worksheet v9.1` (35/27/18%), serta rasio **Dedak Custom 92% Bekatul : 8% Sekam**.
   - Validasi otomatis CP minimum, ME 3.100 kkal/kg, Lys SID estimasi (×0,85), Serat Kasar ≤ 8%, HPP bahan baku, HPP efektif (÷ yield), dan Gross Profit Margin (GPM).
   - **Kalkulator Mixing Terbalik** (berdasarkan 1 bahan acuan atau total berat adukan) lengkap dengan pengecekan kapasitas mixer `AGR-MVT100` (100 kg/batch) dan **Takaran Air Panas 85–95°C (15–18%) + Lignobond Kering (0,20%)**.

3. **Log Produksi Harian & QC Kadar Air**
   - Pencatatan batch per sesi (Pagi/Siang/Malam), kode batch & tanggal kadaluarsa otomatis (+90 hari).
   - Evaluasi otomatis Yield, Kepatuhan Formula (toleransi ±1,5 poin), dan QC Kadar Air (Target adonan 26–30%, Kering 10–11%, tolak otomatis jika > 14%).
   - Ekspor CSV langsung dari Web.

4. **Gudang Bahan Baku, Cakupan Hari & Simulasi Pengadaan**
   - Kartu stok real-time (Stok Awal + Penerimaan − Pemakaian Log Produksi) dalam kg & sak 50 kg.
   - Perhitungan **Hari Cakupan**, **Titik Pesan Ulang** (Lead time kapal Surabaya–Nabire 25 hari + Safety Stock 7 hari = 32 hari), **Kapasitas Produksi Maksimal**, **Bahan Pembatas**, serta **Simulasi Pengadaan untuk Target N Sak**.

5. **Penjualan, Pelanggan (CRM), Buku Kas & FORM_PR**
   - Buku kas Debit / Kredit / Saldo (sinkron UM Closingan), daftar pelanggan P1/P2/Distributor/Agen Konsinyasi, sampel marketing 25 kg, dan ongkir/operasional.
   - Pengajuan **Purchase Request (FORM_PR)** ke Shanti dengan routing otomatis batas wewenang (≤ Rp 2,5 juta: Theo; > Rp 2,5 juta: Eskalasi Pak Eng Go).

6. **Mesin, Listrik PLN 7.7/23 kVA, K3 & SOP Interaktif**
   - Daftar mesin (`LET180B`, `LET160B #1/#2`, `AGR-MVT100`, `HAMMER-01`, `DRYER-01`, `CONV-FLEX`, `KATROL-01`), jadwal giliran daya 7.700 VA → 23 kVA 3-fasa R/S/T, dan data arus clamp meter.
   - Log pemadaman PLN & analisis otomatis titik impas Genset 11 kVA (9–12 jam padam/bulan).
   - Tombol darurat **STOP PRODUKSI K3** (mengunci input produksi hingga dicabut), pelaporan insiden K3, serta **Checklist 6 Tahap Pengadukan Basah & Timer Pemeraman 15–20 Menit**.

7. **Serah Terima 4W1H, Wewenang & Kontak Darurat**
   - Papan 33 tugas 4W1H (Fase A–F), Peta Batas Wewenang (Theo / Dion / Pak Eng Go), Ritme Komunikasi (07:30, 17:00, Jumat 15:00), dan direktori kontak pemasok & PLN Nabire.

8. **Konektor Google Drive, Sync Google Sheets & Katalog 21 Mesin Pakan**
   - Terhubung langsung ke folder Google Drive `03_Pabrik_Pakan` (107 file terindeks) dan spreadsheet `Kalkulator_Bahan_Pakan_KPG_v3` (133 log produksi eksak s.d. 30 Nov 2026 & stok terkini) melalui 4 jalur adaptif (Apps Script Bridge, Drive API v3, Plugin CLI, & impor CSV).
   - Katalog lengkap 21 model mesin Agrowindo/Maksindo (Hammer Mill, Mixer Vertikal/Horizontal, Pelet Listrik 1-Fasa/3-Fasa & Diesel) lengkap dengan foto dan spesifikasi dari `mesin_pakan.zip`.

9. **Menu Khusus Dokumen STES (*Living Document* untuk Riset & Publikasi Ilmiah)**
   - **Dokumen 1 — Blueprint Arsitektur & Rekayasa Perangkat Lunak (Setingkat Disertasi)**: Metodologi *Design Science Research* (Hevner et al., 2004), diagram vektor SVG (C4 Architecture, ERD 16 tabel, Pipeline Matematis Solver ME, Sequence Sync Offline-First & K3 HTTP 423 State Machine), serta matriks kualitas ISO/IEC 25010.
   - **Dokumen 2 — Monograf STES & *Useful Knowledge* (Joel Mokyr — Nobel Ekonomi 2025)**: Konsep Sains ($\Omega$-knowledge), Teknologi ($\lambda$-knowledge: mesin pelet, kelistrikan 7,7→23 kVA, sistem bahan baku), Entrepreneurship (HPP/GPM, kas, PR), dan Sosial (pemberdayaan SDM Papua & K3) yang menjadi tulang punggung unit usaha Pabrik Pakan MARTEN PT KPG.
   - **Auto-Update & Ekspor Akademik**: Seluruh metrik tabel diperbarui otomatis dari database pabrik, mendukung log revisi versi (*living changelog*), cetak PDF akademik, dan ekspor 1-klik ke `.md` (`GET /api/stes/export.md`).

---

## Cara Menjalankan

### Opsi 1: Dengan Docker (Lokal — `http://localhost:4000`)
```bash
git clone https://github.com/yonesmontja/epabrik.git
cd epabrik
docker compose up -d --build
```
Server terpadu (Web + REST API + database SQLite persisten) langsung berjalan di `http://localhost:4000` (PIN bawaan akun tim KPG: `1234`).

### Opsi 1B: Akses Internet via Cloudflare Tunnel (`https://kpg.saprapor.com/`)
1. Buka **Cloudflare Zero Trust Dashboard** → **Networks** → **Tunnels** → **Create a tunnel** (`Cloudflared`), beri nama `epabrik-kpg`, lalu salin **Tunnel Token** (string panjang setelah `--token`).
2. Di tab **Public Hostname** tunnel tersebut, tambahkan rute:
   - **Subdomain**: `kpg` · **Domain**: `saprapor.com`
   - **Service Type**: `HTTP` · **URL**: `marten-kpg:4000`
3. Di folder `epabrik` pada laptop/server Anda, salin `.env.example` menjadi `.env`, isi `CLOUDFLARE_TUNNEL_TOKEN=...` dan ganti `MARTEN_JWT_SECRET`, lalu jalankan:
```bash
docker compose --profile tunnel up -d --build
```
Aplikasi langsung aktif di `https://kpg.saprapor.com/` (Web + Android bisa diarahkan ke `https://kpg.saprapor.com`). **Penting:** segera ganti PIN bawaan `1234` lewat tombol **Ganti PIN** di sidebar sebelum dipakai publik!


### Opsi 2: Manual dengan Node.js 22 (Tanpa Docker)
```bash
# Install & jalankan pengujian backend
cd backend
npm install
npm test

# Build aplikasi Web produksi
cd ../web
npm install
npm run build

# Jalankan server terpadu (REST API + Web SPA di port 4000)
cd ../backend
npm start
```
Buka browser ke `http://localhost:4000` (PIN bawaan akun tim KPG: `1234`).

### 2. Aplikasi Android (Flutter)
```bash
cd android
flutter pub get
flutter test
flutter build apk --release
```
File APK hasil kompilasi tersedia di:
`android/build/app/outputs/flutter-apk/app-release.apk`

Di dalam aplikasi Android, buka tab **Operasi → Pengaturan Server** untuk menghubungkan HP Android ke alamat IP server pabrik (misalnya `http://192.168.1.10:4000`), atau gunakan langsung dalam **Mode Offline Lapangan** (tersimpan lokal otomatis di perangkat).
