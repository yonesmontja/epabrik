import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  GitBranch,
  X,
  Download,
  Printer,
  Package,
  FlaskConical,
  Users,
  AlertTriangle,
  Boxes,
} from 'lucide-react';
import { apiRequest, buildAuthUrl, formatNum } from '../api/client';

/**
 * End-to-End Traceability Tree & Mock Recall (<= 2 Hours CPPB) Modal (WO-12)
 */
export default function TraceabilityModal({ batchCode, onClose, onNotify }) {
  const [trace, setTrace] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!batchCode) return;
    setLoading(true);
    apiRequest(`/traceability/${encodeURIComponent(batchCode)}`)
      .then(setTrace)
      .catch((err) => {
        onNotify?.(err.message, true);
        setTrace(null);
      })
      .finally(() => setLoading(false));
  }, [batchCode]);

  if (!batchCode) return null;

  function handlePrint() {
    const el = document.getElementById('marten-traceability-print');
    if (!el) return window.print();
    const win = window.open('', '_blank', 'width=860,height=760');
    if (!win) return window.print();
    win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8" /><title>Mock Recall ${batchCode}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111; margin: 20px; font-size: 13px; }
        h2, h3 { color: #173b2d; margin: 12px 0 6px; }
        table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; }
        .mono { font-family: ui-monospace, monospace; }
      </style></head><body>${el.innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 880 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <GitBranch size={18} color="var(--brand-forest)" />
            <div style={{ minWidth: 0 }}>
              <h3 className="card-title">Keterlacakan Lot Hulu–Hilir &amp; Mock Recall (≤2 Jam)</h3>
              <p className="card-desc mono">Batch: {batchCode}</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <a
              className="btn btn-primary btn-sm"
              href={buildAuthUrl(`/api/traceability/${encodeURIComponent(batchCode)}/recall-report?format=md`)}
              download={`Mock_Recall_${batchCode}.md`}
            >
              <Download size={13} /> Unduh .MD
            </a>
            <button type="button" className="btn btn-outline btn-sm" onClick={handlePrint}>
              <Printer size={13} /> Cetak PDF
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body" id="marten-traceability-print">
          {loading && <div className="muted">Memuat pohon keterlacakan lot...</div>}
          {!loading && !trace && <div className="muted">Data batch tidak ditemukan.</div>}
          {!loading && trace && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Batch Core Identity */}
              <div className="sub-box-card" style={{ borderLeft: '4px solid var(--brand-forest)' }}>
                <div className="sub-box-head">
                  <strong className="sub-box-title mono">{trace.batch.batch_code} — {trace.batch.variant}</strong>
                  <span className={`badge ${trace.quality.qc_release_status === 'RELEASED' ? 'badge-ok' : 'badge-danger'}`}>
                    Rilis: {trace.quality.qc_release_status}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, display: 'flex', gap: 14, flexWrap: 'wrap', color: 'var(--ink-secondary)' }}>
                  <span>Produksi: <strong className="mono">{trace.batch.prod_date}</strong></span>
                  <span>Exp (+90 hr): <strong className="mono">{trace.batch.expiry_date}</strong></span>
                  <span>Efektif: <strong className="mono">{formatNum(trace.batch.effective_kg, 1)} kg</strong> (Yield {trace.batch.yield_pct ?? '—'}%)</span>
                  <span>Fines: <strong className="mono">{trace.quality.fines_pct ?? '—'}%</strong> · PDI: <strong className="mono">{trace.quality.pdi_pct ?? '—'}%</strong></span>
                  <span>Retained Sample: <strong>{trace.quality.retained_sample_location || 'Rak QC Wonorejo'}</strong></span>
                </div>
                {trace.parent_batch && (
                  <div style={{ marginTop: 6, fontSize: 12 }}>
                    <span className="badge badge-warn">Rework dari Induk: {trace.parent_batch.batch_code}</span>
                  </div>
                )}
                {trace.rework_children?.length > 0 && (
                  <div style={{ marginTop: 6, fontSize: 12 }}>
                    <span className="badge badge-info">
                      Batch Turunan Rework: {trace.rework_children.map((c) => c.batch_code).join(', ')}
                    </span>
                  </div>
                )}
              </div>

              {/* 1. Upstream: Raw Material Receipts & Preprocess */}
              <div className="sub-box-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                  <Boxes size={15} color="var(--brand-forest)" />
                  1. Hulu — Lot Bahan Baku Gate D1 ({trace.upstream.raw_material_receipts.length}) &amp; Pra-Olah ({trace.upstream.preprocess_logs.length})
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Bahan</th>
                        <th>Kode Lot</th>
                        <th>Pemasok</th>
                        <th className="text-right">Berat (kg)</th>
                        <th>Gate D1</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trace.upstream.raw_material_receipts.map((r) => (
                        <tr key={r.id}>
                          <td className="mono">{r.receipt_date}</td>
                          <td><strong>{r.material_code}</strong></td>
                          <td className="mono">{r.lot_code || r.doc_number}</td>
                          <td>{r.supplier || '—'}</td>
                          <td className="text-right mono">{formatNum(r.weight_kg, 1)}</td>
                          <td><span className="badge badge-ok">{r.qc_gate_status || 'LULUS'}</span></td>
                        </tr>
                      ))}
                      {trace.upstream.raw_material_receipts.length === 0 && (
                        <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Belum ada penerimaan bahan tertaut.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {trace.upstream.preprocess_logs.length > 0 && (
                  <div style={{ marginTop: 8, fontSize: 12 }}>
                    <strong>Log Pra-Olah:</strong>{' '}
                    {trace.upstream.preprocess_logs.map((p) => (
                      <span key={p.id} className={`badge ${p.alarm_flag ? 'badge-danger' : 'badge-info'}`} style={{ marginRight: 6 }}>
                        {p.process_type} ({p.log_date}: KA {p.moisture_start_pct ?? '—'}%→{p.moisture_end_pct ?? '—'}%)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Quality, Lab, TDU & NCR */}
              <div className="sub-box-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                  <FlaskConical size={15} color="#b4690e" />
                  2. Verifikasi Mutu — Lab Eksternal ({trace.quality.lab_test_results.length}), TDU ({trace.quality.tdu_soak_tests.length + trace.quality.tdu_intake_logs.length}), NCR ({trace.quality.ncr_records.length})
                </div>
                {trace.quality.lab_test_results.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                    {trace.quality.lab_test_results.map((l) => (
                      <div key={l.id}>
                        <span className={`badge ${l.sni_compliant ? 'badge-ok' : 'badge-danger'}`} style={{ marginRight: 6 }}>
                          {l.sni_compliant ? 'PATUH SNI' : 'DEVIASI SNI'}
                        </span>
                        {l.test_date} ({l.lab_name}): PK {l.cp_pct ?? '—'}%, SK {l.cf_pct ?? '—'}%, KA {l.moisture_pct ?? '—'}%, Aflatoksin {l.aflatoxin_ppb ?? '—'} ppb, CV Mixer {l.mixer_cv_pct ?? '—'}%
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="muted" style={{ fontSize: 12 }}>Belum ada hasil uji lab eksternal tertaut pada batch ini.</div>
                )}
                {trace.quality.ncr_records.length > 0 && (
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                    {trace.quality.ncr_records.map((n) => (
                      <div key={n.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <AlertTriangle size={13} color="#dc2626" />
                        <strong className="mono">{n.ncr_number}</strong> ({n.status}): {n.description}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Downstream: Finished Lot & Affected Customers */}
              <div className="sub-box-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                  <Users size={15} color="#1d4ed8" />
                  3. Hilir — Saldo FEFO &amp; Pelanggan Penerima ({trace.downstream.affected_customers.length} Pelanggan · {trace.downstream.total_distributed_sak25} sak @25kg)
                </div>
                {trace.downstream.finished_lot && (
                  <div style={{ fontSize: 12, marginBottom: 8, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span>Awal: <strong className="mono">{trace.downstream.finished_lot.initial_sak25} sak</strong></span>
                    <span>Terjual: <strong className="mono">{trace.downstream.finished_lot.sold_sak25} sak</strong></span>
                    <span>Sisa Gudang: <strong className="mono">{trace.downstream.finished_lot.remaining_sak25} sak @25kg</strong></span>
                  </div>
                )}
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Pelanggan</th>
                        <th>Segmen</th>
                        <th>Lokasi</th>
                        <th>Telepon / WA</th>
                        <th className="text-right">Sak 25kg</th>
                        <th className="text-right">Sak 50kg</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trace.downstream.affected_customers.map((c, idx) => (
                        <tr key={idx}>
                          <td><strong>{c.customer_name}</strong></td>
                          <td><span className="badge badge-info">{c.tier}</span></td>
                          <td>{c.location}</td>
                          <td className="mono">{c.phone || '—'}</td>
                          <td className="text-right mono">{c.total_sak25}</td>
                          <td className="text-right mono">{c.total_sak50}</td>
                        </tr>
                      ))}
                      {trace.downstream.affected_customers.length === 0 && (
                        <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Belum ada pengiriman eksternal untuk lot ini (masih utuh di gudang/internal).</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
