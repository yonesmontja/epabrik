import React from 'react';
import { Printer, X, Package, ReceiptText } from 'lucide-react';
import { formatNum, formatRp } from '../api/client';

/**
 * Reusable print preview modal for:
 * - mode === 'invoice' : Nota Penjualan & Surat Jalan (from PenjualanPage)
 * - mode === 'label'   : Label Karung Pakan MARTEN Batch + Exp +90 Hari (from ProduksiPage)
 */
export default function PrintDocumentsModal({ mode = 'invoice', record, onClose }) {
  if (!record) return null;

  function handlePrintDoc() {
    const htmlEl = document.getElementById('marten-printable-sheet');
    if (!htmlEl) {
      window.print();
      return;
    }
    const win = window.open('', '_blank', 'width=820,height=740');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${mode === 'invoice' ? 'Nota & Surat Jalan MARTEN PT KPG' : `Label Karung ${record.batch_code}`}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111; margin: 20px; }
    .sheet { max-width: 720px; margin: 0 auto; border: 2px solid #173b2d; border-radius: 10px; padding: 20px; }
    .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .mono { font-family: ui-monospace, SFMono-Regular, monospace; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
    th, td { border: 1px solid #bbb; padding: 8px 10px; text-align: left; }
    th { background: #f2f5f3; }
    .text-right { text-align: right; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 99px; background: #e6f4ec; color: #173b2d; font-weight: 700; font-size: 12px; }
    .sig-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 28px; text-align: center; font-size: 12px; }
    .sig-box { border-top: 1px solid #333; padding-top: 6px; margin-top: 46px; }
    .label-box { border: 3px double #173b2d; border-radius: 12px; padding: 22px; max-width: 520px; margin: 0 auto; }
    .label-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; font-size: 13px; }
    .label-cell { border: 1px solid #ccc; border-radius: 8px; padding: 9px 11px; }
    @media print { body { margin: 8px; } }
  </style>
</head>
<body>${htmlEl.innerHTML}</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  const nutritionByVariant = {
    Starter: { cp: '≥ 19,5%', me: '3.100 kkal/kg', lys: '1,15% SID', stage: 'Anak Babi / Starter (7–25 kg)' },
    Grower: { cp: '≥ 17,3%', me: '3.100 kkal/kg', lys: '0,94% SID', stage: 'Pertumbuhan / Grower (25–60 kg)' },
    Finisher: { cp: '≥ 15,2%', me: '3.100 kkal/kg', lys: '0,81% SID', stage: 'Penggemukan / Finisher (>60 kg)' },
  };
  const nutr = nutritionByVariant[record.variant] || nutritionByVariant.Grower;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            {mode === 'invoice' ? <ReceiptText size={18} color="var(--brand-forest)" /> : <Package size={18} color="var(--brand-amber)" />}
            <div>
              <h3 className="card-title">
                {mode === 'invoice'
                  ? `Pratinjau Nota Penjualan & Surat Jalan #SJ-${String(record.id).padStart(4, '0')}`
                  : `Pratinjau Label Karung Pakan — ${record.batch_code}`}
              </h3>
              <p className="card-desc">Siap cetak PDF / Printer Thermal & A4 (PT Kampung Papua Global)</p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-body" style={{ background: '#ffffff', color: '#111111' }}>
          <div id="marten-printable-sheet">
            {mode === 'invoice' ? (
              <div className="sheet" style={{ border: '2px solid #173b2d', borderRadius: 10, padding: 20, color: '#111' }}>
                <div className="row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #173b2d', paddingBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#173b2d' }}>PABRIK PAKAN MARTEN — PT KAMPUNG PAPUA GLOBAL</div>
                    <div style={{ fontSize: 12, color: '#444' }}>Kampung Wonorejo, Kab. Nabire, Papua Tengah · WA Operasional: Tim KPG Nabire</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 15, fontWeight: 800 }}>NOTA PENJUALAN &amp; SURAT JALAN</div>
                    <div className="mono" style={{ fontSize: 12 }}>No: SJ-MRT-{String(record.id).padStart(4, '0')} · Tgl: {record.tx_date}</div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 14, fontSize: 13 }}>
                  <div>
                    <div style={{ color: '#555', fontSize: 11.5 }}>Kepada Yth. Pelanggan / Agen:</div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{record.customer_name}</div>
                    <div style={{ fontSize: 12, color: '#555' }}>Jenis Transaksi: {record.tx_type}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: '#555', fontSize: 11.5 }}>Status Pembayaran:</div>
                    <span className="badge" style={{ background: '#e6f4ec', color: '#173b2d', padding: '3px 10px', borderRadius: 99, fontWeight: 700, fontSize: 12 }}>
                      {record.payment_status || 'Lunas'}
                    </span>
                    <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>PIC: {record.pic_name || 'Jidon / Theo'}</div>
                  </div>
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 16, fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th style={{ border: '1px solid #bbb', padding: 8, background: '#f2f5f3' }}>Deskripsi Produk / Layanan</th>
                      <th style={{ border: '1px solid #bbb', padding: 8, background: '#f2f5f3', textAlign: 'right' }}>Qty Sak 25 kg</th>
                      <th style={{ border: '1px solid #bbb', padding: 8, background: '#f2f5f3', textAlign: 'right' }}>Qty Sak 50 kg</th>
                      <th style={{ border: '1px solid #bbb', padding: 8, background: '#f2f5f3', textAlign: 'right' }}>Nominal (Rp)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ border: '1px solid #bbb', padding: 8 }}>
                        <strong>Pakan Pelet MARTEN ({record.variant || 'Grower'})</strong>
                        {record.batch_code && (
                          <div className="mono" style={{ fontSize: 11.5, fontWeight: 700, color: '#173b2d', marginTop: 2 }}>
                            Kode Lot / Batch (FEFO): {record.batch_code}{record.lot_expiry_date ? ` · Exp: ${record.lot_expiry_date}` : ''}
                          </div>
                        )}
                        <div style={{ fontSize: 11.5, color: '#555' }}>{record.notes || 'Pelet pakan ternak produksi Wonorejo, Nabire — Kadar air lolos QC ≤ 12%'}</div>
                      </td>
                      <td className="mono" style={{ border: '1px solid #bbb', padding: 8, textAlign: 'right' }}>{record.sak_25kg || 0}</td>
                      <td className="mono" style={{ border: '1px solid #bbb', padding: 8, textAlign: 'right' }}>{record.sak_50kg || 0}</td>
                      <td className="mono" style={{ border: '1px solid #bbb', padding: 8, textAlign: 'right', fontWeight: 800 }}>
                        {formatRp(record.debit || record.credit || record.total_amount || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, padding: 10, background: '#f6f8f6', borderRadius: 8, fontSize: 12.5 }}>
                  <span>Total Berat Terkirim: <strong className="mono">{formatNum((Number(record.sak_25kg || 0) * 25) + (Number(record.sak_50kg || 0) * 50), 1)} kg</strong></span>
                  <span style={{ fontSize: 15 }}>Total Tagihan: <strong className="mono">{formatRp(record.debit || record.credit || record.total_amount || 0)}</strong></span>
                </div>

                <div className="sig-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 26, textAlign: 'center', fontSize: 12 }}>
                  <div>
                    <div>Dibuat Oleh (Penjualan)</div>
                    <div className="sig-box" style={{ borderTop: '1px solid #333', paddingTop: 6, marginTop: 44 }}>{record.pic_name || 'Jidon'}</div>
                  </div>
                  <div>
                    <div>Disetujui (PJ Pabrik)</div>
                    <div className="sig-box" style={{ borderTop: '1px solid #333', paddingTop: 6, marginTop: 44 }}>Theo</div>
                  </div>
                  <div>
                    <div>Diterima Oleh (Pelanggan)</div>
                    <div className="sig-box" style={{ borderTop: '1px solid #333', paddingTop: 6, marginTop: 44 }}>{record.customer_name}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="label-box" style={{ border: '3px double #173b2d', borderRadius: 12, padding: 22, maxWidth: 540, margin: '0 auto', color: '#111' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #173b2d', paddingBottom: 10 }}>
                  <div>
                    <div style={{ fontSize: 19, fontWeight: 900, color: '#173b2d', letterSpacing: '0.03em' }}>PAKAN PELET MARTEN</div>
                    <div style={{ fontSize: 11.5, color: '#444' }}>PT Kampung Papua Global (KPG) · Wonorejo, Nabire</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: '#555' }}>VARIAN PAKAN</div>
                    <div style={{ fontSize: 17, fontWeight: 900, color: '#c67a19' }}>{String(record.variant || 'Grower').toUpperCase()}</div>
                  </div>
                </div>

                <div style={{ fontSize: 12.5, marginTop: 8, color: '#333' }}>
                  Peruntukan: <strong>{nutr.stage}</strong> · Formulasi ME Solver KPG v9.1 (Non-Minyak)
                </div>

                <div className="label-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12, fontSize: 12.5 }}>
                  <div className="label-cell" style={{ border: '1px solid #ccc', borderRadius: 8, padding: '9px 11px' }}>
                    <div style={{ fontSize: 10.5, color: '#555' }}>KODE BATCH / LOT PRODUKSI</div>
                    <div className="mono" style={{ fontSize: 15, fontWeight: 800, color: '#173b2d' }}>{record.batch_code}</div>
                  </div>
                  <div className="label-cell" style={{ border: '1px solid #ccc', borderRadius: 8, padding: '9px 11px' }}>
                    <div style={{ fontSize: 10.5, color: '#555' }}>BERAT BERSIH &amp; NO. NPP KEMENTAN</div>
                    <div className="mono" style={{ fontSize: 13.5, fontWeight: 800 }}>25 KG / 50 KG</div>
                    <div className="mono" style={{ fontSize: 10.5, color: '#555' }}>NPP: {record.npp_number || 'Proses Registrasi Kementan'}</div>
                  </div>
                  <div className="label-cell" style={{ border: '1px solid #ccc', borderRadius: 8, padding: '9px 11px' }}>
                    <div style={{ fontSize: 10.5, color: '#555' }}>TANGGAL PRODUKSI</div>
                    <div className="mono" style={{ fontSize: 14, fontWeight: 700 }}>{record.prod_date} ({record.session})</div>
                  </div>
                  <div className="label-cell" style={{ border: '1px solid #c67a19', background: '#fdf3e2', borderRadius: 8, padding: '9px 11px' }}>
                    <div style={{ fontSize: 10.5, color: '#8a520d', fontWeight: 700 }}>BAIK DIGUNAKAN SEBELUM (+90 HARI)</div>
                    <div className="mono" style={{ fontSize: 14.5, fontWeight: 900, color: '#8a520d' }}>{record.expiry_date}</div>
                  </div>
                </div>

                <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: '#f4f7f5', border: '1px solid #d2dfd7', fontSize: 12 }}>
                  <div style={{ fontWeight: 800, marginBottom: 4 }}>Jaminan Mutu Proksimat (SNI) &amp; QC Kadar Air:</div>
                  <div className="mono">
                    Protein Kasar (CP): <strong>{nutr.cp}</strong> · Energi (ME): <strong>{nutr.me}</strong> · Lysine: <strong>{nutr.lys}</strong> · Serat Kasar: <strong>≤ 8,0%</strong>
                  </div>
                  <div className="mono" style={{ marginTop: 3 }}>
                    Kadar Air Kering: <strong>{record.moisture_dry_pct ?? '10.8'}%</strong> (Maks 14%) · Fines: <strong>{record.fines_pct ?? '—'}%</strong> · Rilis QC: <strong>{record.qc_release_status || 'RELEASED'}</strong>
                  </div>
                  <div style={{ marginTop: 4, fontSize: 11, color: '#444' }}>
                    Bahan: Jagung Kuning, Dedak Padi (Bekatul 92:8), Tepung Ikan, Mineral-10, Pigmix, Lignobond · Operator: {record.operator_name}. Simpan di tempat kering di atas palet (FEFO).
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Tutup</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handlePrintDoc}>
            <Printer size={15} /> Cetak / Simpan PDF
          </button>
        </div>
      </div>
    </div>
  );
}
