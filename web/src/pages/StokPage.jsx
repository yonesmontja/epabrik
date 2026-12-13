import React, { useEffect, useState } from 'react';
import { PackagePlus, Calculator, AlertCircle, CheckCircle2, Edit3, Trash2, GitBranch, Package } from 'lucide-react';
import { apiRequest, formatNum, formatRp } from '../api/client';
import RowActionMenu from '../components/RowActionMenu';
import { useConfirm } from '../components/ConfirmDialog';
import TraceabilityModal from '../components/TraceabilityModal';

export default function StokPage({ currentUser, onNotify }) {
  const confirm = useConfirm();
  const [refVariant, setRefVariant] = useState('Starter');
  const [inv, setInv] = useState(null);
  const [fefoLots, setFefoLots] = useState([]);
  const [traceBatchCode, setTraceBatchCode] = useState('');
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [editingReceiptId, setEditingReceiptId] = useState(null);

  const canEditReceipt = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor', 'keuangan'].includes(currentUser?.role);
  const canDeleteReceipt = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur'].includes(currentUser?.role);

  // Target Simulation
  const [simTargetSacks, setSimTargetSacks] = useState(400);
  const [simSackWeight, setSimSackWeight] = useState(50);
  const [simVariant, setSimVariant] = useState('Grower');
  const [simResult, setSimResult] = useState(null);

  const EMPTY_RECEIPT = {
    receipt_date: new Date().toISOString().slice(0, 10),
    material_code: 'JAGUNG',
    weight_kg: 1000,
    sacks_50kg: 20,
    price_per_kg: 6000,
    supplier: 'Albert / Labene (Jagung)',
    doc_number: '',
    lot_code: '',
    visual_ok: true,
    odor_ok: true,
    moisture_pct: 12.5,
    coa_number: '',
    aflatoxin_rapid_test: 'Negatif',
    qc_gate_status: 'LULUS',
    auto_create_ncr: true,
    notes: '',
  };

  // Receipt form
  const [receiptForm, setReceiptForm] = useState(EMPTY_RECEIPT);

  async function load(v = refVariant) {
    try {
      const [res, lotsRes] = await Promise.all([
        apiRequest(`/inventory?variant=${encodeURIComponent(v)}`),
        apiRequest('/finished-goods/lots'),
      ]);
      setInv(res);
      setFefoLots(lotsRes.lots || []);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function runSimulation() {
    try {
      const res = await apiRequest('/inventory/simulate', {
        method: 'POST',
        body: {
          target_sacks: Number(simTargetSacks),
          sack_weight_kg: Number(simSackWeight),
          variant: simVariant,
        },
      });
      setSimResult(res);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    load();
  }, [refVariant]);

  useEffect(() => {
    runSimulation();
  }, [simTargetSacks, simSackWeight, simVariant]);

  function openEditReceipt(r) {
    setEditingReceiptId(r.id);
    setReceiptForm({
      receipt_date: r.receipt_date || EMPTY_RECEIPT.receipt_date,
      material_code: r.material_code || 'JAGUNG',
      weight_kg: r.weight_kg ?? 0,
      sacks_50kg: r.sacks_50kg ?? 0,
      price_per_kg: r.price_per_kg ?? 0,
      supplier: r.supplier || '',
      doc_number: r.doc_number || '',
      lot_code: r.lot_code || '',
      visual_ok: r.visual_ok !== 0,
      odor_ok: r.odor_ok !== 0,
      moisture_pct: r.moisture_pct ?? '',
      coa_number: r.coa_number || '',
      aflatoxin_rapid_test: r.aflatoxin_rapid_test || 'Negatif',
      qc_gate_status: r.qc_gate_status || 'LULUS',
      auto_create_ncr: false,
      notes: r.notes || '',
    });
    setShowReceiptModal(true);
  }

  async function handleReceiptSubmit(e) {
    e.preventDefault();
    try {
      if (editingReceiptId) {
        await apiRequest(`/inventory/receipts/${editingReceiptId}`, { method: 'PATCH', body: receiptForm });
        onNotify?.(`Penerimaan ${receiptForm.material_code} (${receiptForm.weight_kg} kg · Gate D1: ${receiptForm.qc_gate_status}) diperbarui!`);
      } else {
        const res = await apiRequest('/inventory/receipts', { method: 'POST', body: receiptForm });
        const ncrMsg = res.ncr_draft ? ` · Draf NCR ${res.ncr_draft.ncr_number} otomatis dibuat!` : '';
        onNotify?.(`Penerimaan ${receiptForm.weight_kg} kg ${receiptForm.material_code} dicatat (Gate D1: ${receiptForm.qc_gate_status})${ncrMsg}`);
      }
      setShowReceiptModal(false);
      setEditingReceiptId(null);
      load();
      runSimulation();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteReceipt(r) {
    const ok = await confirm({
      title: 'Hapus Penerimaan Bahan Baku?',
      highlight: `${r.material_code} · ${r.weight_kg} kg (${r.receipt_date})`,
      message: 'Catatan penerimaan bahan baku ini akan dihapus dan saldo stok gudang akan dihitung ulang secara otomatis.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Penerimaan',
    });
    if (!ok) return;
    try {
      await apiRequest(`/inventory/receipts/${r.id}`, { method: 'DELETE' });
      onNotify?.('Catatan penerimaan stok dihapus.');
      load();
      runSimulation();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (!inv) return <div className="card">Memuat data gudang bahan baku & pakan jadi...</div>;

  const totalInventoryVal = inv.items.reduce((s, i) => s + Number(i.stock_value_rp || 0), 0);

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Kapasitas Produksi dari Stok</span>
          <div className="kpi-value mono">{inv.capacity_from_stock.max_feed_sak50} sak <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>@50kg</span></div>
          <div className="kpi-meta mono">{inv.capacity_from_stock.max_feed_kg.toLocaleString('id-ID')} kg · Varian acuan: {inv.reference_variant}</div>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Bahan Pembatas Utama</span>
          <div className="kpi-value" style={{ fontSize: 20, color: 'var(--brand-amber)' }}>{inv.capacity_from_stock.limiting_material}</div>
          <div className="kpi-meta mono">Cakupan terpendek: {inv.capacity_from_stock.shortest_coverage_days} hari</div>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Stok Pakan Jadi Siap Jual</span>
          <div className="kpi-value mono">{formatNum(inv.finished_feed.stock_sak25, 1)} sak <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>@25kg</span></div>
          <div className="kpi-meta mono">{formatNum(inv.finished_feed.stock_sak50, 1)} sak @50kg ({formatNum(inv.finished_feed.stock_kg, 0)} kg)</div>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Estimasi Nilai Stok Bahan Baku</span>
          <div className="kpi-value mono" style={{ fontSize: 20 }}>{formatRp(totalInventoryVal)}</div>
          <div className="kpi-meta">Lead time kapal SBY–Nabire: {inv.lead_time_days} hr + Safety {inv.safety_stock_days} hr</div>
        </div>
      </div>

      {/* Raw Material Stock Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Kartu Stok Bahan Baku (Otomatis: Awal + Penerimaan − Log Produksi)</h2>
            <p className="card-desc">Titik pesan ulang otomatis menggunakan jendela pengadaan {inv.reorder_window_days} hari (kapal Surabaya–Nabire + safety stock).</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <select
              value={refVariant}
              onChange={(e) => setRefVariant(e.target.value)}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border-strong)', fontSize: 13 }}
            >
              <option value="Starter">Acuan Kapasitas: Starter</option>
              <option value="Grower">Acuan Kapasitas: Grower</option>
              <option value="Finisher">Acuan Kapasitas: Finisher</option>
            </select>
            <button className="btn btn-primary btn-sm" onClick={() => setShowReceiptModal(true)}>
              <PackagePlus size={15} /> Catat Penerimaan Bahan
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th className="text-right">Awal (kg)</th>
                <th className="text-right">Terima (kg)</th>
                <th className="text-right">Pakai (kg)</th>
                <th className="text-right">Stok Kini (kg)</th>
                <th className="text-right">Sak @50kg</th>
                <th className="text-right">Cakupan</th>
                <th className="text-right">Titik Pesan</th>
                <th className="text-right">Maks Pakan</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {inv.items.map((item) => (
                <tr key={item.code}>
                  <td>
                    <strong>{item.name}</strong>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{formatRp(item.price_per_kg)}/kg</div>
                  </td>
                  <td className="text-right mono">{formatNum(item.initial_stock_kg, 0)}</td>
                  <td className="text-right mono">{formatNum(item.received_kg, 0)}</td>
                  <td className="text-right mono">{formatNum(item.used_kg, 1)}</td>
                  <td className="text-right mono" style={{ fontWeight: 800 }}>{formatNum(item.current_kg, 1)}</td>
                  <td className="text-right mono">{formatNum(item.current_sak50, 1)}</td>
                  <td className="text-right mono"><strong>{item.coverage_days} hr</strong></td>
                  <td className="text-right mono">{item.reorder_point_kg.toLocaleString('id-ID')} kg</td>
                  <td className="text-right mono">{item.max_feed_sak50} sak</td>
                  <td>
                    <span className={`badge ${item.status === 'Aman' ? 'badge-ok' : item.status === 'Pesan Ulang' ? 'badge-warn' : 'badge-danger'}`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Procurement Simulator & Recent Receipts */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calculator size={17} color="#173b2d" /> Simulasi Kebutuhan Pengadaan Bahan
              </h3>
              <p className="card-desc">Hitung kekurangan bahan & estimasi dana belanja untuk target produksi (mis. 400 sak atau 1.000 sak).</p>
            </div>
          </div>

          <div className="form-grid-3" style={{ marginBottom: 14 }}>
            <div className="field">
              <label>Target Jumlah Sak</label>
              <input type="number" min="10" step="10" value={simTargetSacks} onChange={(e) => setSimTargetSacks(e.target.value)} />
            </div>
            <div className="field">
              <label>Berat per Sak</label>
              <select value={simSackWeight} onChange={(e) => setSimSackWeight(Number(e.target.value))}>
                <option value={50}>50 kg / sak</option>
                <option value={25}>25 kg / sak</option>
              </select>
            </div>
            <div className="field">
              <label>Varian Target</label>
              <select value={simVariant} onChange={(e) => setSimVariant(e.target.value)}>
                <option value="Grower">Grower</option>
                <option value="Starter">Starter</option>
                <option value="Finisher">Finisher</option>
              </select>
            </div>
          </div>

          {simResult && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 13 }}>
                <span>Total Pakan Target: <strong className="mono">{simResult.total_feed_kg.toLocaleString('id-ID')} kg</strong></span>
                <span className="badge badge-amber badge-warn mono">Estimasi Belanja: {formatRp(simResult.total_procurement_cost_rp)}</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Bahan</th>
                      <th className="text-right">Butuh (kg)</th>
                      <th className="text-right">Kurang (kg)</th>
                      <th className="text-right">Biaya Beli</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simResult.requirements.map((r) => (
                      <tr key={r.code}>
                        <td>
                          {r.sufficient ? <CheckCircle2 size={13} color="#1f6f4a" style={{ marginRight: 5 }} /> : <AlertCircle size={13} color="#b43627" style={{ marginRight: 5 }} />}
                          <strong>{r.name}</strong>
                        </td>
                        <td className="text-right mono">{formatNum(r.needed_kg, 0)}</td>
                        <td className="text-right mono" style={{ color: r.deficit_kg > 0 ? 'var(--status-danger)' : 'var(--status-ok)', fontWeight: 700 }}>
                          {r.deficit_kg > 0 ? `-${formatNum(r.deficit_kg, 0)}` : 'Cukup'}
                        </td>
                        <td className="text-right mono">{r.estimated_cost_rp > 0 ? formatRp(r.estimated_cost_rp) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Riwayat Penerimaan Bahan Baku</h3>
              <p className="card-desc">Kedatangan dari Kapal Surabaya–Nabire, Albert/Labene, Pak Erens, & Kios 77</p>
            </div>
          </div>

          <div className="table-wrap" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Bahan</th>
                  <th className="text-right">Berat (kg)</th>
                  <th>Pemasok & Dokumen</th>
                  <th style={{ width: 48, textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {inv.receipts.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.receipt_date}</td>
                    <td><strong>{r.material_code}</strong></td>
                    <td className="text-right mono" style={{ fontWeight: 700 }}>{formatNum(r.weight_kg, 0)} kg</td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>{r.supplier || '—'}</div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {r.lot_code || r.doc_number}
                      </div>
                      <span
                        className={`badge ${
                          (r.qc_gate_status || 'LULUS') === 'LULUS'
                            ? 'badge-ok'
                            : r.qc_gate_status === 'KARANTINA'
                            ? 'badge-warn'
                            : 'badge-danger'
                        }`}
                        style={{ marginTop: 3, fontSize: 10.5 }}
                      >
                        D1: {r.qc_gate_status || 'LULUS'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <RowActionMenu
                        label={`Aksi penerimaan ${r.doc_number || r.id}`}
                        items={[
                          {
                            label: 'Edit Penerimaan',
                            icon: Edit3,
                            hidden: !canEditReceipt,
                            onClick: () => openEditReceipt(r),
                          },
                          {
                            label: 'Hapus Penerimaan',
                            icon: Trash2,
                            danger: true,
                            divider: true,
                            hidden: !canDeleteReceipt,
                            onClick: () => handleDeleteReceipt(r),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* WO-12: Finished Goods Warehouse FEFO Ledger */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Package size={17} color="var(--brand-forest)" />
              Gudang Barang Jadi — Urutan FEFO (First Expired, First Out · WO-12)
            </h3>
            <p className="card-desc">
              Lot pakan jadi diurutkan otomatis berdasarkan tanggal kadaluarsa terdekat (+90 hari). Batch berstatus HOLD/REWORK/REJECTED terkunci dari penjualan.
            </p>
          </div>
          <span className="badge badge-info mono">{fefoLots.length} Lot Tercatat</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode Lot / Batch</th>
                <th>Varian</th>
                <th>Prod → Exp (FEFO)</th>
                <th className="text-right">Awal (sak25)</th>
                <th className="text-right">Terjual</th>
                <th className="text-right">Sisa Gudang</th>
                <th>Rilis QC</th>
                <th>Lacak</th>
              </tr>
            </thead>
            <tbody>
              {fefoLots.map((l) => (
                <tr key={l.id}>
                  <td className="mono"><strong>{l.batch_code}</strong></td>
                  <td>{l.variant}</td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {l.prod_date} → <strong>{l.expiry_date}</strong>
                    <div style={{ fontSize: 11, color: l.days_to_expiry <= 14 ? 'var(--status-danger)' : 'var(--ink-muted)' }}>
                      {l.days_to_expiry} hr ({l.fefo_priority})
                    </div>
                  </td>
                  <td className="text-right mono">{formatNum(l.initial_sak25, 1)}</td>
                  <td className="text-right mono">{formatNum(l.sold_sak25, 1)}</td>
                  <td className="text-right mono" style={{ fontWeight: 700 }}>{formatNum(l.remaining_sak25, 1)} sak</td>
                  <td>
                    <span className={`badge ${l.qc_release_status === 'RELEASED' ? 'badge-ok' : 'badge-danger'}`}>
                      {l.qc_release_status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setTraceBatchCode(l.batch_code)}
                    >
                      <GitBranch size={12} /> Lacak
                    </button>
                  </td>
                </tr>
              ))}
              {fefoLots.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    Belum ada lot pakan jadi di gudang. Lot akan tercatat otomatis saat batch produksi baru disimpan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Receipt Modal (with WO-06 Gate D1 QC) */}
      {showReceiptModal && (
        <div className="modal-backdrop" onClick={() => { setShowReceiptModal(false); setEditingReceiptId(null); }}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleReceiptSubmit}>
            <div className="modal-header">
              <h3 className="card-title">
                {editingReceiptId ? 'Edit & Verifikasi Penerimaan Bahan Baku (Gate D1)' : 'Catat Penerimaan Bahan Baku & Inspeksi Gate D1'}
              </h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setShowReceiptModal(false); setEditingReceiptId(null); }}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Tanggal Terima</label>
                  <input type="date" value={receiptForm.receipt_date} onChange={(e) => setReceiptForm({ ...receiptForm, receipt_date: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Bahan Baku</label>
                  <select value={receiptForm.material_code} onChange={(e) => setReceiptForm({ ...receiptForm, material_code: e.target.value })}>
                    <option value="JAGUNG">Jagung Kuning</option>
                    <option value="BEKATUL">Bekatul Murni</option>
                    <option value="TEPUNG_IKAN">Tepung Ikan Banyuwangi</option>
                    <option value="MINERAL10">Mineral-10</option>
                    <option value="PIGMIX">Pigmix</option>
                    <option value="LIGNOBOND">Lignobond</option>
                  </select>
                </div>
                <div className="field">
                  <label>Berat Diterima (kg)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={receiptForm.weight_kg}
                    onChange={(e) => setReceiptForm({ ...receiptForm, weight_kg: e.target.value, sacks_50kg: (Number(e.target.value) / 50).toFixed(1) })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Harga Satuan (Rp/kg)</label>
                  <input type="number" value={receiptForm.price_per_kg} onChange={(e) => setReceiptForm({ ...receiptForm, price_per_kg: e.target.value })} />
                </div>
                <div className="field">
                  <label>Pemasok</label>
                  <input value={receiptForm.supplier} onChange={(e) => setReceiptForm({ ...receiptForm, supplier: e.target.value })} placeholder="Albert / Labene / Pak Erens / Kios 77" />
                </div>
                <div className="field">
                  <label>No. Packing List / Surat Jalan</label>
                  <input value={receiptForm.doc_number} onChange={(e) => setReceiptForm({ ...receiptForm, doc_number: e.target.value })} placeholder="PL/SBY/..." />
                </div>
              </div>

              {/* Gate D1 QC Section */}
              <div className="sub-box-card" style={{ marginTop: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 8 }}>
                  Inspeksi Mutu Masuk — Gate D1 (Hanya status LULUS yang menambah stok siap pakai)
                </div>
                <div className="form-grid-3" style={{ gap: 8 }}>
                  <div className="field">
                    <label>Status Gate D1</label>
                    <select value={receiptForm.qc_gate_status} onChange={(e) => setReceiptForm({ ...receiptForm, qc_gate_status: e.target.value })}>
                      <option value="LULUS">LULUS (Masuk Stok)</option>
                      <option value="KARANTINA">KARANTINA (Tahan)</option>
                      <option value="TOLAK_RETUR">TOLAK / RETUR</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Kode Lot Bahan</label>
                    <input value={receiptForm.lot_code} onChange={(e) => setReceiptForm({ ...receiptForm, lot_code: e.target.value })} placeholder="Otomatis jika kosong" />
                  </div>
                  <div className="field">
                    <label>Kadar Air Masuk (%)</label>
                    <input type="number" step="0.1" value={receiptForm.moisture_pct} onChange={(e) => setReceiptForm({ ...receiptForm, moisture_pct: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>No. COA Pemasok</label>
                    <input value={receiptForm.coa_number} onChange={(e) => setReceiptForm({ ...receiptForm, coa_number: e.target.value })} placeholder="COA-..." />
                  </div>
                  <div className="field">
                    <label>Rapid Test Aflatoksin</label>
                    <select value={receiptForm.aflatoxin_rapid_test} onChange={(e) => setReceiptForm({ ...receiptForm, aflatoxin_rapid_test: e.target.value })}>
                      <option value="Negatif">Negatif (Aman)</option>
                      <option value="Batas Rendah">Batas Rendah (&lt;20 ppb)</option>
                      <option value="Positif">Positif (Tolak/Karantina)</option>
                    </select>
                  </div>
                  <div className="field" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5, fontSize: 12 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input type="checkbox" checked={receiptForm.visual_ok} onChange={(e) => setReceiptForm({ ...receiptForm, visual_ok: e.target.checked })} />
                      Visual OK (Tidak berjamur/kutu)
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input type="checkbox" checked={receiptForm.odor_ok} onChange={(e) => setReceiptForm({ ...receiptForm, odor_ok: e.target.checked })} />
                      Bau Normal (Tidak apek)
                    </label>
                  </div>
                </div>
                {receiptForm.qc_gate_status === 'TOLAK_RETUR' && !editingReceiptId && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 12, color: 'var(--status-danger)', fontWeight: 600 }}>
                    <input type="checkbox" checked={receiptForm.auto_create_ncr} onChange={(e) => setReceiptForm({ ...receiptForm, auto_create_ncr: e.target.checked })} />
                    Otomatis buat draf tiket NCR/CAPA pemasok di modul QMS
                  </label>
                )}
              </div>

              <div className="field" style={{ marginTop: 8 }}>
                <label>Catatan</label>
                <input value={receiptForm.notes} onChange={(e) => setReceiptForm({ ...receiptForm, notes: e.target.value })} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowReceiptModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Penerimaan</button>
            </div>
          </form>
        </div>
      )}

      {traceBatchCode && (
        <TraceabilityModal
          batchCode={traceBatchCode}
          onClose={() => setTraceBatchCode('')}
          onNotify={onNotify}
        />
      )}
    </>
  );
}
