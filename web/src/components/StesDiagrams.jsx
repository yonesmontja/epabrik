import React from 'react';

const SVG_BASE = {
  width: '100%',
  height: 'auto',
  display: 'block',
  background: '#fcfbf8',
  borderRadius: 10,
  border: '1px solid #e5dfd3',
};

export function SystemArchitectureDiagram() {
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox="0 0 920 390" style={SVG_BASE} role="img" aria-label="Diagram Arsitektur Sistem Multi-Tier MARTEN KPG">
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#173b2d" />
          </marker>
          <marker id="arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#c67a19" />
          </marker>
        </defs>

        <text x="20" y="28" fontSize="13" fontWeight="800" fill="#173b2d">
          Gambar 1.1 — Arsitektur Sistem Multi-Tier & Deployment (C4 Container Model · IEEE 42010)
        </text>

        {/* Tier 1: Client Layer */}
        <rect x="20" y="48" width="215" height="320" rx="12" fill="#f3f7f4" stroke="#173b2d" strokeWidth="1.4" strokeDasharray="5 3" />
        <text x="34" y="70" fontSize="11" fontWeight="800" fill="#173b2d">1. PRESENTATION TIER</text>

        <rect x="34" y="84" width="187" height="106" rx="9" fill="#ffffff" stroke="#173b2d" strokeWidth="1.5" />
        <text x="46" y="106" fontSize="12" fontWeight="800" fill="#173b2d">Web SPA (React 18 + Vite)</text>
        <text x="46" y="124" fontSize="10" fill="#4c5a53">• 8 Modul Operasional & STES</text>
        <text x="46" y="140" fontSize="10" fill="#4c5a53">• SVG Charts & Lightbox Katalog</text>
        <text x="46" y="156" fontSize="10" fill="#4c5a53">• Auth Role-Based (8 Tim KPG)</text>
        <text x="46" y="172" fontSize="10" fill="#4c5a53">• Ekspor CSV / Markdown / PDF</text>

        <rect x="34" y="206" width="187" height="146" rx="9" fill="#ffffff" stroke="#c67a19" strokeWidth="1.5" />
        <text x="46" y="228" fontSize="12" fontWeight="800" fill="#9a5c0d">Android Native (Flutter 3.50)</text>
        <text x="46" y="246" fontSize="10" fill="#4c5a53">• Arsitektur Offline-First</text>
        <text x="46" y="262" fontSize="10" fill="#4c5a53">• Local Dart ME Solver Engine</text>
        <text x="46" y="278" fontSize="10" fill="#4c5a53">• SharedPreferences Persistence</text>
        <text x="46" y="294" fontSize="10" fill="#4c5a53">• Timer Pemeraman 15–20 mnt</text>
        <text x="46" y="310" fontSize="10" fill="#4c5a53">• WA 17:00 & K3 Emergency Lock</text>
        <text x="46" y="328" fontSize="9.5" fontWeight="700" fill="#b4690e">com.kpg.marten_kpg_android</text>

        {/* Tier 2: Docker Unified Server */}
        <rect x="275" y="48" width="365" height="320" rx="12" fill="#ffffff" stroke="#173b2d" strokeWidth="2" />
        <rect x="275" y="48" width="365" height="32" rx="10" fill="#173b2d" />
        <text x="290" y="69" fontSize="11.5" fontWeight="800" fill="#ffffff">
          2. UNIFIED SERVER (Docker · Node.js 22 + Express · Port 4000)
        </text>

        <rect x="292" y="94" width="331" height="44" rx="8" fill="#fdf3e2" stroke="#c67a19" strokeWidth="1.2" />
        <text x="304" y="113" fontSize="11" fontWeight="800" fill="#1a241f">API Gateway, Security & Middleware</text>
        <text x="304" y="129" fontSize="10" fill="#4c5a53">Helmet · CORS · HMAC-SHA256 Token · scrypt PIN · K3 Lock (HTTP 423)</text>

        <rect x="292" y="150" width="158" height="92" rx="8" fill="#f7f5f0" stroke="#cfc6b5" />
        <text x="302" y="168" fontSize="11" fontWeight="800" fill="#173b2d">Domain Engines</text>
        <text x="302" y="185" fontSize="9.5" fill="#4c5a53">• formulaEngine.js (ME)</text>
        <text x="302" y="200" fontSize="9.5" fill="#4c5a53">• analyticsService.js</text>
        <text x="302" y="215" fontSize="9.5" fill="#4c5a53">• stesService.js (Living)</text>
        <text x="302" y="230" fontSize="9.5" fill="#4c5a53">• WA 17:00 Generator</text>

        <rect x="462" y="150" width="161" height="92" rx="8" fill="#f7f5f0" stroke="#cfc6b5" />
        <text x="472" y="168" fontSize="11" fontWeight="800" fill="#1f5c7a">Integration Engine</text>
        <text x="472" y="185" fontSize="9.5" fill="#4c5a53">• googleConnector.js</text>
        <text x="472" y="200" fontSize="9.5" fill="#4c5a53">• 4-Tier Adaptive Sync:</text>
        <text x="472" y="215" fontSize="9.5" fill="#4c5a53">  Apps Script / API v3</text>
        <text x="472" y="230" fontSize="9.5" fill="#4c5a53">  CLI / HTTPS CSV Upload</text>

        <rect x="292" y="256" width="331" height="96" rx="8" fill="#e7f0eb" stroke="#173b2d" strokeWidth="1.4" />
        <text x="304" y="276" fontSize="11.5" fontWeight="800" fill="#173b2d">3. PERSISTENCE TIER — SQLite 3 (WAL Mode)</text>
        <text x="304" y="294" fontSize="10" fill="#1a241f">16 Tabel Ternormalisasi · Volume Persisten Docker (marten_kpg_data)</text>
        <text x="304" y="311" fontSize="9.5" fill="#4c5a53">production_logs · raw_materials · stock_receipts · sales_transactions · machines</text>
        <text x="304" y="326" fontSize="9.5" fill="#4c5a53">machine_catalog · pln_outages · safety_incidents · tasks_4w1h · gdrive_files · stes_revisions</text>
        <text x="304" y="342" fontSize="9.5" fill="#1f6f4a" fontWeight="700">Zero-External-DB Footprint (Ideal untuk Infrastruktur Pabrik 3T Nabire)</text>

        {/* Tier 3: External Ecosystem */}
        <rect x="680" y="48" width="220" height="320" rx="12" fill="#f5f8fb" stroke="#1f5c7a" strokeWidth="1.4" strokeDasharray="5 3" />
        <text x="694" y="70" fontSize="11" fontWeight="800" fill="#1f5c7a">4. EXTERNAL ECOSYSTEM</text>

        <rect x="694" y="86" width="192" height="90" rx="9" fill="#ffffff" stroke="#1f5c7a" strokeWidth="1.4" />
        <text x="706" y="106" fontSize="11.5" fontWeight="800" fill="#1f5c7a">Google Drive Folder</text>
        <text x="706" y="123" fontSize="9.5" fill="#4c5a53">03_Pabrik_Pakan (107 file)</text>
        <text x="706" y="139" fontSize="9.5" fill="#4c5a53">ID: 1JbNJhKEt2zoOyH...</text>
        <text x="706" y="155" fontSize="9.5" fill="#4c5a53">Layout, SOP, Penawaran Mesin</text>

        <rect x="694" y="190" width="192" height="82" rx="9" fill="#ffffff" stroke="#1f6f4a" strokeWidth="1.4" />
        <text x="706" y="210" fontSize="11.5" fontWeight="800" fill="#1f6f4a">Google Sheets KPG</text>
        <text x="706" y="227" fontSize="9.5" fill="#4c5a53">• Kalkulator_Bahan_Pakan_v3</text>
        <text x="706" y="242" fontSize="9.5" fill="#4c5a53">• Laporan penjualan Pakan</text>
        <text x="706" y="257" fontSize="9.5" fill="#4c5a53">• 4W1H Serah Terima Theo</text>

        <rect x="694" y="286" width="192" height="66" rx="9" fill="#ffffff" stroke="#c67a19" strokeWidth="1.4" />
        <text x="706" y="306" fontSize="11.5" fontWeight="800" fill="#9a5c0d">WhatsApp & GitHub CI</text>
        <text x="706" y="323" fontSize="9.5" fill="#4c5a53">• Laporan 17:00 WIT (Dion/Pak Eng)</text>
        <text x="706" y="338" fontSize="9.5" fill="#4c5a53">• Repo: yonesmontja/epabrik</text>

        {/* Arrows */}
        <line x1="221" y1="135" x2="273" y2="135" stroke="#173b2d" strokeWidth="1.8" markerEnd="url(#arr)" />
        <text x="225" y="128" fontSize="9" fontWeight="700" fill="#173b2d">REST/JSON</text>
        <line x1="221" y1="275" x2="273" y2="205" stroke="#c67a19" strokeWidth="1.8" markerEnd="url(#arr-amber)" />
        <text x="223" y="254" fontSize="9" fontWeight="700" fill="#9a5c0d">Sync LAN</text>
        <line x1="623" y1="185" x2="692" y2="135" stroke="#173b2d" strokeWidth="1.6" markerEnd="url(#arr)" markerStart="url(#arr)" />
        <line x1="623" y1="205" x2="692" y2="230" stroke="#173b2d" strokeWidth="1.6" markerEnd="url(#arr)" markerStart="url(#arr)" />
        <line x1="623" y1="228" x2="692" y2="315" stroke="#c67a19" strokeWidth="1.5" strokeDasharray="4 2" markerEnd="url(#arr-amber)" />
      </svg>
    </div>
  );
}

export function ErdSchemaDiagram() {
  const box = (x, y, w, h, title, color, fields) => (
    <g key={title}>
      <rect x={x} y={y} width={w} height={h} rx="8" fill="#ffffff" stroke={color} strokeWidth="1.5" />
      <rect x={x} y={y} width={w} height="24" rx="7" fill={color} />
      <text x={x + 10} y={y + 16} fontSize="10.5" fontWeight="800" fill="#ffffff">{title}</text>
      {fields.map((f, i) => (
        <text key={f} x={x + 10} y={y + 40 + i * 14} fontSize="9.5" fill="#2c3a33" fontFamily="JetBrains Mono, monospace">
          {f}
        </text>
      ))}
    </g>
  );

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox="0 0 920 385" style={SVG_BASE} role="img" aria-label="Entity Relationship Diagram 16 Tabel MARTEN KPG">
        <text x="20" y="26" fontSize="13" fontWeight="800" fill="#173b2d">
          Gambar 1.2 — Entity-Relationship Diagram (ERD) Basis Data Relasional SQLite (16 Tabel Ternormalisasi)
        </text>

        {box(20, 46, 200, 122, 'raw_materials', '#173b2d', ['PK id | UQ code', 'cp_pct, me_kcal, cf_pct', 'lys_pct, met_pct, ca, p', 'price_per_kg', 'initial_stock_kg'])}
        {box(250, 46, 210, 122, 'stock_receipts', '#1f6f4a', ['PK id', 'FK material_code -> code', 'receipt_date, weight_kg', 'price_per_kg, supplier', 'doc_number, created_by'])}
        {box(490, 46, 205, 148, 'production_logs', '#c67a19', ['PK id | batch_code', 'prod_date, expiry_date', 'variant, session', 'jagung..lignobond_kg', 'effective_kg, yield_pct', 'moisture_dry_pct, qc_status', 'formula_compliant, flag'])}
        {box(720, 46, 180, 148, 'sales_transactions', '#1f5c7a', ['PK id', 'FK customer_id', 'tx_date, tx_type', 'sak_25kg, sak_50kg', 'debit, credit', 'payment_status', 'pic_name, notes'])}

        {box(20, 205, 200, 155, 'machines & catalog', '#173b2d', ['machines (8 unit aktif)', '  PK id | code, rated_kw', '  phase, amp_start/load', '  image_path, status', 'machine_catalog (21 unit)', '  category, station S0-S4', '  capacity_spec, price_rp'])}
        {box(250, 205, 210, 155, 'pln_outages & safety', '#b43627', ['pln_outages', '  PK id | outage_date', '  duration_minutes', '  affected_machines', 'safety_incidents', '  severity, area, status', '  escalated_to -> K3 Lock'])}
        {box(490, 215, 205, 145, 'governance & users', '#173b2d', ['users (8 akun RBAC)', '  username, role, pin_hash', 'tasks_4w1h (33 tugas)', '  phase, who_pj, status', 'purchase_requests (PR)', '  estimated_cost -> tier'])}
        {box(720, 215, 180, 145, 'gdrive & stes_docs', '#1f5c7a', ['gdrive_files (107 file)', '  UQ file_id, web_url', 'sync_logs', '  source, transport, rows', 'stes_revisions', '  version, doc_key, title'])}

        {/* Relationship Connectors */}
        <line x1="220" y1="88" x2="250" y2="88" stroke="#173b2d" strokeWidth="1.6" />
        <text x="223" y="82" fontSize="9" fontWeight="700" fill="#173b2d">1:N</text>
        <line x1="460" y1="95" x2="490" y2="95" stroke="#c67a19" strokeWidth="1.6" strokeDasharray="4 2" />
        <line x1="695" y1="110" x2="720" y2="110" stroke="#1f5c7a" strokeWidth="1.6" />
        <line x1="220" y1="265" x2="250" y2="265" stroke="#b43627" strokeWidth="1.6" />
        <text x="223" y="259" fontSize="9" fontWeight="700" fill="#b43627">1:N</text>
        <line x1="590" y1="194" x2="590" y2="215" stroke="#173b2d" strokeWidth="1.4" />
        <line x1="810" y1="194" x2="810" y2="215" stroke="#1f5c7a" strokeWidth="1.4" strokeDasharray="3 2" />
      </svg>
    </div>
  );
}

export function FormulationPipelineDiagram() {
  const node = (x, y, w, h, title, sub1, sub2, fill, stroke) => (
    <g key={title}>
      <rect x={x} y={y} width={w} height={h} rx="10" fill={fill} stroke={stroke} strokeWidth="1.6" />
      <text x={x + w / 2} y={y + 22} textAnchor="middle" fontSize="11" fontWeight="800" fill={stroke}>{title}</text>
      <text x={x + w / 2} y={y + 40} textAnchor="middle" fontSize="9.5" fill="#2c3a33">{sub1}</text>
      <text x={x + w / 2} y={y + 55} textAnchor="middle" fontSize="9.5" fill="#4c5a53">{sub2}</text>
    </g>
  );

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox="0 0 920 220" style={SVG_BASE} role="img" aria-label="Pipeline Matematis Solver ME dan Kontrol Kualitas Batch">
        <defs>
          <marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#173b2d" />
          </marker>
        </defs>
        <text x="20" y="26" fontSize="13" fontWeight="800" fill="#173b2d">
          Gambar 1.3 — Data-Flow Pipeline: Solver Formulasi Linier ME → Mixing SOP → QC Batch & Telemetri Stok
        </text>

        {node(20, 52, 160, 74, '1. Input Bahan & Rasio', 'LITERASI v9.0 + Harga', 'Dedak 92% Bekatul : 8% Sekam', '#ffffff', '#173b2d')}
        {node(205, 52, 175, 74, '2. Solver 2-Persamaan', 'ME = 3.100 kkal/kg', 'Skenario B (Tanpa Minyak)', '#e7f0eb', '#173b2d')}
        {node(405, 52, 165, 74, '3. Reverse Mixing & SOP', 'Skala 1 Bahan / Batch', 'Air 85–95°C + Ligno 0,20%', '#fdf3e2', '#c67a19')}
        {node(595, 52, 150, 74, '4. Evaluasi QC Batch', 'Yield ≥98% · ±1,5 poin', 'Kadar Air ≤14% (10–11%)', '#ffffff', '#1f6f4a')}
        {node(770, 52, 130, 74, '5. Telemetri Live', 'Potong Stok Otomatis', 'WA 17:00 & STES Live', '#e7f2f8', '#1f5c7a')}

        <line x1="180" y1="89" x2="203" y2="89" stroke="#173b2d" strokeWidth="1.8" markerEnd="url(#arr2)" />
        <line x1="380" y1="89" x2="403" y2="89" stroke="#173b2d" strokeWidth="1.8" markerEnd="url(#arr2)" />
        <line x1="570" y1="89" x2="593" y2="89" stroke="#173b2d" strokeWidth="1.8" markerEnd="url(#arr2)" />
        <line x1="745" y1="89" x2="768" y2="89" stroke="#173b2d" strokeWidth="1.8" markerEnd="url(#arr2)" />

        {/* Mathematical Formula Strip */}
        <rect x="20" y="144" width="880" height="58" rx="8" fill="#173b2d" />
        <text x="36" y="167" fontSize="11" fontWeight="700" fill="#ffd799" fontFamily="JetBrains Mono, monospace">
          Persamaan Solver ME:  w_J = (100 · ME_target − w_I · ME_I − S · ME_D) / (ME_J − ME_D)   |   w_D = S − w_J
        </text>
        <text x="36" y="187" fontSize="10" fill="#e7f0eb" fontFamily="JetBrains Mono, monospace">
          Grower F-102 (w_I = 27%, w_F = 1.6%, S = 71.4%):  w_J = 56.69%  ·  w_D = 14.71%  ·  CP = 17.33%  ·  ME = 3,100 kkal/kg  ·  HPP = Rp 5,818/kg
        </text>
      </svg>
    </div>
  );
}

export function SyncAndK3StateDiagram() {
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox="0 0 920 265" style={SVG_BASE} role="img" aria-label="Sequence Diagram Sinkronisasi Hibrida dan State Machine K3">
        <defs>
          <marker id="arr3" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#1f5c7a" />
          </marker>
          <marker id="arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#b43627" />
          </marker>
        </defs>
        <text x="20" y="26" fontSize="13" fontWeight="800" fill="#173b2d">
          Gambar 1.4 — Sequence Sinkronisasi Hibrida (Kiri) & Finite State Machine Interlock K3 HTTP 423 (Kanan)
        </text>

        {/* Left: Sequence Diagram */}
        <rect x="20" y="42" width="540" height="208" rx="10" fill="#ffffff" stroke="#cfc6b5" />
        {[
          [60, 'Android Offline'],
          [210, 'Express API'],
          [350, 'SQLite WAL'],
          [485, 'GDrive / Sheets'],
        ].map(([x, lbl]) => (
          <g key={lbl}>
            <rect x={x - 32} y="54" width="110" height="24" rx="6" fill="#173b2d" />
            <text x={x + 23} y="70" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#ffffff">{lbl}</text>
            <line x1={x + 23} y1="78" x2={x + 23} y2="236" stroke="#cfc6b5" strokeDasharray="3 3" />
          </g>
        ))}

        <line x1="83" y1="104" x2="231" y2="104" stroke="#1f5c7a" strokeWidth="1.6" markerEnd="url(#arr3)" />
        <text x="157" y="99" textAnchor="middle" fontSize="9" fill="#1a241f">POST /api/production</text>

        <line x1="233" y1="128" x2="371" y2="128" stroke="#1f5c7a" strokeWidth="1.6" markerEnd="url(#arr3)" />
        <text x="302" y="123" textAnchor="middle" fontSize="9" fill="#1a241f">Check K3 + Eval QC + INSERT</text>

        <line x1="373" y1="154" x2="85" y2="154" stroke="#1f6f4a" strokeWidth="1.4" strokeDasharray="4 2" markerEnd="url(#arr3)" />
        <text x="230" y="149" textAnchor="middle" fontSize="9" fill="#1f6f4a">201 Created + Updated Stock Coverage</text>

        <line x1="233" y1="186" x2="506" y2="186" stroke="#c67a19" strokeWidth="1.6" markerEnd="url(#arr3)" />
        <text x="370" y="181" textAnchor="middle" fontSize="9" fill="#9a5c0d">POST /integrations/gsheets/sync (Apps Script / CLI / CSV)</text>

        <line x1="508" y1="214" x2="375" y2="214" stroke="#1f5c7a" strokeWidth="1.6" markerEnd="url(#arr3)" />
        <text x="441" y="209" textAnchor="middle" fontSize="9" fill="#1f5c7a">Upsert 133 Batch + 107 Files</text>

        {/* Right: K3 State Machine */}
        <rect x="580" y="42" width="320" height="208" rx="10" fill="#fffaf9" stroke="#e5c8c3" />
        <text x="596" y="64" fontSize="11" fontWeight="800" fill="#b43627">State Machine Keselamatan Kerja (K3)</text>

        <rect x="610" y="80" width="260" height="44" rx="22" fill="#e6f4ec" stroke="#1f6f4a" strokeWidth="1.8" />
        <text x="740" y="100" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1f6f4a">OPERASI NORMAL (emergency_stop = 0)</text>
        <text x="740" y="114" textAnchor="middle" fontSize="9.5" fill="#2c3a33">Input batch & operasi mesin sesuai jadwal PLN</text>

        <rect x="610" y="176" width="260" height="52" rx="22" fill="#fdece9" stroke="#b43627" strokeWidth="2" />
        <text x="740" y="198" textAnchor="middle" fontSize="11" fontWeight="800" fill="#b43627">STOP PRODUKSI K3 (HTTP 423 LOCKED)</text>
        <text x="740" y="214" textAnchor="middle" fontSize="9.5" fill="#7a2319">Blokir POST /production · Eskalasi &lt;1 jam (Theo→Dion→Pak Eng)</text>

        <line x1="680" y1="124" x2="680" y2="174" stroke="#b43627" strokeWidth="1.8" markerEnd="url(#arr-red)" />
        <text x="674" y="152" textAnchor="end" fontSize="9" fontWeight="700" fill="#b43627">Insiden Tinggi / STOP</text>

        <line x1="800" y1="176" x2="800" y2="126" stroke="#1f6f4a" strokeWidth="1.8" markerEnd="url(#arr3)" />
        <text x="806" y="152" textAnchor="start" fontSize="9" fontWeight="700" fill="#1f6f4a">Audit Aman (PJ Theo)</text>
      </svg>
    </div>
  );
}

export function MokyrUsefulKnowledgeDiagram() {
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox="0 0 920 330" style={SVG_BASE} role="img" aria-label="Diagram Useful Knowledge Joel Mokyr pada Pabrik Pakan MARTEN PT KPG">
        <defs>
          <marker id="arr-m" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#173b2d" />
          </marker>
          <marker id="arr-ma" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#c67a19" />
          </marker>
        </defs>

        <text x="20" y="26" fontSize="13" fontWeight="800" fill="#173b2d">
          Gambar 2.1 — Model Ko-Evolusi Useful Knowledge (Joel Mokyr, Nobel Ekonomi 2025) di Pabrik Pakan MARTEN PT KPG
        </text>

        {/* Omega Knowledge */}
        <rect x="24" y="50" width="270" height="150" rx="12" fill="#e7f0eb" stroke="#173b2d" strokeWidth="2" />
        <text x="40" y="74" fontSize="13" fontWeight="800" fill="#173b2d">Ω-Knowledge (Propositional)</text>
        <text x="40" y="91" fontSize="10" fontWeight="700" fill="#235742">SAINS: "Apa & Mengapa Bekerja"</text>
        <text x="40" y="112" fontSize="10" fill="#1a241f">• Nutrisi Babi NRC 2012 (CP, ME 3.100, Lys SID)</text>
        <text x="40" y="129" fontSize="10" fill="#1a241f">• Biokimia Gelatinisasi Pati Jagung (85–95°C)</text>
        <text x="40" y="146" fontSize="10" fill="#1a241f">• Psikrometri Kadar Air (26–30% → 10–11%)</text>
        <text x="40" y="163" fontSize="10" fill="#1a241f">• Teknik Elektro 1-Fasa 7,7 kVA vs 3-Fasa 23 kVA</text>
        <text x="40" y="180" fontSize="10" fill="#1a241f">• Teori Supply Chain & Reorder Point (25+7 hr)</text>

        {/* Lambda Knowledge */}
        <rect x="626" y="50" width="270" height="150" rx="12" fill="#fdf3e2" stroke="#c67a19" strokeWidth="2" />
        <text x="642" y="74" fontSize="13" fontWeight="800" fill="#9a5c0d">λ-Knowledge (Prescriptive)</text>
        <text x="642" y="91" fontSize="10" fontWeight="700" fill="#b4690e">TEKNIK: "Bagaimana Mengerjakan"</text>
        <text x="642" y="112" fontSize="10" fill="#1a241f">• SOP 6-Tahap Air Panas + Lignobond Kering 0,2%</text>
        <text x="642" y="129" fontSize="10" fill="#1a241f">• Pemeraman 15–20 mnt + Green House 96 m²</text>
        <text x="642" y="146" fontSize="10" fill="#1a241f">• Operasi & Kalibrasi LET180B / LET160B / MVT100</text>
        <text x="642" y="163" fontSize="10" fill="#1a241f">• Protokol K3 (Katrol, STOP K3, Non-Solo)</text>
        <text x="642" y="180" fontSize="10" fill="#1a241f">• Ritme 07:30 Briefing · 17:00 WA · 4W1H</text>

        {/* Center Platform: Low Access Cost */}
        <rect x="334" y="66" width="252" height="118" rx="12" fill="#173b2d" />
        <text x="460" y="92" textAnchor="middle" fontSize="12" fontWeight="800" fill="#ffd799">KODIFIKASI & ACCESS COST RENDAH</text>
        <text x="460" y="111" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">Platform Digital MARTEN (Web + Android)</text>
        <text x="460" y="130" textAnchor="middle" fontSize="9.5" fill="#e7f0eb">• Memangkas biaya akses ilmu tim lapangan</text>
        <text x="460" y="145" textAnchor="middle" fontSize="9.5" fill="#e7f0eb">• Validasi empiris tiap batch (Truth-Seeking)</text>
        <text x="460" y="160" textAnchor="middle" fontSize="9.5" fill="#e7f0eb">• Living STES Docs + GDrive Connector</text>

        {/* Co-evolution Arrows */}
        <path d="M 294 95 L 332 95" stroke="#173b2d" strokeWidth="2" markerEnd="url(#arr-m)" />
        <path d="M 586 95 L 624 95" stroke="#173b2d" strokeWidth="2" markerEnd="url(#arr-m)" />
        <text x="460" y="55" textAnchor="middle" fontSize="10" fontWeight="700" fill="#173b2d">
          Sains memperluas basis teknik (Ω → λ): contoh air panas 85–95°C menggantikan tapioka
        </text>

        <path d="M 626 158 L 588 158" stroke="#c67a19" strokeWidth="2" markerEnd="url(#arr-ma)" />
        <path d="M 334 158 L 296 158" stroke="#c67a19" strokeWidth="2" markerEnd="url(#arr-ma)" />
        <text x="460" y="216" textAnchor="middle" fontSize="10" fontWeight="700" fill="#9a5c0d">
          Umpan balik lapangan memicu riset baru (λ → Ω): contoh anomali panas 4-roller 30 Nov & moisture 42% → 28%
        </text>

        {/* Bottom Outcome Bar */}
        <rect x="24" y="236" width="872" height="74" rx="10" fill="#ffffff" stroke="#1f6f4a" strokeWidth="1.6" />
        <text x="460" y="258" textAnchor="middle" fontSize="12" fontWeight="800" fill="#1f6f4a">
          HASIL PERTUMBUHAN BERKELANJUTAN (TANPA DIMINISHING RETURNS) — PT KAMPUNG PAPUA GLOBAL
        </text>
        <text x="175" y="280" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1a241f">Entrepreneurship & Margin</text>
        <text x="175" y="295" textAnchor="middle" fontSize="9.5" fill="#4c5a53">GPM 40,5% · Kas terpisah UM Closingan</text>

        <text x="460" y="280" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1a241f">Kedaulatan Pakan Papua</text>
        <text x="460" y="295" textAnchor="middle" fontSize="9.5" fill="#4c5a53">Substitusi impor · Serap jagung & bekatul lokal</text>

        <text x="745" y="280" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1a241f">Pemberdayaan SDM Lokal</text>
        <text x="745" y="295" textAnchor="middle" fontSize="9.5" fill="#4c5a53">Theo (PJ) · Gabriel (Farm Mgr) · Pit · Jerry</text>
      </svg>
    </div>
  );
}

export function FactoryProcessFlowDiagram() {
  const steps = [
    ['S0 Intake', 'Gudang BB', 'Jagung/Ikan', '#173b2d'],
    ['S1 Timbang', 'Batch 50-70kg', 'Formulasi ME', '#173b2d'],
    ['S2 Giling', 'AGR-HMR90', '3 kW · 600kg/j', '#1f5c7a'],
    ['S3 Mix Kering', 'AGR-MVT100', '+Ligno 0,2%', '#1f5c7a'],
    ['Basah + Peram', 'Air 85-95°C', '15-20m · 28%', '#c67a19'],
    ['S4 Pelet', 'LET180B/160B', '5,5 kW · 3/4R', '#c67a19'],
    ['S5 Jemur', 'Green House', '96m² · 10-11%', '#1f6f4a'],
    ['S6 Kemas QC', '25/50kg +90d', 'Tolak >14%', '#1f6f4a'],
  ];

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox="0 0 920 155" style={SVG_BASE} role="img" aria-label="Diagram Alur Proses Produksi Pabrik Pakan MARTEN S0 sampai S6">
        <defs>
          <marker id="arr-p" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#4c5a53" />
          </marker>
        </defs>
        <text x="20" y="26" fontSize="13" fontWeight="800" fill="#173b2d">
          Gambar 2.2 — Alur Proses Rekayasa Produksi & Neraca Mutu Pabrik Pakan MARTEN (Stasiun S0 → S6)
        </text>
        {steps.map(([title, l1, l2, col], idx) => {
          const x = 16 + idx * 112;
          return (
            <g key={title}>
              <rect x={x} y="48" width="100" height="84" rx="9" fill="#ffffff" stroke={col} strokeWidth="1.6" />
              <rect x={x} y="48" width="100" height="24" rx="8" fill={col} />
              <text x={x + 50} y="64" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#ffffff">{title}</text>
              <text x={x + 50} y="92" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1a241f">{l1}</text>
              <text x={x + 50} y="110" textAnchor="middle" fontSize="9" fill="#4c5a53">{l2}</text>
              {idx < steps.length - 1 && (
                <line x1={x + 100} y1="90" x2={x + 111} y2="90" stroke="#4c5a53" strokeWidth="1.6" markerEnd="url(#arr-p)" />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
