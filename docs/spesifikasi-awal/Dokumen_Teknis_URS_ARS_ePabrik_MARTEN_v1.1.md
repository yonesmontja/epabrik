# DOKUMEN TEKNIS KONSEP AWAL APLIKASI (URS & ARS)
## ePabrik MARTEN (Sistem Informasi Manufaktur, Formulasi, QC & Tata Kelola Pabrik Pakan)

> **Perpektif Dokumen:** Disusun sebagai **Permintaan Resmi Pengguna / Pemilik Produk (User Requirements & Technical Work-Order)** untuk diserahkan kepada **Dimi (Tim Software Engineering)** pada tahap awal perancangan & penyelarasan sistem, hasil *reverse engineering* aplikasi `ePabrik` yang telah berjalan, dikalibrasi penuh terhadap **Checklist Manufaktur Pakan MARTEN v4 (190 item)** dan **Functional Block Diagram Alur Proses Pabrik Pakan MARTEN Wanggar v1 (14 langkah + 2 gerbang mutu + 7 fungsi pendukung)**.

| Atribut Dokumen | Keterangan |
| :--- | :--- |
| **Kode Dokumen** | `KPG-MRT-TECH-URS-ARS-001` |
| **Versi & Status** | 1.1 (URS/ARS + Formula Ilmiah Dashboard + Ekspor Kartu & Grafik Kustom) |
| **Tanggal** | 10 Desember 2026 |
| **Perusahaan / Lokasi** | PT Kampung Papua Global (KPG) — Unit Pabrik Pakan MARTEN, Wonorejo (rencana relokasi Wanggar), Nabire, Papua Tengah |
| **Pemohon (User / PO)** | Dion, KPG Nabire (User / Manajer Proyek) |
| **Penerima (Pelaksana)** | Dimi, Tim Software Engineering (Backend, Frontend, Mobile Android, QA & DevOps) |
| **Domain Produksi** | https://kpg.saprapor.com |
| **Target Skala Awal (W1)** | 500 sak @50 kg/bulan (25 ton/bulan) — Target Awal Wanggar (Jan 2027) |
| **Ambang Ekspansi (W3)** | > 100 ton/bulan — Ambang pemicu fitur Tunda (Silo curah, Forklift, OEE otomatis, Dust collector) |

## 1. Pendahuluan & Konteks Bisnis (Surat Pengantar User ke Tim Software Engineering)

Sebagai pengelola operasional **Pabrik Pakan Ternak MARTEN (PT Kampung Papua Global)** di Wonorejo saat ini (dan direncanakan akan ke Wanggar), Nabire, Papua Tengah, kami membutuhkan sistem informasi manufaktur terpadu (**ePabrik MARTEN**) yang mampu menjembatani standar pabrik pakan profesional (CPPB Kementan, SNI, FSMA CGMP, K-State QA) dengan realitas operasional lapangan di Papua Tengah:

1. **Kapasitas & Target Bertahap:** Mulai dari target awal **500 sak @50 kg/bulan (25 ton/bulan)** pada awal 2027 hingga kesiapan skala ekspansi **>100 ton/bulan**.
2. **Kendala Nyata Lapangan:** Daya listrik PLN awal **7,7 kVA** (hanya 1 mesin pelet per shift, transisi menuju 23 kVA 3-fasa dan > 23 kVA 3-fasa), *lead time* pengadaan bahan baku kapal Surabaya–Nabire **25 hari** (+ 7 hari *safety stock*), pengeringan jagung lokal (target kadar air ≤14%), dan SOP Air Panas (85–95°C) + Lignobond.
3. **Pemberdayaan SDM Lokal (OAP):** Sistem harus mudah dipakai oleh operator lapangan melalui HP Android maupun laptop, dengan kendali peran ketat (misalnya staf masa uji coba tidak diizinkan mengoperasikan mesin utama sendirian) serta jalur pembinaan kompetensi terukur (**Test & Ukur / TDU**).
4. **Kesiapan Go-Live Data Riil:** Proof of Concept (PoC), termasuk seluruh data uji coba *Log Produksi & QC* telah dibersihkan (0 baris awal) sehingga mulai saat ini sistem beroperasi penuh menggunakan data produksi riil yang diturunkan dari **Kalkulator Formulasi & Mixing**.

## 2. Ruang Lingkup Sistem Berbasis Checklist Manufaktur MARTEN v4 (190 Item)

Ruang lingkup (*scope*) aplikasi dikunci pada **190 item** dari dokumen induk `Checklist_Manufaktur_Pakan_MARTEN_v4_Master_KPG.xlsx` yang terdistribusi pada **7 Node Interaksi Inti × 4 Dimensi Teknologi (H/P/E/I)** dan **14 Layer (A–N)**:

| Kategori Keputusan KPG (`Adopsi KPG`) | Jumlah Item | Persentase | Makna bagi Tim Software Engineering |
| :--- | :---: | :---: | :--- |
| **Wajib** | 90 | 47.4% | Wajib aktif & divalidasi sistem sebelum pabrik beroperasi penuh (tanpa ini pabrik tidak boleh jalan). |
| **Adopsi** | 78 | 41.1% | Dipakai penuh untuk operasional profesional Wanggar (W0–W2). |
| **Adaptasi** | 9 | 4.7% | Disesuaikan dengan skala 25 ton/bulan (mis. lantai jemur beratap sebelum dryer industri). |
| **Tunda (Roadmap W3)** | 13 | 6.8% | Ditunda hingga volume >100 ton/bulan (silo curah, forklift, PLC/OEE otomatis, dust collector). |
| **TOTAL SCOPE** | **190** | **100,0%** | **177 item cakupan aktif Wanggar (W0: 31, W1: 89, W2: 54, W3: 16)** |

### Ringkasan 14 Layer Manufaktur (A–N) & Cakupan Digital Saat Ini

| Kode | Layer Manufaktur | Kelompok | Jumlah Item | Prioritas P0 | Prioritas P1 | Modul ePabrik Utama |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **A** | Legalitas, Regulasi & Sertifikasi | Kelompok 1 - Fungsi & Kepatuhan | 13 | 5 | 4 | Kerangka Bisnis & QMS (Tracker Regulasi) |
| **B** | Produk & Formulasi | Kelompok 1 - Fungsi & Kepatuhan | 13 | 2 | 7 | Formulasi & Mixing; Farm PoC |
| **C** | Bahan Baku & Pengadaan | Kelompok 2 - Input | 12 | 2 | 6 | Gudang & Bahan Baku; PR; Vendor |
| **D** | Gudang & Material Handling | Kelompok 2 - Input | 11 | 0 | 7 | Gudang & Bahan Baku; Log Produksi |
| **E** | Proses Produksi | Kelompok 3 - Proses Inti | 18 | 4 | 9 | Log Produksi & QC; Formulasi |
| **F** | Mesin, Utilitas & Maintenance | Kelompok 3 - Proses Inti | 22 | 2 | 14 | Mesin, Katalog & K3 (PM & PLN) |
| **G** | Kontrol Mutu & Laboratorium | Kelompok 3 - Proses Inti | 13 | 2 | 8 | Log Produksi & QC; QMS (Lab & NCR) |
| **H** | Keamanan Pakan, Sanitasi & Biosecurity | Kelompok 3 - Proses Inti | 12 | 1 | 9 | Mesin & K3 (Sanitasi & Biosecurity) |
| **I** | Fasilitas & Tata Letak | Kelompok 4 - Pendukung (Enablers) | 12 | 0 | 6 | Mesin & K3; Galeri Media / GDrive |
| **J** | SDM, K3 & Budaya Mutu | Kelompok 4 - Pendukung (Enablers) | 20 | 0 | 11 | Pemberdayaan SDM & TDU; K3 |
| **K** | Dokumen, Traceability & Data | Kelompok 4 - Pendukung (Enablers) | 12 | 0 | 4 | Konektor GDrive; 4W1H; Audit Trail |
| **L** | Kemasan, Label & Distribusi | Kelompok 5 - Output & Bisnis | 10 | 0 | 5 | Log Produksi (Label); Penjualan & CRM |
| **M** | Kinerja Operasi & Keuangan | Kelompok 5 - Output & Bisnis | 10 | 1 | 4 | Dashboard Eksekutif; Penjualan & Kas |
| **N** | R&D, Perbaikan Berkelanjutan & Keberlanjutan | Kelompok 6 - Evolusi | 12 | 0 | 4 | Kerangka Bisnis; SDM TDU; Dokumen STES |

### Hasil Audit Cakupan Digital Reverse-Engineering (190 Item)

- **Tersedia:** 86 item (45.3%)
- **Parsial:** 56 item (29.5%)
- **Gap W1:** 25 item (13.2%)
- **Ditunda ke W3:** 13 item (6.8%)
- **Fisik/SOP:** 10 item (5.3%)

## 3. Panduan Alur Proses Produksi (Functional Block Diagram — 14 Langkah & 7 Fungsi Pendukung)

Seluruh alur perangkat lunak wajib mengikuti urutan alur fisik dan titik kendali mutu pada **`FBD_Alur_Proses_Pabrik_Pakan_MARTEN_Wanggar_v1.png`**, yang terdiri dari **3 Zona Rantai Nilai**, **14 Blok Proses**, **2 Gerbang Keputusan Mutu (D1 & D2)**, **1 Siklus Umpan Balik TDU (Blok 14 → Blok 1)**, dan **7 Fungsi Pendukung (Q, M, K, D, O, U, R)**.

```mermaid
flowchart LR
  B1["1. Rencana & Pengadaan"] --> B2["2. Terima & Inspeksi"]
  B2 --> D1{"D1: Lulus Spek?"}
  D1 -- Tidak --> T1["Karantina / Tolak / Retur"]
  D1 -- Ya --> B3["3. Simpan Bahan Baku"] --> B4["4. Pra-olah Bahan"] --> B5["5. Timbang & Batching"]
  B5 --> B6["6. Giling"] --> B7["7. Campur"] --> B8["8. Pelet"] --> B9["9. Dingin & Ayak"] --> D2{"D2: QC Lulus?"}
  D2 -- Tidak --> T2["Hold: Rework / Buang"] -. Re-pelet .-> B8
  D2 -- Ya --> B10["10. Kemas & Label"] --> B11["11. Gudang Barang Jadi"] --> B12["12. Distribusi"] --> B13["13. Kandang / Peternak"] --> B14["14. Umpan Balik & TDU"]
  B14 -. "Siklus TDU (FCR/ADG, Keluhan, Harga)" .-> B1
```

### Pemetaan Detail 14 Blok FBD + 2 Gerbang Mutu ke Sistem ePabrik

| Blok | Zona | Nama Proses | Mesin & Operator | Titik Kontrol Kritis | Pendukung | Modul ePabrik & Status |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| **1** | Bahan Baku (Raw Materials) | **Rencana & Pengadaan** | Kalkulator formula, worksheet NRC 2012 / _Formulator + PIC Pengadaan (Dion, Shanti)_ | Formula tersertujui (change control), kebutuhan 500 sak/bulan; pemasok & kontrak terdaftar | `D, R` | Formulasi & Mixing; Penjualan, Kas & PR; Kerangka Bisnis & QMS — **Tersedia (Baseline v1.3) — Perlu Change-Control Formal Formula** |
| **2** | Bahan Baku (Raw Materials) | **Terima & Inspeksi** | Timbangan truk/platform, moisture meter / _Operator Gudang + QC (Gabriel, Pit)_ | Cek visual, bau, kadar air; ambil sampel; COA atau uji cepat aflatoksin | `Q, K, D` | Gudang & Bahan Baku; Kerangka Bisnis & QMS — **Parsial — Perlu Form Checklist Inspeksi Terima, Kadar Air, & COA Bahan Baku** |
| **D1** | Bahan Baku (Raw Materials) | **Lulus Spesifikasi? → Karantina / Tolak / Retur** | Area Karantina Fisik & Status Hold di Aplikasi / _QC + PJ Pabrik (Theo)_ | Jika TIDAK lulus → Karantina / tolak / retur pemasok & catat NCR pemasok | `Q, D` | Gudang & Bahan Baku; Kerangka Bisnis & QMS (NCR/CAPA) — **Gap W1 — Perlu Status Lot (KARANTINA/RELEASE/RETUR) pada Penerimaan Bahan** |
| **3** | Bahan Baku (Raw Materials) | **Simpan Bahan Baku** | Gudang berpalet, ventilasi, umpan tikus / _Operator Gudang_ | FIFO/FEFO, label status, suhu & RH, stok minimum (antisipasi musim ikan/kapal SBY-Nabire 25 hari) | `K, D, U` | Gudang & Bahan Baku; Otomasi Belakang Layar (Smart Reorder Guard) — **Tersedia — Perlu Pencatatan Suhu/RH Harian & Lot FIFO/FEFO** |
| **4** | Bahan Baku (Raw Materials) | **Pra-olah Bahan** | Jemur/pengering jagung (5 kW / lantai jemur beratap), tangki fermentasi EM4 / _Operator Pra-olah_ | Jagung kadar air <= 14%; fermentasi: pH, suhu, waktu dicatat | `Q, K, D` | Log Produksi & QC; AI Hub (Database Dinamis Schema-Evolving) — **Parsial — Perlu Sub-Form Khusus Log Pengeringan Jagung & Fermentasi EM4** |
| **5** | Interaksi Bahan – Mesin – Operator | **Timbang & Batching** | Timbangan terkalibrasi, area staging / _Operator Batching (Gabriel, Pit)_ | Urutan mayor-minor-mikro; toleransi timbang (±1,5 poin); lot premix tercatat | `Q, D, M` | Formulasi & Mixing (Kalkulator Reverse-Mix); Log Produksi & QC — **Tersedia — Perlu Field Nomor Lot Premix & Log Kalibrasi Timbangan** |
| **6** | Interaksi Bahan – Mesin – Operator | **Giling (Hammer Mill)** | Hammer mill + saringan, magnet / _Operator Giling_ | Ukuran partikel sesuai spek; ampere & jam pakai dicatat; magnet bersih | `M, K` | Mesin, Katalog & K3 (Maintenance & Ampere Meter) — **Tersedia — Perlu Checklist Inspeksi Saringan & Magnet Per Shift** |
| **7** | Interaksi Bahan – Mesin – Operator | **Campur (Mixer Batch)** | Mixer batch (AGR-MVT100 kap. 100 kg) / _Operator Mixer_ | Waktu campur tertulis; SOP Air Panas 85-95°C + Lignobond kering; uji CV mixer <10%; LOTO sebelum dibersihkan | `Q, K, M` | Formulasi & Mixing; Mesin, Katalog & K3 (SOP Interaktif & Timer Conditioning) — **Tersedia — Perlu Form Uji CV Mixer (<10%) Berkala & Checklist LOTO** |
| **8** | Interaksi Bahan – Mesin – Operator | **Pelet (Pelleting)** | Mesin pelet LET180B / LET160B (1 mesin per shift sesuai batas daya PLN 7,7 kVA) / _Operator Pelet_ | Moisture adonan 26-30%, suhu, jarak die-roller; catat kapasitas riil kg/jam & jam mesin | `M, K, U` | Log Produksi & QC; Mesin, Katalog & K3 (PLN & Jadwal Slot Daya) — **Tersedia — Perlu Field Kapasitas Riil (kg/jam) & Jarak Die-Roller di Batch Form** |
| **9** | Interaksi Bahan – Mesin – Operator | **Dingin & Ayak** | Pendingin / lantai jemur Green House, ayakan, magnet / _Operator Pelet_ | Suhu mendekati ambien; kadar air kering 10-11% (maks 14%); fines dipisah; logam tertangkap magnet | `Q, M` | Log Produksi & QC — **Tersedia — Perlu Field Persentase Fines (%) & Uji PDI/Ketahanan Pelet** |
| **D2** | Interaksi Bahan – Mesin – Operator | **QC Lulus? → Hold: Rework (Re-Pelet) atau Buang** | Seed Moisture Meter + Validasi Otomatis QC & Yield / _QC + Supervisor / PJ Pabrik_ | Jika TIDAK lulus (KA >14% / yield <98% / fisik rusak) → Hold: JEMUR ULANG / REWORK (kembali ke Blok 8) / DITOLAK + NCR | `Q, D` | Log Produksi & QC (Verifikasi Massal & Satuan); Otomasi QMS QC Watchdog — **Tersedia — Perlu Status REWORK (Link ke Batch Induk) & Auto-Trigger NCR** |
| **10** | Keluaran & Pasar (Output) | **Kemas & Label** | Timbangan netto, mesin jahit karung, printer label / _Operator Kemas_ | Netto (25/50 kg) & toleransi; jahit rapi; kode lot (MRT-YYYYMMDD-NNN); kadaluarsa +90 hr; label NPP/SNI | `Q, D, R` | Log Produksi & QC (Cetak Label Karung); PrintDocumentsModal — **Tersedia — Label Karung Siap Cetak; Perlu Field Nomor NPP & Komposisi Proksimat di Label** |
| **11** | Keluaran & Pasar (Output) | **Gudang Barang Jadi** | Palet, rak, kontrol hama, rak sampel retained / _Operator Gudang_ | FEFO; sampel retained tiap lot (disimpan >=90 hari); tinggi tumpukan; kering & tertutup | `Q, D, K` | Log Produksi & QC; Dashboard Eksekutif; Gudang & Bahan Baku — **Parsial — Perlu Ledger Stok Barang Jadi per Lot FEFO & Log Sampel Retained** |
| **12** | Keluaran & Pasar (Output) | **Distribusi & Penjualan** | Kendaraan tertutup, surat jalan, faktur / _Sopir + Admin Penjualan (Jidon, Shanti)_ | Biosecurity kendaraan (ASF); kode lot tercantum di surat jalan; jaringan agen/kios Nabire | `K, D` | Penjualan, Kas & PR (CRM Nabire, Buku Kas, Cetak Nota/Surat Jalan) — **Tersedia — Perlu Tautan Kode Lot Batch pada Setiap Transaksi & Checklist Biosecurity Armada** |
| **13** | Keluaran & Pasar (Output) | **Kandang / Peternak (Uji Performa)** | Kandang pengguna / kandang KPG; uji performa FCR/ADG / _Peternak + Teknisi Lapang_ | Transisi pakan bertahap; konsumsi pakan, ADG, FCR, & ketahanan pelet dipantau | `Q` | Kerangka Bisnis & QMS (Tab Farm PoC & Kalkulator Bobot Gompertz) — **Tersedia — Mendukung Pencatatan PoC FCR/ADG & Prediksi Bobot Gompertz** |
| **14** | Keluaran & Pasar (Output) → Loop ke Blok 1 | **Umpan Balik & Siklus TDU** | Form keluhan, kalkulator, data uji TDU, AI Hub / _Formulator + QC + Manajer Proyek (Dion, Theo)_ | Keluhan pelanggan jadi CAPA; prosedur recall bila perlu; umpan balik sales TDU memperbarui formula & SOP kembali ke Blok 1 | `Q, D, R` | Kerangka Bisnis & QMS (NCR/CAPA); Pemberdayaan SDM & TDU; Dokumen STES — **Tersedia — Perlu Modul Simulasi Recall Lot (Forward & Backward Traceability)** |

### 7 Fungsi Pendukung Lintas Proses

| Kode | Fungsi Pendukung | Cakupan Operasional (FBD) | ID Checklist Utama | Implementasi di ePabrik |
| :---: | :--- | :--- | :--- | :--- |
| **Q** | **Mutu & Lab** | QC plan, proksimat, aflatoksin; Hold-release, sampel retained; Tren hasil lab dan CAPA | `G.01, G.03, G.06, G.07, G.08, G.09` | Kerangka Bisnis & QMS; Log Produksi & QC; Otomasi QMS Watchdog |
| **M** | **Perawatan Mesin** | PM harian sampai bulanan; Kalibrasi timbangan & alat ukur; Suku cadang kritis, SLA vendor | `F.03, F.05, F.04, F.18` | Mesin, Katalog & K3 (Tab Preventive Maintenance & Katalog 21 Mesin) |
| **K** | **K3 & Biosecurity** | LOTO, guarding, E-stop, APD; Biosecurity ASF, kendaraan; Sanitasi & pest control | `F.22, F.07, J.05, H.03, H.02` | Mesin, Katalog & K3 (Tombol Emergency Stop K3 & Log Insiden K3) |
| **D** | **Dokumen & Traceability** | Batch record dan kode lot; Kontrol dokumen, KPI mingguan; Kalkulator ke stok ke keuangan | `E.11, K.02, K.01, K.05, K.06` | Log Produksi & QC; Konektor GDrive (23 Folder); Serah Terima 4W1H & Audit Trail |
| **O** | **SDM & Operator** | Matriks kompetensi per posisi; Pelatihan, cross-training; Insentif & jalur karier OAP | `J.02, J.03, J.04, J.19, J.08` | Pemberdayaan SDM & TDU (CRUD Staf, Matriks Kompetensi, Kalender, Gantt, Log Book, TDU, OAP) |
| **U** | **Utilitas & Fasilitas** | Listrik PLN (7,7 → 23 kVA) & genset; Air proses; Layout satu arah, gudang | `F.06, I.05, I.01, D.04` | Mesin, Katalog & K3 (Monitoring PLN, Log Padam PLN & Analisis Genset) |
| **R** | **Regulasi & Tata Kelola** | NPP, SNI, CPPB, SPPL; HPP, cashflow, margin; Risiko & sertifikasi bertahap | `A.03, A.04, A.02, A.08, M.01, N.10` | Kerangka Bisnis & QMS (QMS SOP v1.4, Risk Register, Landed Cost, Proyeksi 2027); Penjualan & PR |

## 4. User Requirements Specification (URS — Perspektif Pengguna)

Daftar **24 Kebutuhan Pengguna (UR-01 s/d UR-26)** berikut merupakan kontrak kebutuhan fungsional resmi antara **Dion, PT KPG** dan **Dimi, Tim Software Engineering**:

| ID | Blok FBD | Fase | Prio | Peran Pengguna | Pernyataan Kebutuhan Pengguna (User Story) | Kriteria Penerimaan (Acceptance Criteria) | Checklist | Status |
| :---: | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- |
| **UR-01** | Blok 1 & 5 | W0 | **P0** | Manajer Proyek / Formulator (Dion) | Sebagai Formulator, saya membutuhkan Kalkulator Formulasi & Mixing (Solver ME NRC 2012 Skenario A/B, preset Tepung Ikan v3/v9.1, Dedak Custom 92:8, dan SOP Air Panas 85–95°C + Lignobond) yang langsung menghitung resep batch (kg), HPP bahan/kg, dan kebutuhan air panas. | Hasil kalkulasi Starter/Grower/Finisher identik 100% dengan Kalkulator_Bahan_Pakan_KPG_v3 (CP, ME, HPP Rp/kg); mendukung reverse-mix berdasarkan kapasitas bahan tertentu atau kapasitas mixer 100 kg; hasil dapat langsung dikirim (prefill) ke Form Catat Batch Produksi. | `B.01, B.02, B.03, B.06, E.03` | **Tersedia** |
| **UR-02** | Blok 1 & 10 | W0 | **P0** | Manajer Proyek / Formulator (Dion) | Sebagai Formulator, saya membutuhkan kendali perubahan formula (Change Control) dan penyimpanan riwayat versi formula beserta alasan teknisnya. | Setiap perubahan komposisi/harga bahan terekam di audit trail dengan nama pengubah, waktu, nilai lama vs baru; hanya role Formulator/PJ/Direktur yang dapat mengubah parameter formula. | `B.02, B.04, K.01` | **Parsial (Audit log ada; perlu versioning khusus resep)** |
| **UR-03** | Blok 2 & 3 | W0 | **P0** | Operator Gudang & PJ Pabrik (Theo) | Sebagai PJ Pabrik & Operator Gudang, saya membutuhkan pencatatan penerimaan bahan baku, saldo stok real-time (otomatis berkurang dari pemakaian batch), deteksi bahan pembatas (limiting material), serta simulasi kecukupan stok terhadap target produksi (mis. 400–500 sak/bulan). | Saldo stok = Stok Awal + Penerimaan − Pemakaian Batch; menampilkan hari cakupan stok (days of cover) dan memicu peringatan reorder otomatis memperhitungkan lead time kapal Surabaya–Nabire 25 hari + safety stock 7 hari. | `C.05, C.06, D.02, D.05, M.02` | **Tersedia** |
| **UR-04** | Blok 2 & Gate D1 | W1 | **P0** | QC & Operator Gudang | Sebagai petugas QC penerimaan, saya membutuhkan form inspeksi penerimaan bahan baku (cek visual, bau, kadar air, nomor COA/uji cepat aflatoksin) dan status gerbang mutu (LULUS / KARANTINA / TOLAK-RETUR). | Bahan berstatus KARANTINA/TOLAK tidak masuk saldo siap pakai; penolakan otomatis menawarkan pembuatan tiket NCR pemasok dan melampirkan foto bukti. | `C.01, C.03, C.04, D.01, A.06` | **Gap W1 (Perlu dikembangkan)** |
| **UR-05** | Blok 4 | W1 | **P1** | Operator Pra-Olah | Sebagai Operator Pra-Olah, saya membutuhkan catatan log pengeringan jagung (target kadar air <=14%) dan log fermentasi bahan lokal (EM4: pH, suhu, durasi) sebelum bahan masuk tahap batching. | Form mencatat tanggal, berat basah/kering, kadar air awal & akhir (alarm jika >14%), pH & suhu fermentasi, serta operator penanggung jawab. | `C.10, H.08, H.10, I.09` | **Gap W1 (Baru via Dynamic Schema; perlu form baku)** |
| **UR-06** | Blok 5, 7, 8, 9 | W0 | **P0** | Operator & Supervisor (Gabriel, Pit) | Sebagai Operator Produksi & Supervisor, saya membutuhkan tabel Log Produksi & QC Harian untuk mencatat setiap batch (bahan masuk, hasil sak 25/50 kg, hasil timbang, kadar air adonan & kering, suhu air panas, durasi conditioning) dengan perhitungan otomatis kode batch, kadaluarsa (+90 hari), yield (%), kepatuhan formula (±1,5 poin), dan status QC. | Menyediakan validasi otomatis alarm yield <98% & kadar air >14% (JEMUR ULANG/DITOLAK); mendukung seleksi per baris, Select All, Simpan CSV terpilih, Simpan & Verifikasi Massal, dan Hapus Batch Massal dengan dialog konfirmasi modern (bukan popup bawaan browser). | `E.03, E.04, E.06, E.07, E.11, G.08` | **Tersedia (Clean Slate Siap Data Riil)** |
| **UR-07** | Blok 9, Gate D2, 10, 11 | W1 | **P0** | QC & Operator Kemas | Sebagai petugas QC & Kemas, saya membutuhkan cetak label karung siap tempel (kode batch/lot, varian, tanggal produksi, kadaluarsa, netto, instruksi simpan), pengelolaan status Hold/Rework (re-pelet), serta pelacakan stok barang jadi FEFO dan sampel pertinggal (retained sample). | Cetak label karung berjalan 1-klik dari tabel produksi; status Hold/Rework mencegah batch dirilis ke penjualan sebelum dinyatakan LOLOS QC; tersedia catatan lokasi rak sampel retained per lot. | `E.08, E.09, G.07, G.08, L.01, L.02, L.03, D.10` | **Parsial (Cetak label ada; perlu Rework link & Ledger Retained Sample)** |
| **UR-08** | Blok 6, 7, 8 & Pendukung M, U | W0 | **P0** | PJ Pabrik & Teknisi Mesin (Theo, Gabriel) | Sebagai PJ Pabrik, saya membutuhkan modul Manajemen Mesin, Utilitas Listrik PLN (7,7 kVA → 23 kVA → > 23 kVA), Katalog 21 Mesin, Jadwal Preventive Maintenance (jam pakai & interval servis), dan Log Pemadaman PLN untuk analisis kelayakan genset. | Menampilkan batas slot daya (1 mesin pelet per shift saat daya 7,7 kVA), ampere start/idle/load, alarm PM overdue/due soon, serta total durasi padam PLN bulanan. | `F.01, F.03, F.04, F.05, F.06, F.16, F.18` | **Tersedia** |
| **UR-09** | Blok 1, 11, 12 & Pendukung R | W0 | **P1** | Penjualan & Keuangan (Jidon, Shanti, Theo) | Sebagai staf Penjualan & Keuangan, saya membutuhkan pencatatan Buku Kas & Penjualan pakan, database pelanggan CRM Nabire (P1/P2/Distributor/Konsinyasi), cetak faktur/surat jalan berkode lot, dan alur Purchase Request (FORM_PR) berjenjang sesuai batas wewenang anggaran Theo (Rp 2,5 juta). | PR <= Rp 2,5 juta dapat disetujui PJ Pabrik (Theo), sedangkan PR > Rp 2,5 juta otomatis tereskalasi ke Manajer Proyek (Dion) / Direktur (Pak Marten atau Pak Eng Go); penjualan dapat dicetak menjadi dokumen resmi. | `L.06, L.08, L.09, M.01, M.03, M.05` | **Tersedia (Perlu tautan wajib kode lot di surat jalan)** |
| **UR-10** | Blok 6, 7, 8 & Pendukung K | W0 | **P0** | Seluruh Tim Pabrik (K3) | Sebagai penanggung jawab K3 pabrik, saya membutuhkan tombol darurat STOP PRODUKSI K3 (Emergency Stop) yang langsung mengunci input batch produksi, pencatatan laporan insiden K3 beserta eskalasi 1 jam (Theo → Dion → Pak Eng Go), serta checklist SOP & LOTO interaktif. | Saat Emergency Stop aktif, banner merah tampil di seluruh halaman dan endpoint POST /api/production menolak pencatatan baru (HTTP 423/400) hingga status dicabut oleh pemegang wewenang; aktivasi meminta konfirmasi modal peringatan K3. | `F.07, F.22, H.02, H.03, J.05, J.06` | **Tersedia (Perlu checklist LOTO & Biosecurity kendaraan terjadwal)** |
| **UR-11** | Pendukung O (SDM & OAP) | W1 | **P1** | Manajer Proyek & PJ Pabrik (Dion, Theo) | Sebagai pimpinan pabrik di Papua, saya membutuhkan modul Pemberdayaan SDM & TDU lengkap: CRUD profil staf, pemetaan peran & fungsi, matriks kompetensi 6 domain, kalender kerja, Gantt Chart program, Log Book harian berverifikasi supervisor, penilaian Test & Ukur (TDU) berbobot otomatis (30% teori, 50% praktik, 20% sikap), dan jalur kemandirian SDM OAP. | Staf uji coba (mis. Jerry) dibatasi tidak boleh mengoperasikan mesin utama sendirian; nilai TDU otomatis menghitung skor akhir, grade A–D, dan status Lulus/Remedial (>=75); memantau tahapan Dampingi → Lepas Sebagian → Lepas Penuh. | `J.01, J.02, J.03, J.04, J.08, J.19` | **Tersedia** |
| **UR-12** | Blok 13 & 14 & Pendukung Q, R | W1 | **P1** | Manajer Proyek & Formulator (Dion) | Sebagai Manajer Proyek, saya membutuhkan modul Kerangka Bisnis & QMS yang menampung proyeksi bisnis 2027 (500 sak/bulan), kalkulator Landed Cost rantai pasok Surabaya–Nabire, pencatatan uji coba kandang (Farm PoC FCR/ADG) + kalkulator bobot babi Gompertz, registri SOP QMS v1.4, manajemen NCR/CAPA, Risk Register (matriks probabilitas × dampak), serta benchmark kompetitor. | Seluruh sub-modul dapat dibaca & diperbarui secara langsung (CRUD) dengan perhitungan otomatis skor risiko, FCR/ADG, dan HPP landed cost. | `A.02, A.03, A.04, B.08, G.09, G.12, M.01, N.01, N.05, N.10` | **Tersedia** |
| **UR-13** | Pendukung D (Traceability & Integrasi) | W0 | **P1** | Manajer Proyek & Admin | Sebagai pengguna yang sudah memiliki ekosistem 23 subfolder Google Drive (1.304+ file) dan Google Sheets Kalkulator, saya membutuhkan konektor Google Drive & sinkronisasi 2-arah Google Sheets (Kalkulator, Penjualan, 4W1H) serta impor CSV manual sebagai cadangan. | Menampilkan katalog 23 subfolder GDrive beserta status pembaruan; mampu mendeteksi file multi-versi (version sprawl) dan menarik/mendorong data ke Google Sheets dengan log sinkronisasi. | `K.01, K.02, K.05, K.06` | **Tersedia** |
| **UR-14** | Lintas Blok (Automations) | W1 | **P1** | Manajer Proyek & PJ Pabrik | Sebagai manajemen operasional, saya membutuhkan minimal 5 automasi yang berjalan otomatis di belakang layar (background scheduler + CLI headless) untuk memantau folder GDrive, menjaga stok reorder, mendeteksi selisih data Sheets, mengawasi pelanggaran QC/Yield, dan menyusun ringkasan eksekutif harian 17:00 WIT. | Scheduler berjalan otomatis (heartbeat 60 detik), mencatat riwayat setiap eksekusi (automation_runs), membuat peringatan terdeduplikasi (automation_alerts) yang dapat ditandai selesai, serta dapat dijalankan manual per job atau sekaligus. | `K.05, K.06, C.06, G.08, M.04` | **Tersedia (5 Automations Aktif)** |
| **UR-15** | Lintas Blok (AI Hub & Laporan Lapangan) | W1 | **P1** | PJ Pabrik & Supervisor (Theo, Gabriel) | Sebagai tim lapangan yang sehari-hari melapor via grup WhatsApp (teks, foto, video, dan ekspor .zip besar hingga 468 MB+), saya membutuhkan AI Hub yang mampu mengekstrak laporan WhatsApp menjadi data terstruktur ePabrik, berevolusi membuat skema tabel dinamis baru untuk jenis catatan non-standar, serta membaca file .zip besar langsung di browser tanpa error memori/413. | Upload .zip 468 MB–2 GB+ diproses secara streaming client-side (Blob.slice + DecompressionStream) sehingga hanya teks chat ringan dikirim ke server; kartu catatan dinamis tampil responsif tanpa teks meluber di desktop maupun HP. | `K.02, K.05, N.02` | **Tersedia** |
| **UR-16** | Lintas Blok (Laporan 17:00 WIT & 4W1H) | W0 | **P1** | PJ Pabrik & Manajemen (Theo, Dion, Pak Eng Go) | Sebagai PJ Pabrik, saya membutuhkan generator Laporan Sore WhatsApp 17:00 WIT otomatis (1-klik salin) dan papan Tugas Serah Terima 4W1H (What, Who, When, Where, How) lengkap dengan Audit Trail dan direktori kontak pemasok/tim. | Format laporan sore otomatis merangkum produksi hari ini, kadar air, pemadaman PLN, stok bahan kritis, dan penjualan; setiap aksi penting terekam otomatis di Audit Trail. | `K.01, K.05, J.10` | **Tersedia** |
| **UR-17** | Pendukung R (Regulasi & Sertifikasi) | W1 | **P0** | Direktur & Manajer Proyek | Sebagai pemilik usaha pakan komersial, saya membutuhkan pelacakan kepatuhan regulasi bertahap: NIB/OSS, NPP (Nomor Pendaftaran Pakan Kementan), standar SNI pakan babi, CPPB (Cara Pembuatan Pakan yang Baik), SPPL lingkungan, dan tanggal kadaluarsa dokumen legal. | Sistem menyediakan checklist kesiapan per regulasi dengan pengingat tenggat waktu dan unggah bukti dokumen terhubung ke folder 01_Legal_Regulasi di GDrive. | `A.01, A.02, A.03, A.04, A.05, A.08` | **Gap W1 (Registri SOP ada; perlu tracker khusus izin/NPP/SPPL + expiry alert)** |
| **UR-18** | Blok 6, 7, 8 & Pendukung M | W1 | **P1** | Teknisi & QC | Sebagai teknisi & QC, saya membutuhkan jadwal serta catatan kalibrasi timbangan (timbangan platform, timbangan premix mikro, moisture meter) dan daftar suku cadang kritis (die, roller, hammer, screen, V-belt) beserta stok minimumnya. | Menampilkan status kalibrasi (VALID / JATUH TEMPO), deviasi anak timbangan standar, serta stok suku cadang kritis agar tidak terjadi downtime berkepanjangan di Nabire. | `F.04, F.05, F.18, E.17` | **Gap W1 (Perlu tab Kalibrasi & Suku Cadang Kritis di Modul Mesin)** |
| **UR-19** | Blok 2, 10, 11, 12, 14 | W2 | **P1** | QC & Manajer Proyek | Sebagai QC, saya membutuhkan fitur Telusur Lot End-to-End (Traceability) & Simulasi Recall: dari 1 kode lot pakan jadi dapat dilacak mundur ke lot bahan baku & operator, serta dilacak maju ke daftar pelanggan/surat jalan penerima dalam waktu <= 2 jam. | Pencarian 1 kode lot menampilkan pohon keterlacakan hulu–hilir (Bahan Baku → Batch → QC → Stok Jadi → Pelanggan) dan dapat diekspor sebagai Laporan Recall. | `K.02, K.03, G.09, L.08` | **Gap W2 (Perlu fitur Traceability Tree & Mock Recall)** |
| **UR-20** | Pendukung Q (Lab Eksternal) | W1 | **P1** | Formulator & QC | Sebagai Formulator, saya membutuhkan pencatatan hasil uji laboratorium eksternal (proksimat: PK, LK, SK, Abu, Kadar Air; aflatoksin/mikotoksin; uji CV mixer <10%; uji PDI pelet) untuk membandingkan nilai aktual lab vs estimasi kalkulator. | Menyimpan hasil lab per sampel/bahan/batch, menghitung deviasi terhadap target formulasi & SNI, dan menampilkan tren mutu antar-bulan. | `G.01, G.03, G.04, G.05, G.06` | **Gap W1 (Perlu sub-modul Hasil Uji Lab & Tren Proksimat)** |
| **UR-21** | Lintas Blok (UX, Mobile & Modal) | W0 | **P0** | Seluruh Pengguna (Desktop & HP Android) | Sebagai pengguna lapangan di Wanggar (HP Android) dan manajemen di kantor (Laptop), saya membutuhkan antarmuka modern yang responsif, bebas dialog bawaan browser yang kaku, mendukung aplikasi Android APK, serta dapat mempersonalisasi tema tampilan terang/gelap. | Seluruh dialog konfirmasi menggunakan modal kustom (ConfirmDialog); form modal rapi tanpa tumpang tindih elemen; tersedia navigasi bawah khusus mobile dan unduhan APK Android langsung dari aplikasi. | `K.05, J.04` | **Tersedia (UI v2.0 + ConfirmDialog + APK Android)** |
| **UR-22** | Lintas Blok (Keamanan & RBAC) | W0 | **P0** | Manajemen PT KPG | Sebagai manajemen, saya membutuhkan autentikasi PIN aman (JWT + hashing PIN), hak akses berbasis peran (RBAC 8 posisi tim KPG), fitur ganti PIN mandiri, dan Audit Trail tak terhapus untuk setiap aksi create/update/delete. | Endpoint terproteksi mengembalikan HTTP 401 tanpa token dan HTTP 403 jika role tidak berwenang; PIN tersimpan ter-hash (scrypt/HMAC); setiap aksi CRUD tercatat otomatis. | `K.01, K.04, J.01` | **Tersedia** |
| **UR-23** | Pendukung D (Riset & STES) | W2 | **P2** | Manajer Proyek / Peneliti (Dion) | Sebagai pengembang konsep bisnis & peneliti, saya membutuhkan modul Dokumen STES (Science-Technology-Entrepreneurship-Social) yang secara otomatis menyusun blueprint arsitektur & ringkasan metrik pabrik langsung dari data live dan dapat diekspor ke Markdown/PDF. | Menyajikan blueprint sistem berbasis data terkini, pencatatan revisi STES, dan tombol ekspor `.md` serta cetak PDF rapi. | `N.01, N.04, K.01` | **Tersedia** |
| **UR-24** | Skala Masa Depan (W3 > 100 ton/bln) | W3 | **P3** | Direktur & Manajer Proyek | Sebagai manajemen yang merencanakan ekspansi pabrik melewati 100 ton/bulan, saya membutuhkan kesiapan arsitektur (placeholder/roadmap) untuk item berstatus Tunda: pemantauan silo jagung curah (suhu/aerasi), manajemen forklift, sensor OEE/PLC otomatis, dan sistem dust collector industri. | Item Tunda (13 item checklist) terdokumentasi jelas pemicunya (>100 ton/bulan) sehingga tidak membebani operasional awal W0–W1 namun siap diintegrasikan lewat API modular saat ekspansi. | `D.06, D.08, F.11, F.12, I.07, E.14` | **Tunda (Roadmap W3 > 100 ton/bln)** |
| **UR-25** | Dashboard Eksekutif (Ekspor Kartu) | W0 | **P1** | Direktur, Manajer Proyek & PJ Pabrik | Sebagai pengguna Dashboard Eksekutif, saya membutuhkan tombol ekspor di setiap kartu KPI, grafik, tabel, maupun kartu grafik kustom agar masing-masing kartu dapat langsung diunduh ke format .PNG (berkop resmi), .PDF (A4 lengkap dengan visual + tabel data), dan .XLSX (Excel siap olah). | Setiap kartu di Dashboard (4 kartu KPI + 4 panel analitik utama + seluruh grafik kustom) memiliki menu unduh 1-klik PNG, PDF, dan XLSX yang menghasilkan file valid tanpa error di browser desktop maupun mobile. | `K.01, K.05, M.04` | **Tersedia (v1.4)** |
| **UR-26** | Dashboard Eksekutif (Pembuat Grafik Kustom) | W1 | **P1** | Manajer Proyek, Formulator & PJ Pabrik | Sebagai pengguna analitik (terinspirasi dari web.saprapor.com), saya membutuhkan fitur Pembuat Grafik Kustom di Dashboard yang menyediakan pilihan sumber matriks data pabrik (7 matriks), kolom/dimensi Sumbu-X (kategori/waktu), multi-variabel Sumbu-Y, fungsi agregasi (SUM/AVG/MAX/MIN/COUNT), urutan, Top-N, preset cepat, dan 8 tipe grafik (Batang, Horizontal, Garis, Area, Donat, Pai, Polar, Radar). | Pengguna dapat membuat, melihat live preview, menyimpan permanen di dashboard, mengedit, menghapus (dengan ConfirmDialog), dan mengekspor (PNG/PDF/XLSX) grafik kustom secara mandiri tanpa bantuan programmer. | `K.05, M.04, N.01` | **Tersedia (v1.4)** |

## 5. Application & Functional Specifications (ARS — 14 Modul & 5 Automasi)

### 5.1 Spesifikasi 14 Modul Antarmuka (Reverse-Engineered Baseline)

| Kode | Nama Modul | Komponen UI | Ringkasan Fitur & Logika Bisnis | Tabel DB Utama | Endpoint REST API Utama | Status |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **M-01** | **Login & Autentikasi** | `LoginPage.jsx` | Pemilihan profil 8 staf KPG, login PIN 4+ digit (JWT), ganti PIN mandiri, unduh APK Android. | `users` | `GET /api/auth/users, POST /api/auth/login, GET /api/auth/me, POST /api/auth/change-pin` | Tersedia |
| **M-02** | **Dashboard Eksekutif** | `DashboardPage.jsx` | KPI produksi real-time, yield valid, stok bahan pembatas, proyeksi kapasitas, ringkasan kas, Ekspor PNG/PDF/XLSX di setiap kartu, serta Pembuat Grafik Kustom (7 matriks × 8 tipe grafik). | `production_logs, raw_materials, stock_receipts, sales_transactions, pln_outages` | `GET /api/dashboard, GET /api/reports/whatsapp, GET/PATCH /api/config` | Tersedia |
| **M-03** | **Formulasi & Mixing** | `FormulasiPage.jsx` | Solver ME NRC 2012 (Skenario A/B, preset ikan v3/v9.1), HPP/kg, margin, Kalkulator Reverse-Mix, SOP Air Panas & Lignobond, kirim langsung ke Log Produksi. | `raw_materials, system_config` | `GET /api/formulas, PATCH /api/materials/:code, POST /api/formulas/mix` | Tersedia |
| **M-04** | **Log Produksi & QC** | `ProduksiPage.jsx` | Pencatatan batch harian, auto-yield & auto-QC kadar air, deviasi formula, cetak label karung, select per baris & Select All, Simpan CSV, Simpan/Verifikasi Massal, Hapus Massal, ekspor CSV. | `production_logs` | `GET/POST/PATCH/DELETE /api/production, POST /api/production/bulk-update, POST /api/production/bulk-delete, GET /api/production/export.csv` | Tersedia (Clean Slate) |
| **M-05** | **Gudang & Bahan Baku** | `StokPage.jsx` | Saldo stok real-time, penerimaan bahan baku (CRUD), deteksi limiting material, days-of-cover, simulator kebutuhan bahan baku untuk target sak. | `raw_materials, stock_receipts, production_logs` | `GET /api/inventory, POST/PATCH/DELETE /api/inventory/receipts, POST /api/inventory/simulate` | Tersedia |
| **M-06** | **Penjualan, Kas & PR** | `PenjualanPage.jsx` | Buku kas & penjualan (CRUD), CRM peternak/agen Nabire, cetak nota/surat jalan, Purchase Request (FORM_PR) berjenjang wewenang Rp 2,5 jt. | `sales_transactions, customers, purchase_requests` | `GET/POST/PATCH/DELETE /api/sales, GET/POST /api/customers, GET/POST/PATCH/DELETE /api/purchase-requests` | Tersedia |
| **M-07** | **Mesin, Katalog & K3** | `MesinK3Page.jsx` | Status mesin & batas daya PLN 7,7/23 kVA, jadwal PM jam pakai, katalog 21 mesin Agrowindo/Maksindo, timer SOP conditioning 15 menit, log padam PLN, insiden K3, tombol Emergency Stop K3. | `machines, machine_catalog, machine_maintenance, pln_outages, safety_incidents` | `GET/PATCH /api/machines, GET /api/machine-catalog, GET/POST/PATCH /api/maintenance, POST/PATCH/DELETE /api/pln-outages, POST/PATCH/DELETE /api/safety-incidents, POST /api/emergency-stop` | Tersedia |
| **M-08** | **Pemberdayaan SDM & TDU** | `PemberdayaanSdmPage.jsx` | CRUD staf, pemetaan peran & fungsi, matriks kompetensi 6 domain, kalender kerja, Gantt Chart, Log Book supervisor-verified, penilaian TDU berbobot otomatis, pelatihan & absensi. | `hr_profiles, hr_role_mappings, hr_work_calendar, hr_gantt_items, hr_logbook, hr_tdu_assessments, hr_training_logs, hr_attendance_notes` | `GET /api/hr, CRUD /api/hr/profiles, role-mappings, calendar, gantt, logbook, tdu, trainings, attendance` | Tersedia |
| **M-09** | **Kerangka Bisnis & QMS** | `KerangkaBisnisPage.jsx` | Kerangka bisnis MARTEN 2027 dari 23 folder GDrive, kalkulator Landed Cost SBY–Nabire, Farm PoC Trials & Gompertz Pig Weight, SOP Registry v1.4, NCR/CAPA, Risk Register, Strategic Vendors, Benchmark, SDM OAP Autonomy. | `qms_sop_registry, qms_ncr_capa, farm_poc_trials, business_risks, strategic_vendors, competitor_benchmarks, hr_profiles` | `GET /api/framework, POST /api/framework/landed-cost, pig-weight, CRUD ncr, poc-trials, risks, vendors, oap-autonomy` | Tersedia |
| **M-10** | **Otomasi Belakang Layar** | `AutomationsPage.jsx` | Kontrol 5 automasi terjadwal (GDrive Sentinel, Smart Reorder Guard, Sheets Drift Sync, QMS QC Watchdog, Executive Daily Digest), riwayat eksekusi, dan inbox peringatan terdeduplikasi. | `automation_jobs, automation_runs, automation_alerts` | `GET /api/automations, PATCH /api/automations/:jobKey, POST /api/automations/run-all, POST /api/automations/:jobKey/run, PATCH /api/automations/alerts/:id` | Tersedia |
| **M-11** | **AI Hub (WA, Media & GDrive)** | `AiWhatsAppPage.jsx` | Ekstraksi laporan WhatsApp teks & .zip besar (468 MB+ client-side streaming), Database Pencatatan Dinamis (Schema-Evolving), Galeri Media Lapangan, dan Analisis Taksonomi Folder GDrive. | `dynamic_schemas, dynamic_records, media_assets, gdrive_files` | `GET /api/ai/wa-sample, POST /api/ai/wa-parse, wa-commit, gdrive-analyze, GET/POST /api/dynamic/schemas, records, GET/POST /api/media` | Tersedia |
| **M-12** | **Serah Terima 4W1H & Audit** | `Tugas4W1HPage.jsx` | Manajemen tugas 4W1H (What/Who/When/Where/How), status penyelesaian, Audit Trail keamanan, dan direktori kontak tim & pemasok. | `tasks_4w1h, audit_logs, contacts` | `GET/POST/PATCH/DELETE /api/tasks, GET /api/audit-logs, GET /api/contacts` | Tersedia |
| **M-13** | **Konektor GDrive (23 Folder)** | `IntegrasiGDrivePage.jsx` | Katalog 23 subfolder Proyek Marten (1.304+ file), refresh folder, sinkronisasi 2-arah Google Sheets (Kalkulator, Penjualan, 4W1H), impor CSV manual. | `gdrive_files, sync_logs, system_config` | `GET/PATCH /api/integrations/gdrive/*, POST /api/integrations/gsheets/*` | Tersedia |
| **M-14** | **Dokumen STES** | `DokumenStesPage.jsx` | Blueprint Disertasi Software Engineering & kerangka Useful Knowledge (Joel Mokyr) berbasis data live pabrik, manajemen revisi, ekspor Markdown & cetak PDF. | `stes_revisions + agregasi seluruh tabel` | `GET /api/stes, POST /api/stes/revisions, GET /api/stes/export.md` | Tersedia |

### 5.2 Spesifikasi 5 Automasi Latar Belakang (*Background Automation Engine*)

1. **`gdrive_root_sentinel`** — Memindai berkala 23 subfolder Proyek Marten (1.304+ file), mendeteksi dokumen baru dan *version sprawl*, lalu mengirim peringatan tata kelola dokumen.
2. **`smart_reorder_guard`** — Menghitung saldo stok riil vs *lead time* kapal Surabaya–Nabire (25 hari) + *safety stock* (7 hari) serta mendeteksi *limiting material* untuk memicu rekomendasi Purchase Request.
3. **`sheets_drift_sync`** — Memantau selisih pembaruan (*data drift*) antara spreadsheet Google Drive (`Kalkulator_Bahan_Pakan_KPG_v3`, Penjualan, 4W1H) dan database lokal ePabrik.
4. **`qms_qc_watchdog`** — Mengawasi pelanggaran ambang mutu secara otomatis (Yield <98%, Kadar Air Kering >14%, deviasi formula >±1,5 poin, NCR terbuka, PM mesin *overdue*).
5. **`executive_daily_digest`** — Menyusun laporan ringkasan eksekutif & draf WhatsApp 17:00 WIT secara otomatis untuk Theo, Dion, dan Pak Eng Go.

## 6. Arsitektur Teknis, Basis Data (39 Tabel) & Kontrak REST API (118 Endpoint)

### 6.1 Stack Teknologi & Topologi Deployment
- **Frontend Web SPA:** React 18 + Vite 6 + Lucide Icons, tema *Executive SaaS UI v2.0* (Light/Dark + kustomisasi aksen), React Portal `ConfirmDialog` & `RowActionMenu`, responsif Desktop & Mobile, plus pembungkus **Android APK**.
- **Backend API & Scheduler:** Node.js 22 (Express 4, Helmet, CORS, `trust proxy` untuk Cloudflare Tunnel), **118 REST API endpoints** di bawah prefix `/api`, plus *Background Automation Scheduler* (interval detak 60 detik) & CLI headless (`backend/scripts/run-automations.js`).
- **Basis Data:** SQLite (`node:sqlite` / WAL mode) dengan **39 tabel relasional** tersimpan persisten di Docker volume `marten_kpg_data:/app/backend/data/marten.db`.
- **Penanganan File Besar:** Ekstraksi arsip ekspor WhatsApp `.zip` hingga **468 MB – 2 GB+** dilakukan secara *streaming* di sisi klien (`web/src/utils/smartZipReader.js` memanfaatkan `Blob.slice()` + `DecompressionStream('deflate-raw')`) agar bebas lonjakan RAM & error HTTP 413.
- **Deployment Produksi:** Docker Compose (`marten-kpg-server` port 4000) terekspos aman melalui Cloudflare Zero Trust Tunnel ke `https://kpg.saprapor.com`.

### 6.2 Inventaris 39 Tabel Basis Data SQLite (Dikelompokkan per Domain)

| Domain Data | Daftar Tabel (Total 39 Tabel) |
| :--- | :--- |
| **Autentikasi, Konfigurasi & Audit (3)** | `users`, `system_config`, `audit_logs` |
| **Formulasi, Gudang & Produksi Inti (3)** | `raw_materials`, `stock_receipts`, `production_logs` |
| **Komersial, CRM & Pengadaan (3)** | `customers`, `sales_transactions`, `purchase_requests` |
| **Mesin, Utilitas PLN & K3 (5)** | `machines`, `machine_catalog`, `machine_maintenance`, `pln_outages`, `safety_incidents` |
| **Pemberdayaan SDM, Jadwal & TDU (8)** | `hr_profiles`, `hr_role_mappings`, `hr_work_calendar`, `hr_gantt_items`, `hr_logbook`, `hr_tdu_assessments`, `hr_training_logs`, `hr_attendance_notes` |
| **Kerangka Bisnis 2027, QMS & PoC (6)** | `qms_sop_registry`, `qms_ncr_capa`, `farm_poc_trials`, `business_risks`, `strategic_vendors`, `competitor_benchmarks` |
| **AI Hub Dinamis & Media Lapangan (3)** | `dynamic_schemas`, `dynamic_records`, `media_assets` |
| **Automasi Latar Belakang (3)** | `automation_jobs`, `automation_runs`, `automation_alerts` |
| **Kolaborasi 4W1H, Integrasi GDrive & STES (5)** | `tasks_4w1h`, `contacts`, `gdrive_files`, `sync_logs`, `stes_revisions` |

### 6.3 Formulasi Matematis & Penjelasan Ilmiah Seluruh Kartu Dashboard Eksekutif

Setiap angka KPI, grafik, dan indikator pada **Dashboard Eksekutif** dibangun di atas persamaan matematis deterministik yang terverifikasi secara ilmiah (Hukum Kekekalan Massa, NRC 2012 Linear Energy Solver, Teori Persediaan Reorder-Point, Hukum Minimum Liebig, Identitas Akuntansi Kas, Analisis Breakeven Utilitas, serta Aljabar Relasional OLAP untuk Grafik Kustom):

#### CARD-01 — KPI 1 — Total Hasil Produksi
- **Metrik UI:** Total Sak @50kg, Total Berat Efektif (kg), Jumlah Batch, Hari Aktif
- **Sumber Tabel & Kolom DB:** `production_logs (output_sak25, output_sak50, weighed_kg, effective_kg, total_input_kg, prod_date)`
- **Ekuivalen Formula Excel:** `=SUM(Produksi!M:M)/2  &  =SUM(Produksi!O:O)`
- **Persamaan Matematis:**
```text
S₂₅ = Σᵢ (output_sak25ᵢ + 2 × output_sak50ᵢ)
S₅₀ = S₂₅ / 2
W_eff = Σᵢ effective_kgᵢ , di mana effective_kgᵢ = weighed_kgᵢ (jika ditimbang) atau (25·output_sak25ᵢ + 50·output_sak50ᵢ)
D_aktif = |{ prod_dateᵢ : total_input_kgᵢ > 0 }|
```
- **Landasan Ilmiah & Rasional Rekayasa:** Hukum Kekekalan Massa & Normalisasi Satuan Kemasan (Mass-Balance Normalization): Karena pabrik memproduksi 2 format kemasan (karung 25 kg dan 50 kg), seluruh keluaran dikonversi ke ekuivalen sak 50 kg (1 sak 50 kg = 2 sak 25 kg) agar sebanding langsung dengan target serah terima (170–400 sak @50 kg) dan kapasitas skala Wanggar (500 sak @50 kg/bulan = 25 ton/bulan). Prioritas bobot timbangan riil (weighed_kg) mencegah bias nominal kemasan saat terjadi penyusutan kadar air.

#### CARD-02 — KPI 2 — Yield Valid & Kualitas
- **Metrik UI:** Yield Valid (%), Alarm <98%, Batch Flag, Deviasi Formula
- **Sumber Tabel & Kolom DB:** `production_logs (effective_kg, total_input_kg, valid_batch, flag, formula_max_diff, formula_compliant, moisture_dry_pct)`
- **Ekuivalen Formula Excel:** `=SUMIFS(Produksi!O:O,Produksi!AD:AD,1)/SUMIFS(Produksi!L:L,Produksi!AD:AD,1)*100`
- **Persamaan Matematis:**
```text
Y_valid = [ Σᵢ∈V effective_kgᵢ / Σᵢ∈V total_input_kgᵢ ] × 100%
V = { i : valid_batchᵢ = 1 ∧ total_input_kgᵢ > 0 } (tanpa baris anomali/CEK)
Δ_formula,i = max_k | (%aktual_k,i − %target_k) | ; Patuh jika Δ_formula,i ≤ 1,5 poin %
Status QC: DITOLAK jika KA_kering > 14%; JEMUR ULANG jika 12% < KA_kering ≤ 14%; LOLOS QC jika KA_kering ≤ 12%
```
- **Landasan Ilmiah & Rasional Rekayasa:** Efisiensi Konversi Massa & Statistical Process Control (SPC) Pabrik Pakan: Yield rasio massa tertimbang (weighted aggregate ratio) lebih akurat dibanding rata-rata sederhana yield per batch karena memberi bobot proporsional terhadap ukuran batch. Ambang alarm <98% mendeteksi kehilangan debu/fines berlebih, tumpahan, atau penguapan tak terkendali. Batas kadar air kering ≤14% (target ideal 10–11%) mengacu pada batas keamanan mikrobiologi & pertumbuhan jamur Aspergillus flavus (aflatoksin) sesuai standar SNI & CPPB.

#### CARD-03 — KPI 3 — Stok Pakan Jadi (Gudang)
- **Metrik UI:** Stok Jadi @25kg, Setara @50kg, Inhouse, Terjual, Sampel
- **Sumber Tabel & Kolom DB:** `production_logs (output_sak25, output_sak50, inhouse_sak25, sold_sak25, sample_sak25)`
- **Ekuivalen Formula Excel:** `=SUM(Produksi!M:M)-SUM(Produksi!Q:Q)-SUM(Produksi!R:R)-SUM(Produksi!S:S)`
- **Persamaan Matematis:**
```text
FG₂₅ = S₂₅ − Σᵢ inhouse_sak25ᵢ − Σᵢ sold_sak25ᵢ − Σᵢ sample_sak25ᵢ
FG₅₀ = FG₂₅ / 2
FG_kg = FG₂₅ × 25
```
- **Landasan Ilmiah & Rasional Rekayasa:** Persamaan Neraca Persediaan Barang Jadi (Perpetual Finished-Goods Balance Equation): Memisahkan secara eksplisit konsumsi internal kandang KPG (inhouse), penjualan komersial (sold), dan sampel promosi/uji (sample) agar saldo gudang barang jadi selalu akuntabel untuk rekonsiliasi fisik (stock opname) dan pengendalian FEFO (First Expired, First Out).

#### CARD-04 — KPI 4 — Saldo Kas Penjualan Pakan
- **Metrik UI:** Saldo Kas (Rp), Total Kas Masuk (Rp), Total Biaya (Rp)
- **Sumber Tabel & Kolom DB:** `sales_transactions (debit, credit, tx_type, sak_25kg, sak_50kg, tx_date)`
- **Ekuivalen Formula Excel:** `=SUM(Penjualan!Debit)-SUM(Penjualan!Credit)`
- **Persamaan Matematis:**
```text
R_total = Σⱼ debitⱼ   (Kas Masuk / Pendapatan Penjualan)
E_total = Σⱼ creditⱼ  (Kas Keluar / Biaya Operasional & Bahan)
Cash_balance = R_total − E_total = Σⱼ (debitⱼ − creditⱼ)
```
- **Landasan Ilmiah & Rasional Rekayasa:** Identitas Akuntansi Arus Kas (Cash-Basis Running Ledger Identity): Menghitung posisi kas bersih kumulatif (net operating cash position) secara real-time dari buku besar transaksi. Transaksi bertipe Marketing/Sampel dipisahkan dari volume Order komersial agar perhitungan pendapatan efektif tidak terdistorsi oleh pakan promosi.

#### CARD-05 — Grafik — Tren Output Produksi Harian (kg Efektif)
- **Metrik UI:** Output Harian (kg), Rata-rata Harian (kg/hr), Garis Target 215 kg/hr
- **Sumber Tabel & Kolom DB:** `production_logs (prod_date, effective_kg, total_input_kg, output_sak25)`
- **Ekuivalen Formula Excel:** `=SUMIF(Produksi!B:B,Tanggal,Produksi!O:O)  &  =AVERAGE(RangeHarian)`
- **Persamaan Matematis:**
```text
Q_d = Σ_{i ∈ tanggal d} effective_kgᵢ
Q̄_hari = W_eff / max(1, D_aktif)
Yield_d = (Q_d / Σ_{i ∈ d} total_input_kgᵢ) × 100%
Garis Acuan Target = 215 kg/hari (Skenario 3: Tambal Sulam + Lembur 9 jam pada PLN 7,7 kVA)
```
- **Landasan Ilmiah & Rasional Rekayasa:** Analisis Deret Waktu & Throughput Rate (Time-Series Production Throughput): Menampilkan 18 hari produksi aktif terakhir secara kronologis terhadap garis batas kapasitas realistis 215 kg/hari untuk mendeteksi tren penurunan produktivitas, efek pemadaman PLN, atau lonjakan output setelah adopsi SOP Air Panas & upgrade daya 23 kVA.

#### CARD-06 — Grafik — Cakupan Stok Bahan Baku & Bahan Pembatas
- **Metrik UI:** Saldo Bahan (kg), Cakupan Hari (hr), Reorder Point (kg), Bahan Pembatas & Maks Sak @50kg
- **Sumber Tabel & Kolom DB:** `raw_materials (initial_stock_kg), stock_receipts (weight_kg), production_logs (jagung_kg..lignobond_kg), system_config (lead_time_days=25, safety_stock_days=7, bekatul_ratio=0.92)`
- **Ekuivalen Formula Excel:** `=FLOOR(MIN(Saldo_k/Persen_k*100)/50, 1)  &  =ROUND(PakaiHarian*(25+7),0)`
- **Persamaan Matematis:**
```text
I_k = I_{0,k} + Σ Terima_k − U_k   (dengan U_BEKATUL = r_bekatul × U_dedak, r = 0,92)
d̄_k = U_k / max(1, D_aktif)  (konsumsi rata-rata harian kg/hari)
DOC_k = I_k / d̄_k   (Days of Cover; 999 jika d̄_k = 0)
ROP_k = round( d̄_k × (L + SS) )   dengan L = 25 hari (kapal SBY–Nabire), SS = 7 hari → W = 32 hari
Cap_k = ⌊ (max(0, I_k) / p_k) × 100 ⌋  (kg pakan maks dari bahan k)
Limiting Material = argmin_k (Cap_k) ;  Max_Sak50 = ⌊ min_k(Cap_k) / 50 ⌋
```
- **Landasan Ilmiah & Rasional Rekayasa:** Teori Pengendalian Persediaan Deterministik & Hukum Minimum Liebig (Bottleneck / Limiting Reactant Principle): Reorder Point (ROP = d̄ × (L + SS)) dirancang khusus untuk rantai pasok maritim Surabaya–Nabire (25 hari pengiriman + 7 hari penyangga). Kapasitas produksi maksimum dari stok mengikuti prinsip stoikiometri pereaksi pembatas (min_k Cap_k): pabrik tidak dapat memproduksi melebihi kapasitas bahan dengan ketersediaan relatif terendah (sering kali Jagung Kuning atau Tepung Ikan). Status: Kritis jika DOC < 7 hr; Pesan Ulang jika DOC < 32 hr atau I_k ≤ ROP_k; Aman selainnya.

#### CARD-07 — Kartu — Target Produksi & Jalur Serah Terima (4W1H)
- **Metrik UI:** % Target Minimum (170 sak), Capaian Bulan Berjalan vs 600 sak @25kg, 5 Skenario Kapasitas
- **Sumber Tabel & Kolom DB:** `production_logs, system_config (target_min_sak50=170, target_stretch_sak50=400, target_monthly_sak25=600, workdays_per_month=26)`
- **Ekuivalen Formula Excel:** `=MIN(100,ROUND(S50/170*100,0))  &  =ROUND(S25_Bulan/600*100,1)`
- **Persamaan Matematis:**
```text
P_min = min(100, round( (S₅₀ / T_min) × 100 ))   dengan T_min = 170 sak @50 kg
P_bln = round( (S_{25,bulan} / T_bln) × 100 , 1 )  dengan T_bln = 600 sak @25 kg
Proyeksi_bln = round( (S₂₅ / D_aktif) × H_kerja )  dengan H_kerja = 26 hari kerja/bulan
```
- **Landasan Ilmiah & Rasional Rekayasa:** Manajemen Kapasitas & Analisis Skenario Bottleneck (Theory of Constraints / Model Tambal Sulam v4): Membandingkan realisasi kumulatif terhadap target serah terima serta memodelkan 5 skenario peningkatan kapasitas (dari 142 kg/hr pada Status Quo PLN 7,7 kVA → 215 kg/hr Lembur 9 jam → 416 kg/hr setelah upgrade PLN 23 kVA 3-fasa → 445 kg/hr dengan Genset 11 kVA).

#### CARD-08 — Kartu — Ringkasan Formula Aktif (Solver ME NRC 2012) & HPP/GPM
- **Metrik UI:** CP (%), ME (kkal/kg), HPP Bahan & Efektif (Rp/kg), Gross Profit Margin (GPM %)
- **Sumber Tabel & Kolom DB:** `raw_materials (cp_pct, me_kcal, cf_pct, lys_pct, price_per_kg), system_config (active_scenario, fish_preset, bekatul_ratio, lys_sid_ratio, sell_price_kg)`
- **Ekuivalen Formula Excel:** `=(100*3100 - Ikan%*ME_Ikan - Sisa%*ME_Dedak)/(ME_Jagung - ME_Dedak)  &  =(10000-HPP_Eff)/10000`
- **Persamaan Matematis:**
```text
Dedak Custom (r = 0,92): N_dedak = r·N_bekatul + (1−r)·N_sekam
Solver Linear 2-Persamaan Skenario B (Tanpa Minyak, ME_target = 3.100 kkal/kg):
  (1) x_J + x_D = R = 100 − x_fixed − x_ikan   (x_fixed = Lignobond 0,1% + Min10 1,0% + Pigmix 0,5%)
  (2) x_J·ME_J + x_D·ME_D + x_ikan·ME_ikan = 100 · ME_target
  ⇒ x_J = (100·ME_target − x_ikan·ME_ikan − R·ME_D) / (ME_J − ME_D)  ;  x_D = R − x_J
Nutrisi Campuran: CP = Σ_k (x_k·CP_k)/100  ;  ME = Σ_k (x_k·ME_k)/100  ;  Lys_SID = 0,85 × Σ_k (x_k·Lys_k)/100
Ekonomi: HPP_bahan = Σ_k (x_k·P_k)/100 ;  HPP_efektif = HPP_bahan / Y_ratio ;  GPM = ((P_jual − HPP_efektif)/P_jual) × 100%
```
- **Landasan Ilmiah & Rasional Rekayasa:** Pemrograman Linear Nutrisi Ternak (NRC 2012 Swine Nutrient Requirements) & Akuntansi Biaya Manufaktur: Pada Skenario B (tanpa minyak sawit mahal Rp 40.000/kg), sistem menyelesaikan persamaan neraca massa dan neraca energi metabolis (ME = 3.100 kkal/kg) secara eksak tertutup (closed-form linear algebra) untuk memperoleh proporsi optimal Jagung Kuning vs Dedak Custom. Pembagian HPP bahan oleh rasio yield aktual (HPP_efektif = HPP_bahan / Y_ratio) memasukkan biaya susut proses (process loss) sehingga Gross Profit Margin (GPM) mencerminkan profitabilitas riil pabrik.

#### CARD-09 — Sub-Kartu — Listrik, Pemadaman PLN & Kelayakan Genset
- **Metrik UI:** Total Jam Padam (jam), Rekomendasi Investasi Genset (Breakeven 9–12 jam/bulan)
- **Sumber Tabel & Kolom DB:** `pln_outages (duration_minutes, outage_date), system_config (pln_power_va, pln_23kva_target_date)`
- **Ekuivalen Formula Excel:** `=SUM(PLN_Outages!DurasiMenit)/60  &  =IF(H_padam>=9,"Evaluasi Genset","Fokus PLN 23 kVA")`
- **Persamaan Matematis:**
```text
H_padam = (Σ_m duration_minutes_m) / 60
Keputusan: Evaluasi Genset jika H_padam ≥ 9,0 jam/bulan (titik impas ekonomi 9–12 jam/bulan); selain itu fokus aktivasi PLN 23 kVA 3-fasa.
```
- **Landasan Ilmiah & Rasional Rekayasa:** Analisis Titik Impas Ekonomi Utilitas (Capital Breakeven Analysis): Membandingkan biaya kerugian produksi akibat downtime PLN terhadap biaya penyusutan + BBM genset 11 kVA; investasi genset baru layak secara finansial ketika frekuensi padam melampaui ambang impas ≥9 jam/bulan.

#### CARD-10 — Sub-Kartu — Tugas 4W1H Serah Terima
- **Metrik UI:** Jumlah Selesai / Total Tugas, Tugas Sedang Proses, Checkpoint Minggu 2
- **Sumber Tabel & Kolom DB:** `tasks_4w1h (status, phase, due_date)`
- **Ekuivalen Formula Excel:** `=COUNTIF(Tasks_4W1H!Status,"Selesai") & "/" & COUNTA(Tasks_4W1H!Status)`
- **Persamaan Matematis:**
```text
N_selesai = |{ t : status_t = "Selesai" }|  ;  N_proses = |{ t : status_t = "Proses" }|
Rasio_4W1H = (N_selesai / max(1, N_total)) × 100%
```
- **Landasan Ilmiah & Rasional Rekayasa:** Pengendalian Proyek Operasional Berbasis Milestone (4W1H Execution Tracking): Mengukur disiplin penyelesaian tindakan korektif & persiapan serah terima pabrik lintas PIC (Theo, Dion, Gabriel, Shanti, Jidon).

#### CARD-11 — Fitur Baru — Mesin Grafik Kustom (Custom Chart Builder Multi-Matriks)
- **Metrik UI:** 7 Matriks Sumber × Pilihan Sumbu-X (Dimensi/Waktu) × Multi-Variabel Sumbu-Y × 5 Fungsi Agregasi × 8 Tipe Grafik
- **Sumber Tabel & Kolom DB:** `GET /api/analytics/custom-datasets (production_logs, inventory_items, sales_transactions, machines_power, hr_profiles, formulas, tasks_4w1h)`
- **Ekuivalen Formula Excel:** `=SUMIFS(...) / =AVERAGEIFS(...) / =MAXIFS(...) / =MINIFS(...) / =COUNTIFS(...)`
- **Persamaan Matematis:**
```text
Untuk setiap kelompok g ∈ X dan variabel metrik y ∈ Y pada matriks M:
  SUM(g, y)   = Σ_{r ∈ M_g} r[y]
  AVG(g, y)   = (1 / |M_g|) × Σ_{r ∈ M_g} r[y]
  MAX(g, y)   = max_{r ∈ M_g} r[y]
  MIN(g, y)   = min_{r ∈ M_g} r[y]
  COUNT(g, y) = |M_g|
Pengelompokan Waktu (Harian / Mingguan Senin-ISO / Bulanan YYYY-MM) + Sorting (Desc/Asc/Label) + Top-N Cutoff.
```
- **Landasan Ilmiah & Rasional Rekayasa:** Aljabar Relasional OLAP (Group-By & Aggregation Operators): Mengadopsi prinsip Business Intelligence (BI) mandiri (self-service analytics) sehingga manajemen KPG dapat mengeksplorasi korelasi operasional lintas dimensi (misalnya Output vs Input per Varian, Kompetensi 6 Domain per Staf dalam Radar Chart, Tren Kas Masuk vs Biaya per Bulan, atau Saldo vs Nilai Stok Bahan Baku) serta mengekspor hasilnya langsung ke PNG berkop, PDF A4, maupun Excel (.xlsx) tanpa mengubah kode program.

## 7. Matriks Hak Akses (RBAC 8 Peran KPG) & Keamanan

| Username | Nama | Kode Role | Jabatan | Cakupan Hak Akses & Wewenang |
| :--- | :--- | :--- | :--- | :--- |
| `dion` | **Dion** | `manajer_proyek` | Manajer Proyek & Formulator | Penuh (Formula, Verifikasi/Hapus Produksi & Stok, Approval PR >2,5jt, SDM/TDU, QMS, Automasi, GDrive, Audit) |
| `pak_eng` | **Pak Marten / Pak Eng Go** | `direktur` | Direktur PT KPG | Penuh / Eskalasi Tertinggi (Approval PR >2,5jt, Verifikasi/Hapus seluruh data, K3 Emergency, Strategi & Risiko) |
| `theo` | **Theo** | `pj_pabrik` | Penanggung Jawab Pabrik (PJ) | Operasional Penuh (Approval PR <=2,5jt, Verifikasi/Hapus Produksi, Stok, Mesin/K3, SDM, 4W1H, Laporan 17:00 WIT) |
| `gabriel` | **Gabriel** | `supervisor` | Pelaksana Lapangan Senior | Operasi & QC Harian (Input & Edit/Verifikasi Produksi, Stok, Mesin/PM, K3, Log Book; tanpa hapus permanen) |
| `shanti` | **Shanti** | `keuangan` | Pengadaan & Keuangan | Komersial & Kas (Edit Penjualan, Kas, PR, Vendor, Landed Cost; baca produksi & stok) |
| `jidon` | **Jidon** | `penjualan` | Penjualan & Pemasaran | Penjualan & CRM (Input Penjualan, CRM Pelanggan Nabire, Cetak Nota/Surat Jalan; baca stok jadi) |
| `pit` | **Pit** | `operator` | Operator Pabrik Bersertifikat | Operator Mesin SOP (Input Produksi harian, SOP Air Panas, Log Padam PLN, Insiden K3, Simpan CSV; tanpa hapus/edit verifikasi) |
| `jerry` | **Jerry** | `staf_uji_coba` | Staf Lapangan (Masa Uji Coba) | Terbatas / Dampingi (Bantu catat jemur/kemas & baca SOP; dilarang mengoperasikan mesin utama sendirian tanpa supervisor) |

## 8. Spesifikasi Non-Fungsional (Non-Functional Requirements / NFR)

- **NFR-01 Kinerja & Latensi:** Waktu muat halaman utama < 2 detik pada jaringan 4G Nabire; kueri daftar produksi & analitik < 300 ms; proses *bulk update/delete* ratusan batch selesai < 500 ms dalam satu transaksi atomik SQLite.
- **NFR-02 Keamanan & Kepatuhan:** Seluruh endpoint mutasi wajib JWT Bearer; hashing PIN menggunakan algoritma kriptografi ber-salt; proteksi HTTP header via Helmet; setiap aksi penting masuk `audit_logs`.
- **NFR-03 Responsivitas & Mobile-First:** Tata letak wajib nyaman pada Desktop (1440px), Tablet, dan HP Android (360–390px) tanpa teks meluber (*overflow*) maupun tombol terpotong; dialog konfirmasi memakai modal kustom Portal (`ConfirmDialog`).
- **NFR-04 Penanganan File Besar:** Unggahan arsip ekspor WhatsApp `.zip` berukuran 468 MB – 2 GB+ wajib diekstrak secara *streaming* di browser klien sehingga ukuran *payload* ke API tetap di bawah batas 25 MB.
- **NFR-05 Integritas Data & Backup:** SQLite berjalan dalam mode WAL; volume Docker persisten (`marten_kpg_data`); backup harian terjadwal ke arsip lokal/GDrive; migrasi skema bersifat *idempotent* agar data riil tidak pernah hilang saat update versi.
- **NFR-06 Keandalan Uji Otomatis:** Minimal 30+ automated API & engine integration tests (`npm test`) harus 100% lulus sebelum kode dipush ke `main` dan di-deploy ke produksi.

## 9. Daftar Pekerjaan untuk Tim Software Engineering (*Work-Order Backlog*)

Berikut adalah daftar paket pekerjaan (*Work Orders*) terstruktur dari User/Product Owner untuk Dimi (Tim Software Engineering) — memisahkan secara tegas **fondasi yang sudah selesai di baseline v1.3** dan **pekerjaan penutupan celah (*Gap Closure*) Fase W1–W3** agar 100% selaras dengan Checklist v4 & FBD:

| ID | Sprint / Fase | Prio | Modul / Area | Deskripsi Pekerjaan Engineering | Definition of Done (Acceptance Criteria) | Est. (MD) | Status |
| :---: | :---: | :---: | :--- | :--- | :--- | :---: | :--- |
| **WO-01** | Sprint 0 (W0) | **P0** | Arsitektur & Keamanan | Setup arsitektur Monorepo (Node.js 22 Express + SQLite WAL + React 18 Vite + Docker Compose + Cloudflare Tunnel), RBAC 8 peran KPG, JWT Auth, & Audit Trail. | Server berjalan stabil di Docker (`kpg.saprapor.com`); seluruh endpoint terproteksi 401/403; 100% aksi mutasi tercatat di `audit_logs`. | 5 | **Selesai (Baseline v1.3)** |
| **WO-02** | Sprint 0 (W0) | **P0** | Log Produksi & QC | Pembersihan data Proof of Concept (PoC) & uji coba Log Produksi & QC (clean slate 0 baris) + empty-state ramah pengguna agar pabrik siap input data riil dari file Kalkulator. | Deploy ulang otomatis membersihkan data uji coba 1 kali tanpa menghapus batch riil yang diinput sesudahnya; dashboard & analitik bebas error/NaN pada kondisi 0 batch. | 1 | **Selesai (Go-Live Ready)** |
| **WO-03** | Sprint 1 (W0) | **P0** | Formulasi & Mixing | Implementasi Solver ME NRC 2012 (Skenario A/B, preset Tepung Ikan v3/v9.1, Dedak Custom 92:8), Kalkulator Reverse-Mix, & SOP Air Panas 85-95°C + Lignobond. | Paritas 100% terhadap `Kalkulator_Bahan_Pakan_KPG_v3` teruji otomatis via unit test; prefill 1-klik ke Form Catat Batch. | 5 | **Selesai (Baseline v1.3)** |
| **WO-04** | Sprint 1 (W0) | **P0** | Log Produksi & QC | Tabel Log Produksi & QC lengkap: auto-yield, kepatuhan formula ±1,5 poin, kadaluarsa +90 hr, cetak label karung, Select per baris & Select All, Simpan CSV, Simpan/Verifikasi Massal, Hapus Massal, serta modal konfirmasi kustom. | Seluruh 14 dialog browser diganti ConfirmDialog modern; bulk update & bulk delete atomik ber-RBAC; lulus QA desktop & mobile. | 4 | **Selesai (Baseline v1.3)** |
| **WO-05** | Sprint 1 (W0) | **P0** | Gudang & Bahan Baku | Ledger penerimaan bahan baku, kalkulasi stok otomatis, deteksi limiting material, days-of-cover (lead time 25 hr + safety 7 hr), & simulator target sak. | Saldo stok selalu sinkron dengan pemakaian batch & penerimaan; simulator menghitung kekurangan per bahan dan estimasi biaya belanja. | 3 | **Selesai (Baseline v1.3)** |
| **WO-06** | Sprint 2 (W1) | **P0** | Terima & Inspeksi (FBD Blok 2 & D1) | Bangun form Inspeksi Penerimaan Bahan Baku (cek visual, bau, kadar air %, no. COA/uji cepat aflatoksin, foto bukti) & Gerbang Mutu D1 (`LULUS` / `KARANTINA` / `TOLAK-RETUR`). | Bahan berstatus KARANTINA/TOLAK terkunci tidak masuk stok siap pakai; penolakan otomatis membuat draf NCR pemasok. | 4 | **Gap W1 — Siap Kerjakan** |
| **WO-07** | Sprint 2 (W1) | **P1** | Pra-Olah Bahan (FBD Blok 4) | Bangun sub-form Log Pra-Olah: pengeringan jagung (berat basah/kering, kadar air awal & akhir <=14%) dan fermentasi bahan lokal EM4 (pH, suhu, durasi). | Alarm otomatis muncul jika kadar air jagung hasil jemur masih >14%; lot pra-olah dapat ditautkan ke batch produksi. | 3 | **Gap W1 — Siap Kerjakan** |
| **WO-08** | Sprint 2 (W1) | **P0** | QC, Rework & Lab (FBD Blok 9, D2, Q) | Tambahkan alur Hold/Rework (re-pelet menautkan ke batch induk), pencatatan Fines (%), hasil uji Lab Eksternal (proksimat, aflatoksin, CV mixer <10%, PDI), dan pencatatan Sampel Pertinggal (Retained Sample) tiap lot. | Batch berstatus HOLD/REWORK tidak dapat dirilis ke penjualan; grafik tren hasil lab vs target formula & SNI tampil di modul QMS. | 5 | **Gap W1 — Siap Kerjakan** |
| **WO-09** | Sprint 3 (W0-W1) | **P0** | Mesin, Katalog & K3 | Monitoring mesin, katalog 21 mesin, manajemen daya PLN 7,7→23 kVA, jadwal PM, log padam PLN, insiden K3, dan tombol darurat STOP PRODUKSI K3. | Emergency Stop mengunci endpoint produksi; jadwal PM memberi peringatan overdue/due soon. | 4 | **Selesai (Baseline v1.3)** |
| **WO-10** | Sprint 3 (W1) | **P1** | Kalibrasi, Sparepart & Biosecurity (M & K) | Tambahkan tab Kalibrasi Alat Ukur (timbangan platform/mikro, moisture meter), Inventori Suku Cadang Kritis (die, roller, screen, hammer, V-belt), Checklist LOTO/Magnet/Saringan per shift, & Log Biosecurity ASF armada. | Peringatan jatuh tempo kalibrasi & stok minimum sparepart kritis tampil di Dashboard & Automasi; checklist LOTO & biosecurity tersimpan dengan timestamp. | 4 | **Gap W1 — Siap Kerjakan** |
| **WO-11** | Sprint 4 (W0-W1) | **P1** | Penjualan, Kas & PR | Buku kas, CRM Nabire, cetak dokumen komersial, & workflow Purchase Request (FORM_PR) berjenjang batas Rp 2,5 juta. | Routing persetujuan otomatis sesuai batas wewenang; dokumen faktur/nota siap cetak. | 3 | **Selesai (Baseline v1.3)** |
| **WO-12** | Sprint 4 (W1-W2) | **P0** | Gudang Jadi FEFO, Lot Surat Jalan & Recall (D & L) | Lengkapi Ledger Stok Barang Jadi per Kode Lot (FEFO), tautan wajib Kode Lot pada transaksi/surat jalan penjualan, serta fitur Telusur Lot End-to-End (Traceability Tree) & Simulasi Recall <=2 jam. | 1 kode lot dapat dilacak mundur ke lot bahan baku & maju ke daftar pelanggan penerima, lengkap dengan ekspor Laporan Recall. | 5 | **Gap W1/W2 — Siap Kerjakan** |
| **WO-13** | Sprint 4 (W1) | **P0** | Tracker Regulasi & Sertifikasi (Layer A / R) | Tambahkan Tracker Kepatuhan Regulasi (NIB, NPP Kementan, SNI, CPPB, SPPL, sertifikat halal/kelayakan) dengan tanggal kadaluarsa, tautan bukti GDrive, dan nomor NPP tercetak di label karung. | Dashboard menampilkan status izin (Aktif / Proses / Mendekati Kadaluarsa) dan notifikasi 60 hari sebelum habis berlaku. | 3 | **Gap W1 — Siap Kerjakan** |
| **WO-14** | Sprint 5 (W1) | **P1** | Pemberdayaan SDM & TDU | Modul SDM lengkap: CRUD staf, pemetaan peran, matriks kompetensi 6 domain, kalender kerja, Gantt Chart, Log Book berverifikasi, TDU berbobot otomatis, dan jalur kemandirian SDM OAP. | Seluruh 8 sub-fitur SDM teruji CRUD & perhitungan skor/grade TDU otomatis. | 5 | **Selesai (Baseline v1.3)** |
| **WO-15** | Sprint 5 (W1) | **P1** | Kerangka Bisnis, AI Hub & 5 Automations | Integrasi 23 folder GDrive (1.304+ file), sinkronisasi 2-arah GSheets, AI Hub WA (streaming ZIP 468 MB+ client-side + Schema-Evolving DB), Kerangka Bisnis 2027 (PoC Gompertz, Landed Cost, QMS v1.4, Risk), & 5 Background Automations. | File .zip 468 MB+ diproses tanpa HTTP 413; 5 automasi berjalan terjadwal & via CLI headless; uji otomatis 30/30 lulus. | 6 | **Selesai (Baseline v1.3)** |
| **WO-16** | Sprint 6 (W1-W2) | **P1** | Mobile Android APK & Offline Sync | Pemeliharaan paket Android APK (Capacitor/WebView), optimasi responsivitas layar HP lapangan, & antrean input offline (IndexedDB sync) saat sinyal internet Wanggar tidak stabil. | Operator tetap dapat mencatat batch & foto saat sinyal putus dan tersinkron otomatis begitu koneksi pulih. | 5 | **Parsial (APK ada; Offline Queue di W2)** |
| **WO-17** | Sprint 6 (W3) | **P3** | Ekspansi Skala >100 ton/bulan (Item Tunda) | Kesiapan integrasi fase W3 untuk 13 item berstatus Tunda: sensor suhu/aerasi Silo Jagung Curah, log Forklift, integrasi PLC/OEE otomatis, dan monitoring Dust Collector industri. | Skema API IoT/telemetry siap menerima data sensor saat kapasitas Wanggar melampaui ambang 100 ton/bulan. | 8 | **Tunda (Roadmap W3)** |

## 10. Rencana UAT, Kriteria Go-Live Data Riil & Lampiran Traceability

### 10.1 Kriteria Go-Live Data Riil Kalkulator
1. Tabel `production_logs` bersih (0 data uji coba) dan menampilkan *empty-state* siap input batch riil pertama.
2. Formulator (Dion) memverifikasi paritas harga & nutrisi bahan baku di menu **Formulasi & Mixing** terhadap file Excel `Kalkulator_Bahan_Pakan_KPG_v3`.
3. Operator (Gabriel/Pit) mencatat batch riil pertama lewat tombol **Kirim ke Log Produksi** atau **+ Catat Batch Baru**, mencetak label karung, dan memverifikasi pengurangan stok bahan baku otomatis.
4. PJ Pabrik (Theo) menguji fitur **Select per baris / Select All → Simpan Batch / Simpan CSV / Hapus Batch** serta menghasilkan **Laporan Sore 17:00 WIT**.

### 10.2 Lampiran Kelengkapan Paket Dokumen
- **Workbook Excel Master (`Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.xlsx`):** Berisi 6 sheet terintegrasi lengkap dengan **Matriks Traceability 190 Item Checklist v4** (`4_Matriks_190_Checklist`), pemetaan 14 Langkah FBD, URS, ARS, dan Work-Order Backlog berformula otomatis.
- **Dokumen Word Resmi (`Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.docx`):** Format siap tanda tangan manajemen & vendor/tim SE, menyertakan gambar `FBD_Alur_Proses_Pabrik_Pakan_MARTEN_Wanggar_v1.png` tertanam.
- **Dokumen PDF Siap Cetak (`Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.pdf`):** Versi distribusi terkendali tata letak A4 eksekutif dengan diagram FBD resolusi penuh.

---

<!-- LIVE_AUTO_SYNC_START -->
## Lampiran Sinkronisasi Otomatis Terkini (Live Snapshot ePabrik)

> **Diperbarui Otomatis:** `2026-12-13T01:59:59.105Z` | **Git Commit:** `a44198f` | **Versi Living STES:** `v2.0.10`
> **Jadwal Auto-Sync:** Minimal 2× seminggu (setiap 84 jam / 3,5 hari via `AUTO-06`) atau kapan saja via tombol **Sinkron & Update Dokumen**.

| Komponen Sistem | Kondisi Terkini (Live) |
|---|---|
| Jumlah Tabel SQLite WAL | **51 tabel aktif** |
| Background Automations | **6 agen aktif** (AUTO-01 s.d. AUTO-06) |
| Ekosistem Google Drive | **16 folder aktif + 1 arsip** (1310 file terindeks) |
| Fitur Prioritas 0, 1, 2 (W1) | **Tersinkron Penuh** (TDU Pelet, Weighed Guard >3%, Gate D1 + Auto-NCR, QC Hold/Rework/Lab SNI, FEFO & Mock Recall, Tracker Regulasi 60-hr, Pra-Olah >14%, Kalibrasi/Sparepart/LOTO/ASF, Android Offline-First Idempoten) |
| Modul Pemberdayaan SDM | **6 personel aktif** — mendukung opsi **Relevan / Tidak Relevan** per item sertifikasi pabrik & toggle global Non-Pabrik |
| Living Dissertation S3 Hub | **Aktif** (PBPM · PALM · `ASSET + STES = Abad21`, ekspor `.docx` & `.md` AI-Handoff, 1 umpan balik kajian terserap) |
| Data Operasional Terkini | 8 batch riil · 21 penerimaan Gate D1 · 11 lot FEFO · 2 uji rendam TDU |
<!-- LIVE_AUTO_SYNC_END -->
