import React, { useEffect, useState } from 'react';
import { Plus, UserPlus, FileText, CheckCircle2, Printer, Edit3, Trash2 } from 'lucide-react';
import { apiRequest, formatNum, formatRp } from '../api/client';
import { canDo } from '../utils/rbac';
import PrintDocumentsModal from '../components/PrintDocumentsModal';
import RowActionMenu from '../components/RowActionMenu';
import { useConfirm } from '../components/ConfirmDialog';

export default function PenjualanPage({ currentUser, rbac, onNotify }) {
  const confirm = useConfirm();
  const canViewPr = canDo(rbac, 'view_pr');
  const canViewExpenses = canDo(rbac, 'view_cash_expenses');
  const canInputExpense = canDo(rbac, 'input_sales_expense');

  const [tab, setTab] = useState('ledger');
  const [sales, setSales] = useState(null);
  const [prData, setPrData] = useState({ theo_budget_limit_rp: 2500000, requests: [] });

  const [showSaleModal, setShowSaleModal] = useState(false);
  const [editingSaleId, setEditingSaleId] = useState(null);
  const [showCustModal, setShowCustModal] = useState(false);
  const [showPrModal, setShowPrModal] = useState(false);
  const [printRow, setPrintRow] = useState(null);

  const canEditSale = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur', 'keuangan'].includes(currentUser?.role);
  const canDelete = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur'].includes(currentUser?.role);

  const EMPTY_SALE = {
    tx_date: new Date().toISOString().slice(0, 10),
    customer_name: '',
    tx_type: 'Order',
    variant: 'Grower',
    batch_code: 'AUTO_FEFO',
    sak_25kg: 1,
    sak_50kg: 0,
    price_25kg: 270000,
    price_50kg: 530000,
    total_amount: '',
    payment_status: 'Lunas',
    pic_name: currentUser?.full_name || 'Jidon',
    notes: '',
  };

  const [saleForm, setSaleForm] = useState(EMPTY_SALE);

  const [custForm, setCustForm] = useState({
    name: '',
    phone: '',
    location: 'Nabire',
    tier: 'P1',
    pig_count: 15,
    monthly_need_sak25: 6,
    notes: '',
  });

  const [prForm, setPrForm] = useState({
    item_name: '',
    category: 'Bahan Baku',
    quantity: 1,
    unit: 'unit',
    estimated_cost: 500000,
    supplier: '',
    notes: '',
  });

  async function loadAll() {
    try {
      const s = await apiRequest('/sales');
      setSales(s);
      if (canViewPr) {
        const p = await apiRequest('/purchase-requests');
        setPrData(p);
      }
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    loadAll();
  }, [canViewPr]);

  function openEditSale(row) {
    setEditingSaleId(row.id);
    setSaleForm({
      tx_date: row.tx_date || EMPTY_SALE.tx_date,
      customer_name: row.customer_name || '',
      tx_type: row.tx_type || 'Order',
      variant: row.variant || 'Grower',
      batch_code: row.batch_code || '',
      sak_25kg: row.sak_25kg ?? 0,
      sak_50kg: row.sak_50kg ?? 0,
      price_25kg: row.price_25kg ?? 270000,
      price_50kg: row.price_50kg ?? 530000,
      total_amount: row.total_amount ?? '',
      payment_status: row.payment_status || 'Lunas',
      pic_name: row.pic_name || currentUser?.full_name || 'Jidon',
      notes: row.notes || '',
    });
    setShowSaleModal(true);
  }

  async function submitSale(e) {
    e.preventDefault();
    try {
      if (editingSaleId) {
        await apiRequest(`/sales/${editingSaleId}`, { method: 'PATCH', body: saleForm });
        onNotify?.('Transaksi penjualan / kas diperbarui!');
      } else {
        await apiRequest('/sales', { method: 'POST', body: saleForm });
        onNotify?.('Transaksi penjualan / kas berhasil dicatat!');
      }
      setShowSaleModal(false);
      setEditingSaleId(null);
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function deleteSale(row) {
    const ok = await confirm({
      title: 'Hapus Transaksi Penjualan',
      highlight: `${row.customer_name} · ${row.tx_date}`,
      message: 'Transaksi penjualan / kas ini akan dihapus permanen dari buku besar KPG.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Transaksi',
    });
    if (!ok) return;
    try {
      await apiRequest(`/sales/${row.id}`, { method: 'DELETE' });
      onNotify?.('Transaksi dihapus.');
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function submitCustomer(e) {
    e.preventDefault();
    try {
      await apiRequest('/customers', { method: 'POST', body: custForm });
      onNotify?.(`Pelanggan ${custForm.name} ditambahkan ke daftar CRM Nabire.`);
      setShowCustModal(false);
      setCustForm({ name: '', phone: '', location: 'Nabire', tier: 'P1', pig_count: 15, monthly_need_sak25: 6, notes: '' });
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function submitPr(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/purchase-requests', { method: 'POST', body: prForm });
      onNotify?.(`PR ${res.request.pr_number} dibuat -> jalur persetujuan: ${res.request.approval_tier}`);
      setShowPrModal(false);
      setPrForm({ item_name: '', category: 'Bahan Baku', quantity: 1, unit: 'unit', estimated_cost: 500000, supplier: '', notes: '' });
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function updatePrStatus(id, status) {
    try {
      await apiRequest(`/purchase-requests/${id}`, {
        method: 'PATCH',
        body: { status, approved_by: currentUser?.full_name || 'Theo' },
      });
      onNotify?.(`Status PR diperbarui menjadi: ${status}`);
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function deletePr(pr) {
    const ok = await confirm({
      title: 'Hapus Purchase Request',
      highlight: `${pr.pr_number} · ${pr.item_name}`,
      message: 'Permintaan pembelian ini akan dihapus permanen dari daftar pengajuan KPG.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus PR',
    });
    if (!ok) return;
    try {
      await apiRequest(`/purchase-requests/${pr.id}`, { method: 'DELETE' });
      onNotify?.(`PR ${pr.pr_number} dihapus.`);
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (!sales) return <div className="card">Memuat data penjualan, pelanggan, & keuangan KPG...</div>;

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Pendapatan (Debit)</span>
          <div className="kpi-value mono" style={{ fontSize: 20, color: 'var(--status-ok)' }}>{formatRp(sales.total_revenue_rp)}</div>
          <div className="kpi-meta mono">{formatNum(sales.total_order_sak25, 0)} sak @25kg · {formatNum(sales.total_order_sak50, 0)} sak @50kg</div>
        </div>
        {canViewExpenses && !sales.expenses_restricted && (
          <>
            <div className="kpi-card">
              <span className="kpi-label">Biaya Ongkir & Operasional (Kredit)</span>
              <div className="kpi-value mono" style={{ fontSize: 20, color: 'var(--status-danger)' }}>{formatRp(sales.total_expense_rp)}</div>
              <div className="kpi-meta">BBM, sewa mobil antar, perbaikan ban</div>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Saldo Kas Bersih (UM Closingan)</span>
              <div className="kpi-value mono" style={{ fontSize: 20 }}>{formatRp(sales.cash_balance_rp)}</div>
              <div className="kpi-meta">Terpisah dari pakan inhouse babi KPG</div>
            </div>
          </>
        )}
        <div className="kpi-card">
          <span className="kpi-label">Basis Pelanggan & Sampel</span>
          <div className="kpi-value mono">{sales.customers.length} peternak</div>
          <div className="kpi-meta">{sales.total_samples_sak25} sak @25kg sampel uji coba keluar</div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="tabs">
          <button className={`tab-btn ${tab === 'ledger' ? 'active' : ''}`} onClick={() => setTab('ledger')}>
            {canViewExpenses ? 'Buku Kas & Penjualan' : 'Order & Sampel Penjualan'} ({sales.ledger?.length ?? sales.transaction_count})
          </button>
          <button className={`tab-btn ${tab === 'customers' ? 'active' : ''}`} onClick={() => setTab('customers')}>
            Pelanggan P1/P2 & Agen ({sales.customers.length})
          </button>
          {canViewPr && (
            <button className={`tab-btn ${tab === 'pr' ? 'active' : ''}`} onClick={() => setTab('pr')}>
              Purchase Request / FORM_PR ({prData.requests.length})
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {tab === 'ledger' && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowSaleModal(true)}>
              <Plus size={15} /> Catat Penjualan / Kas
            </button>
          )}
          {tab === 'customers' && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowCustModal(true)}>
              <UserPlus size={15} /> Tambah Pelanggan
            </button>
          )}
          {tab === 'pr' && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowPrModal(true)}>
              <FileText size={15} /> Ajukan FORM_PR ke Shanti
            </button>
          )}
        </div>
      </div>

      {tab === 'ledger' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Buku Kas Penjualan Pakan MARTEN (PIC: Jidon & Shanti)</h2>
              <p className="card-desc">Sinkron format Laporan Penjualan Pakan & UM Closingan bulanan.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Pelanggan / Keterangan</th>
                  <th>Jenis</th>
                  <th className="text-right">25 kg</th>
                  <th className="text-right">50 kg</th>
                  <th className="text-right">Debit (Masuk)</th>
                  <th className="text-right">Kredit (Keluar)</th>
                  <th className="text-right">Saldo</th>
                  <th>Status &amp; Catatan</th>
                  <th style={{ width: 48, textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {sales.ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="mono">{row.tx_date}</td>
                    <td>
                      <strong>{row.customer_name}</strong>
                      {row.batch_code && (
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--brand-forest)', fontWeight: 700 }}>
                          Lot: {row.batch_code}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${row.tx_type.includes('Order') ? 'badge-ok' : row.tx_type === 'Marketing' ? 'badge-info' : 'badge-warn'}`}>
                        {row.tx_type}
                      </span>
                    </td>
                    <td className="text-right mono">{row.sak_25kg || '—'}</td>
                    <td className="text-right mono">{row.sak_50kg || '—'}</td>
                    <td className="text-right mono" style={{ color: row.debit > 0 ? 'var(--status-ok)' : 'var(--ink-muted)', fontWeight: row.debit > 0 ? 700 : 400 }}>
                      {row.debit > 0 ? formatRp(row.debit) : '—'}
                    </td>
                    <td className="text-right mono" style={{ color: row.credit > 0 ? 'var(--status-danger)' : 'var(--ink-muted)', fontWeight: row.credit > 0 ? 700 : 400 }}>
                      {row.credit > 0 ? formatRp(row.credit) : '—'}
                    </td>
                    <td className="text-right mono" style={{ fontWeight: 700 }}>{formatRp(row.running_balance)}</td>
                    <td>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{row.payment_status}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{row.notes || '—'}</div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <RowActionMenu
                        label={`Aksi transaksi ${row.customer_name}`}
                        items={[
                          {
                            label: 'Edit Transaksi',
                            icon: Edit3,
                            hidden: !canEditSale,
                            onClick: () => openEditSale(row),
                          },
                          {
                            label: 'Cetak Nota & SJ',
                            icon: Printer,
                            onClick: () => setPrintRow(row),
                          },
                          {
                            label: 'Hapus Transaksi',
                            icon: Trash2,
                            danger: true,
                            divider: true,
                            hidden: !canDelete,
                            onClick: () => deleteSale(row),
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
      )}

      {printRow && (
        <PrintDocumentsModal mode="invoice" record={printRow} onClose={() => setPrintRow(null)} />
      )}

      {tab === 'customers' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Daftar Pelanggan Sasaran P1/P2, Distributor & Agen Konsinyasi</h2>
              <p className="card-desc">Target 4W1H: minimal 20 peternak aktif di Nabire & Kaliharapan + 1–2 agen konsinyasi.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nama Peternak / Mitra</th>
                  <th>Kategori</th>
                  <th>Lokasi</th>
                  <th>No. HP / WA</th>
                  <th className="text-right">Populasi Babi</th>
                  <th className="text-right">Potensi / Bln</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {sales.customers.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>
                      <span className={`badge ${c.tier === 'Distributor' || c.tier === 'Agen Konsinyasi' ? 'badge-info' : c.tier === 'P1' ? 'badge-ok' : 'badge-neutral'}`}>
                        {c.tier}
                      </span>
                    </td>
                    <td>{c.location}</td>
                    <td className="mono">{c.phone}</td>
                    <td className="text-right mono">{c.pig_count} ekor</td>
                    <td className="text-right mono"><strong>{c.monthly_need_sak25} sak</strong></td>
                    <td style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{c.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pr' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Purchase Request (FORM_PR) — Matriks Wewenang Belanja</h2>
              <p className="card-desc">
                Batas wewenang Theo: ≤ <strong className="mono">{formatRp(prData.theo_budget_limit_rp)}</strong> · Di atas batas otomatis diekalasi ke <strong>Pak Eng Go</strong> (tembusan Dion & Shanti).
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>No. PR & Tanggal</th>
                  <th>Item & Pemasok</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Estimasi Biaya</th>
                  <th>Wewenang</th>
                  <th>Status</th>
                  <th style={{ width: 48, textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {prData.requests.map((pr) => (
                  <tr key={pr.id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>{pr.pr_number}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{pr.req_date} · oleh {pr.requested_by}</div>
                    </td>
                    <td>
                      <strong>{pr.item_name}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{pr.category} · {pr.supplier || 'TBD'}</div>
                    </td>
                    <td className="text-right mono">{pr.quantity} {pr.unit}</td>
                    <td className="text-right mono" style={{ fontWeight: 700 }}>{formatRp(pr.estimated_cost)}</td>
                    <td>
                      <span className={`badge ${pr.approval_tier === 'Pak Eng Go' ? 'badge-danger' : 'badge-info'}`}>
                        {pr.approval_tier}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${pr.status === 'Disetujui' || pr.status === 'Dibeli' ? 'badge-ok' : pr.status === 'Menunggu Eskalasi' ? 'badge-warn' : 'badge-neutral'}`}>
                        {pr.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <RowActionMenu
                        label={`Aksi PR ${pr.pr_number}`}
                        items={[
                          {
                            label: 'Setujui PR',
                            icon: CheckCircle2,
                            hidden: pr.status === 'Disetujui',
                            onClick: () => updatePrStatus(pr.id, 'Disetujui'),
                          },
                          {
                            label: 'Tandai Dibeli',
                            icon: CheckCircle2,
                            hidden: pr.status === 'Dibeli',
                            onClick: () => updatePrStatus(pr.id, 'Dibeli'),
                          },
                          {
                            label: 'Hapus PR',
                            icon: Trash2,
                            danger: true,
                            divider: true,
                            hidden: !canDelete,
                            onClick: () => deletePr(pr),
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
      )}

      {/* Sale Modal */}
      {showSaleModal && (
        <div className="modal-backdrop" onClick={() => { setShowSaleModal(false); setEditingSaleId(null); }}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitSale}>
            <div className="modal-header">
              <h3 className="card-title">
                {editingSaleId ? 'Edit & Verifikasi Transaksi Penjualan / Kas' : 'Catat Penjualan / Sampel / Biaya Kas'}
              </h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setShowSaleModal(false); setEditingSaleId(null); }}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Tanggal</label>
                  <input type="date" value={saleForm.tx_date} onChange={(e) => setSaleForm({ ...saleForm, tx_date: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Jenis Transaksi</label>
                  <select value={saleForm.tx_type} onChange={(e) => setSaleForm({ ...saleForm, tx_type: e.target.value })}>
                    <option value="Order">Order Pelanggan (Masuk Kas)</option>
                    <option value="Order Distributor">Order Distributor (Rp 255.000/sak)</option>
                    <option value="Marketing">Sampel Marketing (Rp 0)</option>
                    {canInputExpense && <option value="Ongkir">Biaya Ongkir (Keluar Kas)</option>}
                    {canInputExpense && <option value="Operasional">Biaya Operasional / BBM (Keluar Kas)</option>}
                  </select>
                </div>
                <div className="field">
                  <label>Pelanggan / Keterangan</label>
                  <input value={saleForm.customer_name} onChange={(e) => setSaleForm({ ...saleForm, customer_name: e.target.value })} placeholder="Nama peternak / Isi Bensin" required />
                </div>
                <div className="field">
                  <label>Status Pembayaran</label>
                  <select value={saleForm.payment_status} onChange={(e) => setSaleForm({ ...saleForm, payment_status: e.target.value })}>
                    <option value="Lunas">Lunas</option>
                    <option value="Titip Jidon">Titip Jidon</option>
                    <option value="Titip Dion">Titip Dion</option>
                    <option value="Piutang">Piutang / Tempo</option>
                  </select>
                </div>
              </div>

              {(saleForm.tx_type.includes('Order') || saleForm.tx_type === 'Marketing') ? (
                <>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label>Kode Lot / Batch Pakan (FEFO — Wajib untuk Penelusuran Recall)</label>
                    <select
                      value={saleForm.batch_code || 'AUTO_FEFO'}
                      onChange={(e) => setSaleForm({ ...saleForm, batch_code: e.target.value })}
                    >
                      <option value="AUTO_FEFO">Otomatis Pilih Lot FEFO Tertua (RELEASED)</option>
                      {(sales?.available_lots || []).map((l) => (
                        <option key={l.batch_code} value={l.batch_code}>
                          {l.batch_code} · {l.variant} · Sisa {l.remaining_sak25} sak25 (Exp {l.expiry_date})
                        </option>
                      ))}
                      <option value="">Tanpa Lot (Transaksi Non-Stok)</option>
                    </select>
                  </div>
                  <div className="form-grid">
                    <div className="field"><label>Jumlah Sak 25 kg</label><input type="number" step="0.5" value={saleForm.sak_25kg} onChange={(e) => setSaleForm({ ...saleForm, sak_25kg: e.target.value })} /></div>
                    <div className="field"><label>Harga / Sak 25 kg (Rp)</label><input type="number" value={saleForm.price_25kg} onChange={(e) => setSaleForm({ ...saleForm, price_25kg: e.target.value })} /></div>
                    <div className="field"><label>Jumlah Sak 50 kg</label><input type="number" step="0.5" value={saleForm.sak_50kg} onChange={(e) => setSaleForm({ ...saleForm, sak_50kg: e.target.value })} /></div>
                    <div className="field"><label>Harga / Sak 50 kg (Rp)</label><input type="number" value={saleForm.price_50kg} onChange={(e) => setSaleForm({ ...saleForm, price_50kg: e.target.value })} /></div>
                  </div>
                </>
              ) : (
                <div className="field">
                  <label>Nominal Biaya Keluar (Rp)</label>
                  <input type="number" value={saleForm.total_amount} onChange={(e) => setSaleForm({ ...saleForm, total_amount: e.target.value })} required />
                </div>
              )}

              <div className="field">
                <label>Catatan</label>
                <input value={saleForm.notes} onChange={(e) => setSaleForm({ ...saleForm, notes: e.target.value })} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowSaleModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Transaksi</button>
            </div>
          </form>
        </div>
      )}

      {/* Customer Modal */}
      {showCustModal && (
        <div className="modal-backdrop" onClick={() => setShowCustModal(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitCustomer}>
            <div className="modal-header">
              <h3 className="card-title">Tambah Pelanggan / Prospek Peternak</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCustModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Nama Peternak / Kios</label><input value={custForm.name} onChange={(e) => setCustForm({ ...custForm, name: e.target.value })} required /></div>
                <div className="field"><label>No. HP / WhatsApp</label><input value={custForm.phone} onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })} /></div>
                <div className="field"><label>Lokasi</label><input value={custForm.location} onChange={(e) => setCustForm({ ...custForm, location: e.target.value })} /></div>
                <div className="field">
                  <label>Kategori</label>
                  <select value={custForm.tier} onChange={(e) => setCustForm({ ...custForm, tier: e.target.value })}>
                    <option value="P1">Prioritas 1 (P1)</option>
                    <option value="P2">Prioritas 2 (P2)</option>
                    <option value="Distributor">Distributor</option>
                    <option value="Agen Konsinyasi">Agen Konsinyasi</option>
                  </select>
                </div>
                <div className="field"><label>Jumlah Babi (ekor)</label><input type="number" value={custForm.pig_count} onChange={(e) => setCustForm({ ...custForm, pig_count: e.target.value })} /></div>
                <div className="field"><label>Kebutuhan (sak 25kg/bln)</label><input type="number" value={custForm.monthly_need_sak25} onChange={(e) => setCustForm({ ...custForm, monthly_need_sak25: e.target.value })} /></div>
              </div>
              <div className="field"><label>Catatan</label><input value={custForm.notes} onChange={(e) => setCustForm({ ...custForm, notes: e.target.value })} /></div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowCustModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Pelanggan</button>
            </div>
          </form>
        </div>
      )}

      {/* PR Modal */}
      {showPrModal && (
        <div className="modal-backdrop" onClick={() => setShowPrModal(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitPr}>
            <div className="modal-header">
              <h3 className="card-title">Ajukan Purchase Request (FORM_PR ke Shanti)</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPrModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Nama Barang / Jasa</label><input value={prForm.item_name} onChange={(e) => setPrForm({ ...prForm, item_name: e.target.value })} required /></div>
                <div className="field">
                  <label>Kategori</label>
                  <select value={prForm.category} onChange={(e) => setPrForm({ ...prForm, category: e.target.value })}>
                    <option value="Bahan Baku">Bahan Baku</option>
                    <option value="Listrik & Alat">Listrik & Alat</option>
                    <option value="K3 & Produksi">K3 & Produksi</option>
                    <option value="Pengeringan">Pengeringan</option>
                  </select>
                </div>
                <div className="field"><label>Jumlah</label><input type="number" value={prForm.quantity} onChange={(e) => setPrForm({ ...prForm, quantity: e.target.value })} /></div>
                <div className="field"><label>Satuan</label><input value={prForm.unit} onChange={(e) => setPrForm({ ...prForm, unit: e.target.value })} /></div>
                <div className="field"><label>Estimasi Biaya (Rp)</label><input type="number" value={prForm.estimated_cost} onChange={(e) => setPrForm({ ...prForm, estimated_cost: e.target.value })} required /></div>
                <div className="field"><label>Pemasok</label><input value={prForm.supplier} onChange={(e) => setPrForm({ ...prForm, supplier: e.target.value })} /></div>
              </div>
              <div className="field"><label>Alasan / Catatan</label><input value={prForm.notes} onChange={(e) => setPrForm({ ...prForm, notes: e.target.value })} /></div>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)', background: 'var(--bg-surface-subtle)', padding: 10, borderRadius: 8 }}>
                Jalur otomatis: {Number(prForm.estimated_cost) > prData.theo_budget_limit_rp ? 'Eskalasi ke Pak Eng Go (di atas batas Rp 2,5 jt)' : 'Persetujuan langsung oleh Theo (dalam batas anggaran)'}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowPrModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Kirim FORM_PR</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
