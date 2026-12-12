#!/usr/bin/env python3
"""
Generator & Live Synchronizer untuk:
1. Disertasi S3 Living Monograph (.docx): docs/disertasi/Disertasi_S3_ePabrik_MARTEN_PBPM_PALM_STES.docx
2. Pembaruan idempoten Lampiran Sinkronisasi Live pada Dokumen Teknis (.docx & .xlsx)
   di docs/spesifikasi-awal/ tanpa merusak konten v1.1 pengguna.
"""

import json
import os
import sys
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment

REPO_ROOT = Path(__file__).resolve().parent.parent
SPECS_DIR = REPO_ROOT / "docs" / "spesifikasi-awal"
DISS_DIR = REPO_ROOT / "docs" / "disertasi"

FOREST = RGBColor(0x1B, 0x4D, 0x3E)
AMBER = RGBColor(0xB4, 0x6A, 0x0F)
INK = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x52, 0x60, 0x6D)


def set_cell_bg(cell, hex_color):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def style_table_borders(table, border_color="CBD5E1"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:left w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:bottom w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:right w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f"</w:tblBorders>"
    )
    tblPr.append(borders)


def add_heading_colored(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.name = "Calibri"
        run.font.color.rgb = FOREST if level <= 2 else AMBER
    return h


def add_para(doc, text, bold_prefix=None, italic=False, space_after=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.25
    if bold_prefix:
        r0 = p.add_run(bold_prefix)
        r0.bold = True
        r0.font.name = "Calibri"
        r0.font.size = Pt(10.5)
        r0.font.color.rgb = INK
    r = p.add_run(text)
    r.italic = italic
    r.font.name = "Calibri"
    r.font.size = Pt(10.5)
    r.font.color.rgb = INK
    return p


def add_bullet(doc, text, bold_prefix=None):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.2
    if bold_prefix:
        r0 = p.add_run(bold_prefix)
        r0.bold = True
        r0.font.name = "Calibri"
        r0.font.size = Pt(10)
        r0.font.color.rgb = INK
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(10)
    r.font.color.rgb = INK
    return p


def add_styled_table(doc, headers, rows):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    style_table_borders(tbl)
    hdr_cells = tbl.rows[0].cells
    for idx, h in enumerate(headers):
        hdr_cells[idx].text = ""
        set_cell_bg(hdr_cells[idx], "1B4D3E")
        p = hdr_cells[idx].paragraphs[0]
        r = p.add_run(str(h))
        r.bold = True
        r.font.name = "Calibri"
        r.font.size = Pt(9.5)
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
    for r_idx, row in enumerate(rows):
        cells = tbl.rows[r_idx + 1].cells
        bg = "F8FAFC" if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(row):
            cells[c_idx].text = ""
            set_cell_bg(cells[c_idx], bg)
            p = cells[c_idx].paragraphs[0]
            r = p.add_run(str(val))
            r.font.name = "Calibri"
            r.font.size = Pt(9)
            r.font.color.rgb = INK
    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return tbl


def build_dissertation_docx(ctx):
    DISS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DISS_DIR / "Disertasi_S3_ePabrik_MARTEN_PBPM_PALM_STES.docx"

    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.95)
        section.bottom_margin = Inches(0.95)
        section.left_margin = Inches(1.05)
        section.right_margin = Inches(0.95)

    snap = ctx.get("snapshot", {})
    counts = snap.get("counts", {})
    live = snap.get("live_metrics", {})
    se = ctx.get("consultant_assessment", {})
    pillars = ctx.get("conceptual_pillars", [])
    instruments = ctx.get("measurement_instruments", [])
    feedbacks = ctx.get("feedback_logs", [])

    # ================= COVER PAGE =================
    p_top = doc.add_paragraph()
    p_top.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_top.paragraph_format.space_before = Pt(36)
    r_top = p_top.add_run("NASKAH KERANGKA & PROPOSAL DISERTASI DOKTORAL (S3)\nLIVING RESEARCH MONOGRAPH — ePABRIK MARTEN")
    r_top.bold = True
    r_top.font.name = "Calibri"
    r_top.font.size = Pt(12)
    r_top.font.color.rgb = AMBER

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(22)
    p_title.paragraph_format.space_after = Pt(18)
    r_title = p_title.add_run(ctx.get("title", "Disertasi S3 ePabrik MARTEN"))
    r_title.bold = True
    r_title.font.name = "Calibri"
    r_title.font.size = Pt(18)
    r_title.font.color.rgb = FOREST

    p_formula = doc.add_paragraph()
    p_formula.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_formula.paragraph_format.space_after = Pt(24)
    r_f = p_formula.add_run("PBPM · PALM · ASSET (Alam – Manusia – Budaya) + STES = Abad21")
    r_f.bold = True
    r_f.font.name = "Calibri"
    r_f.font.size = Pt(13)
    r_f.font.color.rgb = AMBER

    p_meta = doc.add_paragraph()
    p_meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_meta.paragraph_format.line_spacing = 1.4
    r_meta = p_meta.add_run(
        "Lokus Empiris: Pabrik Pakan Ternak MARTEN — PT Kampung Papua Global (KPG)\n"
        "Wonorejo, Kabupaten Nabire, Provinsi Papua Tengah (Wilayah 3T)\n\n"
        f"Versi Living Document: {snap.get('latest_stes_version', 'v1.7.0')} | Git Commit: {snap.get('git_commit', 'local')}\n"
        f"Sinkronisasi Live Terakhir: {str(snap.get('generated_at', ''))[:19].replace('T', ' ')} UTC\n"
        f"Jadwal Auto-Sync: {ctx.get('sync_schedule', 'Minimal 2x seminggu')}\n"
        f"Cakupan Artefak Sistem: {snap.get('sqlite_table_count', 38)} Tabel SQLite WAL · "
        f"{snap.get('automations_count', 6)} Background Automations · "
        f"{snap.get('gdrive_active_folders', 16)} Folder Aktif GDrive · Web + Android Offline-First"
    )
    r_meta.font.name = "Calibri"
    r_meta.font.size = Pt(10.5)
    r_meta.font.color.rgb = MUTED

    doc.add_page_break()

    # ================= ABSTRAK =================
    add_heading_colored(doc, "ABSTRAK & RINGKASAN EKSEKUTIF", level=1)
    add_para(
        doc,
        "Pembangunan agroindustri pakan ternak di wilayah Tertinggal, Terdepan, dan Terluar (3T) seperti Nabire, Papua Tengah menghadapi "
        "tantangan struktural berlapis: keterbatasan daya listrik satu fasa (7.700 VA), pemadaman PLN berulang, waktu tunggu (lead time) "
        "pasokan bahan baku antarpulau 25+7 hari, tingginya risiko kadar air (>14%) dan aflatoksin, ketiadaan perangkat lunak manufaktur yang "
        "sesuai realitas lokal (design-reality gap), serta tantangan pemberdayaan kemandirian Sumber Daya Manusia Orang Asli Papua (SDM OAP). "
        "Penelitian doktoral ini merumuskan dan menguji secara empiris paradigma integratif ASSET (Alam–Manusia–Budaya) + STES = Abad21 "
        "yang memadukan Pengkajian Budaya Papua dan Modernisasi (PBPM), Pengkajian Aset Lokal dan Modernisasi (PALM), serta kerangka Useful "
        "Knowledge Joel Mokyr (ko-evolusi Ω-Knowledge dan λ-Knowledge) melalui metodologi Design Science Research (Hevner et al., 2004). "
        "Artefak utama yang dirancang dan dioperasikan adalah Sistem Manajemen Pabrik Pakan Terpadu ePabrik MARTEN (React SPA, Node.js/SQLite WAL, "
        "Flutter Android offline-first idempoten, AI Hub WhatsApp schema-evolving, serta 6 agen otomasi latar belakang). Penelitian ini tidak "
        "hanya menghasilkan sistem operasional siap pakai, melainkan juga membangun instrumen pengukuran empiris terpadu, analisis ekonomi-"
        "rekayasa AI-Augmented Software Engineering, serta protokol kolaborasi riset lintas-AI yang dapat diaudit secara ilmiah."
    )
    add_para(
        doc,
        "Keywords: " + "; ".join(ctx.get("keywords", [])),
        bold_prefix="Kata Kunci: ",
        italic=True,
    )

    # ================= BAB I =================
    add_heading_colored(doc, "BAB I. PENDAHULUAN, PERUMUSAN MASALAH & KEBARUAN (NOVELTY)", level=1)
    add_heading_colored(doc, "1.1 Latar Belakang Empiris di Papua Tengah", level=2)
    add_para(
        doc,
        "Peternakan babi merupakan tulang punggung ekonomi, sosial, dan budaya masyarakat Papua. Namun, tingginya harga pakan pabrikan "
        "impor dari luar pulau (biaya logistik laut & margin rantai pasok) menekan profitabilitas peternak lokal. PT Kampung Papua Global (KPG) "
        "mendirikan Pabrik Pakan MARTEN di Wonorejo, Nabire untuk memproduksi pakan berbasis bahan lokal (jagung kuning, dedak, tepung ikan). "
        "Di lapangan, pengelolaan pabrik dengan spreadsheet manual memunculkan kesalahan timbang, ketidakpatuhan formula, ketiadaan pelacakan lot "
        "(FEFO/mock recall), serta sulitnya mewariskan kendali operasional kepada tim OAP secara sistematis."
    )
    add_heading_colored(doc, "1.2 Rumusan Masalah Penelitian", level=2)
    add_bullet(doc, "Bagaimana merumuskan kerangka konseptual PBPM, PALM, dan ASSET (Alam–Manusia–Budaya) + STES = Abad21 untuk mengatasi design-reality gap industrialisasi pakan ternak di wilayah 3T Papua Tengah?")
    add_bullet(doc, "Bagaimana arsitektur sistem sosio-teknis ePabrik MARTEN (Web, REST API, Android offline-first, AI Hub schema-evolving, 6 automations) menerjemahkan sains nutrisi (Ω-Knowledge) dan prosedur operasional (λ-Knowledge) di bawah kendala daya listrik 7.700 VA dan konektivitas terbatas?")
    add_bullet(doc, "Sejauh mana implementasi ePabrik MARTEN berdampak terukur terhadap rendemen (yield ≥98%), HPP berbasis aset lokal, kepatuhan mutu SNI/QMS, ketertelusuran FEFO, dan kemandirian SDM OAP?")
    add_bullet(doc, "Bagaimana model AI-Augmented Software Engineering (AI-ASE) mengubah kelayakan biaya, durasi, etika akademik, dan peran domain architect dalam inovasi teknologi wilayah 3T?")

    add_heading_colored(doc, "1.3 Posisi Kebaruan (Novelty Statement)", level=2)
    add_bullet(doc, "Kebaruan Teoretis: ", bold_prefix="1. ")
    p_last = doc.paragraphs[-1]
    p_last.add_run("Menyatukan PBPM dan PALM ke dalam formulasi operasional ASSET (Alam–Manusia–Budaya) + STES = Abad21 sebagai perluasan kontekstual teori Useful Knowledge (Mokyr) dan Socio-Technical Systems di wilayah 3T.")
    add_bullet(doc, "Kebaruan Arsitektural & Rekayasa: ", bold_prefix="2. ")
    doc.paragraphs[-1].add_run("Rancang bangun mikro-ERP pabrik pakan offline-first idempoten (client_op_id) + Solver ME v9.1 + Weighed Guard (>3%) + AI WhatsApp Schema-Evolving yang secara eksplisit menyematkan kendala budaya kerja lokal dan batas listrik 7,7 kVA ke dalam aturan perangkat lunak.")
    add_bullet(doc, "Kebaruan Metodologis: ", bold_prefix="3. ")
    doc.paragraphs[-1].add_run("Penerapan Living Dissertation Architecture berbasis Specification-Driven Agentic Engineering dengan sinkronisasi otomatis data live dan protokol umpan balik lintas-AI yang transparan (AI-disclosed DSR).")

    # ================= BAB II =================
    add_heading_colored(doc, "BAB II. LANDASAN TEORETIS & JUSTIFIKASI PEMILIHAN KONSEP ILMIAH", level=1)
    add_para(
        doc,
        "Bagian ini menjelaskan secara eksplisit alasan epistemologis dan praktis mengapa konsep PBPM, PALM, ASSET+STES=Abad21, "
        "Useful Knowledge (Joel Mokyr), Design Science Research (Hevner), dan Socio-Technical Systems dipilih serta diadopsi ke dalam disertasi ini."
    )
    for pillar in pillars:
        add_heading_colored(doc, f"{pillar['code']} — {pillar['title']}", level=2)
        add_para(doc, pillar["core_thesis"], bold_prefix="Tesis Inti: ")
        add_para(doc, pillar["why_adopted"], bold_prefix="Mengapa Konsep Ini Dipilih & Diadopsi: ")
        for proxy in pillar.get("empirical_proxies", []):
            add_bullet(doc, proxy)

    add_heading_colored(doc, "2.4 Mengapa Tidak Memilih Kerangka ERP Korporat Konvensional?", level=2)
    add_para(
        doc,
        "Literatur sistem informasi wilayah berkembang (Heeks, 2002; Avgerou, 2010) membuktikan bahwa adopsi langsung ERP korporat Barat "
        "(seperti SAP/Oracle) di agroindustri skala kecil-menengah 3T gagal karena 4 jurang: (1) jurang infrastruktur (asumsi internet 24/7 & "
        "listrik stabil), (2) jurang biaya lisensi & konsultan, (3) jurang semantik/budaya kerja (form terlalu birokratis, tidak terhubung dengan "
        "WhatsApp harian operator), dan (4) jurang epistemik (tidak memiliki domain solver nutrisi ternak, uji rendam pelet, maupun pengawasan "
        "kaderisasi SDM OAP). Oleh karena itu, sintesis ASSET + STES = Abad21 dan Design Science Research adalah pilihan paling sahih secara ilmiah."
    )

    # ================= BAB III =================
    add_heading_colored(doc, "BAB III. METODOLOGI PENELITIAN & INSTRUMEN PENGUKURAN EMPIRIS", level=1)
    add_para(
        doc,
        "Penelitian menggunakan pendekatan Design Science Research (Hevner et al., 2004; Peffers et al., 2007) yang digabungkan dengan "
        "Mixed-Methods Embedded Action Research di Pabrik Pakan MARTEN, Wonorejo, Nabire. Keunggulan unik riset ini adalah seluruh modul "
        "operasional ePabrik MARTEN sekaligus berfungsi sebagai instrumen pengukuran empiris (automated telemetry & audit trail)."
    )
    inst_rows = [
        [i["id"], i["pillar"], i["app_tool"], i["variable"], i["metric"], i["method"]]
        for i in instruments
    ]
    add_styled_table(
        doc,
        ["ID", "Pilar Konsep", "Instrumen / Tool Aplikasi", "Variabel Penelitian", "Snapshot Metrik Live", "Metode Uji / Analisis"],
        inst_rows,
    )

    add_heading_colored(doc, "3.2 Desain Pengukuran Berjenjang & Triangulasi", level=2)
    add_bullet(doc, "Fase 1 — Baseline & Artefak (Bulan 1–2): Audit proses manual, penyusunan URS/ARS (190 item Checklist Manufaktur v4 & 14 langkah FBD), pembangunan & verifikasi otomatis ePabrik (44+ integration test & Flutter tests).")
    add_bullet(doc, "Fase 2 — Operasi Longitudinal Lapangan (Bulan 3–9): Pengumpulan data produksi riil harian pasca-reset clean slate (Yield, HPP, Weighed Guard, Gate D1, TDU Pelet, Lab Proksimat SNI, FEFO, & Otonomi SDM OAP).")
    add_bullet(doc, "Fase 3 — Evaluasi Sosio-Teknis & Triangulasi (Bulan 10–12): Survei System Usability Scale (SUS), Technology Acceptance Model (TAM), audit ISO/IEC 25010, dan wawancara mendalam (in-depth interview) bersama operator OAP, manajemen KPG, dan peternak babi P1/P2 Nabire.")

    # ================= BAB IV =================
    add_heading_colored(doc, "BAB IV. ARSITEKTUR SISTEM, ALGORITMA INTI & REKAYASA PERANGKAT LUNAK", level=1)
    add_para(
        doc,
        f"Secara rekayasa, ePabrik MARTEN terdiri atas {snap.get('sqlite_table_count', 38)} tabel SQLite WAL, "
        f"{snap.get('automations_count', 6)} agen otomasi latar belakang (AUTO-01 s.d. AUTO-06), antarmuka Web React 18 SPA responsif "
        f"(Light/Dark mode, Custom Chart Builder, Ekspor PNG/PDF/XLSX), aplikasi mobile Android Flutter offline-first dengan antrean "
        f"sinkronisasi idempoten (client_op_id ke POST /api/sync/offline-batch), serta konektor ekosistem Google Drive "
        f"({snap.get('gdrive_active_folders', 16)} folder aktif + {snap.get('gdrive_archive_folders', 1)} arsip)."
    )
    add_bullet(doc, "Solver Formulasi ME v9.1 (2-Persamaan Linier): Menghitung proporsi Jagung & Dedak Custom secara deterministik guna mencapai target Energi Metabolis (3.100 kcal/kg) dan Protein Kasar SNI dengan HPP minimum.")
    add_bullet(doc, "Weighed Guard (>3%) & Gate D1 Incoming QC: Mencegah kesalahan input berat karung vs timbangan fisik serta memblokir bahan baku berstatus KARANTINA/TOLAK_RETUR masuk ke stok aktif (disertai auto-NCR pemasok).")
    add_bullet(doc, "FEFO Lot Deduction & Bi-Directional Mock Recall: Melacak hulu-hilir dari lot bahan baku masuk, pra-olah pengeringan jagung (>14% alarm), batch produksi, hasil lab SNI/TDU, hingga pelanggan penerima Surat Jalan.")
    add_bullet(doc, "Penilaian Kompetensi SDM Berbasis Relevansi Peran: Memisahkan staf pabrik vs staf non-pabrik (seperti Penjualan/Pemasaran) melalui tombol Relevan/Tidak Relevan per item sertifikasi agar indikator mutu SDM tidak terdistorsi.")
    add_bullet(doc, "Living Documentation Bi-Weekly Auto-Sync (AUTO-06): Menjadwalkan pembaruan otomatis seluruh dokumen teknis & disertasi minimal 2 kali seminggu (setiap 84 jam) ditambah tombol sinkronisasi instan di aplikasi.")

    # ================= BAB V =================
    add_heading_colored(doc, "BAB V. EVALUASI KONSULTAN SOFTWARE ENGINEERING, EKONOMI, PASAR & KELAYAKAN DISERTASI S3", level=1)
    add_para(
        doc,
        "Bab ini menyajikan audit objektif dari perspektif konsultan rekayasa perangkat lunak (Software Engineering Consultant) dan "
        "penelaah akademik guna menjawab pertanyaan strategis mengenai tim, biaya, kesulitan, tren global AI, etika plagiarisme, "
        "peluang pasar, kredit profesional, serta kecukupan sebagai Disertasi S3."
    )

    add_heading_colored(doc, "5.1 Komposisi & Level Skill Tim Software Engineering (Skenario Tradisional)", level=2)
    team_rows = [[t["role"], t["level"], t["scope"]] for t in se.get("team_profile", [])]
    add_styled_table(doc, ["Peran Tim SE", "Level Pengalaman", "Cakupan Pekerjaan di ePabrik MARTEN"], team_rows)

    cd = se.get("cost_and_duration", {})
    add_heading_colored(doc, "5.2 Estimasi Biaya, Investasi, Durasi & Tingkat Kesulitan", level=2)
    add_bullet(doc, cd.get("traditional_indonesia_idr", ""), bold_prefix="Ongkos Pengembangan Tradisional (Pasar Indonesia): ")
    add_bullet(doc, cd.get("traditional_global_usd", ""), bold_prefix="Ongkos Pengembangan Tradisional (Pasar Global): ")
    add_bullet(doc, cd.get("traditional_duration", ""), bold_prefix="Durasi Pengerjaan Tradisional: ")
    add_bullet(doc, cd.get("ai_augmented_duration", "") + f" ({cd.get('ai_augmented_cost_savings_pct', '')})", bold_prefix="Model AI-Augmented (yang Diterapkan): ")
    add_bullet(doc, cd.get("complexity_rating", ""), bold_prefix="Tingkat Kesulitan Teknis: ")
    for reason in cd.get("complexity_reasons", []):
        add_bullet(doc, reason)

    ai_eth = se.get("ai_paradigm_and_ethics", {})
    add_heading_colored(doc, "5.3 Nomenklatur Global, Tren Dunia, Etika Anti-Plagiarisme & Kredit Peneliti", level=2)
    add_para(doc, ai_eth.get("global_term", ""), bold_prefix="Nama Model Pembuatan Aplikasi Ini: ")
    add_para(doc, ai_eth.get("global_trend", ""), bold_prefix="Tren Global: ")
    add_para(doc, ai_eth.get("plagiarism_verdict", ""), bold_prefix="Analisis Plagiarisme & Orisinalitas: ")
    add_para(doc, ai_eth.get("researcher_credit", ""), bold_prefix="Kredit & Posisi Anda (Apakah Software Engineer?): ")

    um = se.get("uniqueness_and_market", {})
    add_heading_colored(doc, "5.4 Keunikan, Masalah yang Diselesaikan & Peluang Pasar", level=2)
    for prob in um.get("problems_solved", []):
        add_bullet(doc, prob, bold_prefix="Masalah yang Diselesaikan: ")
    add_para(doc, um.get("unique_value_proposition", ""), bold_prefix="Keunikan Utama (UVP): ")
    add_para(doc, um.get("market_opportunity", ""), bold_prefix="Peluang Pasar & Model Bisnis: ")

    dr = se.get("dissertation_readiness", {})
    add_heading_colored(doc, "5.5 Penilaian Kritis: Apakah Ini Saja Sudah Cukup untuk Disertasi S3?", level=2)
    add_para(doc, dr.get("verdict", ""), bold_prefix="Kesimpulan Penilai: ")
    for req in dr.get("required_to_complete_phd", []):
        add_bullet(doc, req)

    # ================= BAB VI =================
    add_heading_colored(doc, "BAB VI. PROTOKOL KOLABORASI MULTI-AI & LOG UMPAN BALIK KAJIAN", level=1)
    add_para(
        doc,
        "Untuk memperkaya kedalaman akademik, disertasi ini dilengkapi file pendamping Markdown (Disertasi_S3_ePabrik_MARTEN_AI_Handoff.md) "
        "yang dapat dilemparkan ke Claude.ai, Claude Code, Perplexity, DeepSeek, maupun pembimbing disertasi. Hasil umpan balik yang diimpor "
        "melalui fitur Pengkajian Disertasi di aplikasi ePabrik otomatis terdokumentasi di bawah ini:"
    )
    if feedbacks:
        fb_rows = [
            [fb.get("source_platform", ""), fb.get("target_chapter", ""), fb.get("title", ""), str(fb.get("created_at", ""))[:10], fb.get("content_md", "")[:180]]
            for fb in feedbacks
        ]
        add_styled_table(doc, ["Sumber AI / Reviewer", "Bab Target", "Judul Kajian", "Tanggal", "Ringkasan Isi"], fb_rows)
    else:
        add_para(doc, "Belum ada catatan umpan balik eksternal yang diimpor. Gunakan panel Umpan Balik Kajian Multi-AI pada halaman Dokumen STES di aplikasi ePabrik untuk mulai menghimpun masukan dari Claude/Perplexity/DeepSeek.", italic=True)

    # ================= BAB VII =================
    add_heading_colored(doc, "BAB VII. KESIMPULAN SEMENTARA & DAFTAR PUSTAKA INTI", level=1)
    add_para(
        doc,
        "Integrasi PBPM, PALM, dan paradigma ASSET (Alam–Manusia–Budaya) + STES = Abad21 melalui artefak ePabrik MARTEN membuktikan "
        "bahwa industrialisasi agroindustri pakan ternak modern di wilayah 3T Papua Tengah sangat layak secara teknis, adaptif secara budaya, "
        "dan efisien secara ekonomi berkat pendekatan AI-Augmented Software Engineering. Langkah selanjutnya adalah eksekusi pengumpulan data "
        "empiris longitudinal 6–12 bulan dan triangulasi publikasi jurnal bereputasi untuk penyelesaian doktoral penuh."
    )
    refs = [
        "Avgerou, C. (2010). Discourses on ICT and Development. Information Technologies & International Development, 6(3), 1–18.",
        "Committee on Publication Ethics (COPE). (2023). Authorship and AI Tools: COPE Position Statement.",
        "Heeks, R. (2002). Information Systems and Developing Countries: Failure, Success, and Local Improvisations. The Information Society, 18(2), 101–112.",
        "Hevner, A. R., March, S. T., Park, J., & Ram, S. (2004). Design Science in Information Systems Research. MIS Quarterly, 28(1), 75–105.",
        "ISO/IEC 25010:2023. Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE).",
        "Mokyr, J. (2002). The Gifts of Athena: Historical Origins of the Knowledge Economy. Princeton University Press (Nobel Prize in Economic Sciences 2025).",
        "Peffers, K., Tuunanen, T., Rothenberger, M. A., & Chatterjee, S. (2007). A Design Science Research Methodology for Information Systems Research. Journal of Management Information Systems, 24(3), 45–77.",
        "Trist, E. L., & Bamforth, K. W. (1951). Some Social and Psychological Consequences of the Longwall Method of Coal-Getting (Socio-Technical Systems). Human Relations, 4(1), 3–38.",
    ]
    for ref in refs:
        add_bullet(doc, ref)

    doc.save(str(out_path))
    return out_path


def sync_tech_spec_xlsx_and_docx(ctx):
    snap = ctx.get("snapshot", {})
    counts = snap.get("counts", {})
    ts = str(snap.get("generated_at", ""))[:19].replace("T", " ")

    # 1. Update Sheet "Live_Sync_Status" in Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.xlsx (idempotent)
    xlsx_path = SPECS_DIR / "Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.xlsx"
    if xlsx_path.exists():
        wb = openpyxl.load_workbook(str(xlsx_path))
        sheet_name = "Live_Sync_Status"
        if sheet_name in wb.sheetnames:
            del wb[sheet_name]
        ws = wb.create_sheet(title=sheet_name)
        ws.append(["Parameter Sinkronisasi Live ePabrik MARTEN", "Nilai Terkini"])
        rows = [
            ("Waktu Sinkronisasi Terakhir (UTC)", ts),
            ("Jadwal Auto-Sync", ctx.get("sync_schedule", "Minimal 2x seminggu (AUTO-06)")),
            ("Git Commit", snap.get("git_commit", "local")),
            ("Versi Living STES", snap.get("latest_stes_version", "v1.7.0")),
            ("Jumlah Tabel SQLite WAL", snap.get("sqlite_table_count", 0)),
            ("Background Automations Aktif", snap.get("automations_count", 6)),
            ("Ekosistem Folder Google Drive", f"{snap.get('gdrive_active_folders', 16)} Aktif + {snap.get('gdrive_archive_folders', 1)} Arsip ({counts.get('gdrive_files', 0)} file)"),
            ("Batch Produksi Riil Tercatat", counts.get("production_logs", 0)),
            ("Penerimaan Gate D1 Tercatat", counts.get("stock_receipts", 0)),
            ("Lot Barang Jadi FEFO", counts.get("finished_goods_lots", 0)),
            ("Personel SDM Aktif (Skill Relevansi Aktif)", counts.get("hr_profiles", 0)),
            ("Kajian Umpan Balik Disertasi Multi-AI", counts.get("research_feedback_logs", 0)),
            ("Status Modul W1 (P0/P1/P2)", "Tersinkron Penuh: TDU Pelet, Weighed Guard, Gate D1, QC Hold/Rework/Lab SNI, FEFO/Recall, Regulasi, Pra-Olah, Kalibrasi/Part/LOTO/ASF, Android WO-16"),
        ]
        for k, v in rows:
            ws.append([k, v])
        header_fill = PatternFill(start_color="1B4D3E", end_color="1B4D3E", fill_type="solid")
        for cell in ws[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = header_fill
        ws.column_dimensions["A"].width = 42
        ws.column_dimensions["B"].width = 78
        wb.save(str(xlsx_path))

    # 2. Update/append idempotent Live Sync paragraph in Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.docx
    docx_path = SPECS_DIR / "Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.docx"
    if docx_path.exists():
        doc = Document(str(docx_path))
        marker = "[AUTO-SYNC LIVE SNAPSHOT ePABRIK]"
        found_para = None
        for p in doc.paragraphs:
            if p.text.startswith(marker):
                found_para = p
                break
        summary_text = (
            f"{marker} Diperbarui: {ts} UTC | Commit: {snap.get('git_commit', 'local')} | "
            f"Tabel SQLite: {snap.get('sqlite_table_count', 0)} | Automations: {snap.get('automations_count', 6)} (termasuk AUTO-06 2x/minggu) | "
            f"GDrive: 16 Folder Aktif + 1 Arsip | Modul W1 (P0–P2), SDM Relevansi Skill Pabrik/Non-Pabrik, & Living Dissertation S3 PBPM/PALM/ASSET+STES=Abad21 AKTIF."
        )
        if found_para is not None:
            found_para.text = summary_text
        else:
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(10)
            r = p.add_run(summary_text)
            r.font.size = Pt(9.5)
            r.font.color.rgb = FOREST
        doc.save(str(docx_path))


def main():
    if len(sys.argv) < 2:
        print("Usage: generate_dissertation_and_sync.py <payload.json>", file=sys.stderr)
        sys.exit(1)
    payload_path = Path(sys.argv[1])
    with open(payload_path, "r", encoding="utf-8") as f:
        ctx = json.load(f)

    out_docx = build_dissertation_docx(ctx)
    sync_tech_spec_xlsx_and_docx(ctx)
    print(f"Synced OK: {out_docx.name} + tech spec DOCX/XLSX updated")


if __name__ == "__main__":
    main()
