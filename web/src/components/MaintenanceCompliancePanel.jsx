import React, { useEffect, useState } from 'react';
import {
  Gauge,
  Cog,
  ShieldCheck,
  Truck,
  Plus,
  ShoppingCart,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest, formatRp } from '../api/client';

const TODAY = () => new Date().toISOString().slice(0, 10);

export default function MaintenanceCompliancePanel({ mode = 'cal_parts', user, onNotify }) {
  const [calData, setCalData] = useState({ items: [], overdue_count: 0 });
  const [spData, setSpData] = useState({ items: [], low_stock_count: 0 });
  const [lotoItems, setLotoItems] = useState([]);
  const [bioItems, setBioItems] = useState([]);

  const [calForm, setCalForm] = useState({
    equipment_code: '',
    equipment_name: '',
    equipment_type: 'Timbangan',
    last_calibrated_date: TODAY(),
    next_due_date: '',
    tolerance_spec: '±0.2%',
    measured_error: '0.05%',
    status: 'Valid',
  });

  const [lotoForm, setLotoForm] = useState({
    check_date: TODAY(),
    shift: 'Shift 1',
    machine_code: 'AGR-LET180B',
    loto_verified: true,
    magnet_cleaned: true,
    screen_intact: true,
    apd_complete: true,
    single_pellet_rule_ok: true,
    emergency_stop_tested: true,
    notes: '',
  });

  const [bioForm, setBioForm] = useState({
    visit_date: TODAY(),
    vehicle_plate: '',
    driver_name: '',
    origin_location: 'Nabire',
    purpose: 'Pengiriman Bahan Baku',
    disinfectant_sprayed: true,
    footbath_used: true,
    asf_risk_level: 'Rendah',
    notes: '',
  });

  const canManageCal = ['admin', 'supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur'].includes(user?.role);

  async function loadAll() {
    try {
      if (mode === 'cal_parts') {
        const [cals, sps] = await Promise.all([apiRequest('/calibrations'), apiRequest('/spareparts')]);
        setCalData(cals);
        setSpData(sps);
      } else {
        const [lotos, bios] = await Promise.all([apiRequest('/safety-checklists'), apiRequest('/biosecurity')]);
        setLotoItems(lotos.items || []);
        setBioItems(bios.items || []);
      }
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    loadAll();
  }, [mode]);

  async function handleAddCal(e) {
    e.preventDefault();
    try {
      await apiRequest('/calibrations', { method: 'POST', body: calForm });
      onNotify?.('Jadwal kalibrasi alat ukur berhasil ditambahkan.');
      setCalForm((f) => ({ ...f, equipment_code: '', equipment_name: '' }));
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleAdjustPartQty(part, delta) {
    const nextQty = Math.max(0, Number(part.current_qty || 0) + delta);
    try {
      await apiRequest(`/spareparts/${part.id}`, { method: 'PATCH', body: { current_qty: nextQty } });
      onNotify?.(`Stok ${part.part_code} diperbarui menjadi ${nextQty} ${part.unit}.`);
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCreatePartPr(part) {
    const qtyNeed = Math.max(2, Number(part.min_stock_qty || 2) * 2 - Number(part.current_qty || 0));
    try {
      await apiRequest('/purchase-requests', {
        method: 'POST',
        body: {
          item_name: `${part.part_name} (${part.part_code})`,
          category: 'Suku Cadang Kritis',
          quantity: qtyNeed,
          unit: part.unit,
          estimated_cost: Number(part.unit_price_rp || 0) * qtyNeed,
          supplier: part.supplier || 'Maksindo Cakung',
          notes: `Reorder otomatis suku cadang kritis mesin ${part.machine_code || 'Pabrik'} (stok ${part.current_qty} <= min ${part.min_stock_qty}).`,
        },
      });
      onNotify?.(`FORM_PR suku cadang "${part.part_name}" (${qtyNeed} ${part.unit}) berhasil diajukan!`);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleSaveLoto(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/safety-checklists', { method: 'POST', body: lotoForm });
      onNotify?.(`Checklist LOTO ${res.item.shift} (${res.item.machine_code}) tersimpan — Status: ${res.item.overall_status}.`);
      setLotoForm((f) => ({ ...f, notes: '' }));
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleSaveBio(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/biosecurity', { method: 'POST', body: bioForm });
      onNotify?.(`Log Biosecurity ASF ${res.item.vehicle_plate} tersimpan (${res.item.cleared_to_enter ? 'IZIN MASUK' : 'DITOLAK'}).`);
      setBioForm((f) => ({ ...f, vehicle_plate: '', driver_name: '', notes: '' }));
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (mode === 'cal_parts') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Equipment Calibrations */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Gauge size={17} color="var(--brand-forest)" />
                Kalibrasi Alat Ukur — Timbangan, Moisture Meter &amp; Termometer (WO-10)
              </h3>
              <p className="card-desc">Menjamin akurasi timbangan sak 25/50 kg, takaran mikro premix, dan uji kadar air.</p>
            </div>
            <span className={`badge ${calData.overdue_count > 0 ? 'badge-danger' : 'badge-ok'} mono`}>
              {calData.items.length} Alat · {calData.overdue_count} Lewat Jadwal
            </span>
          </div>

          {canManageCal && (
            <form onSubmit={handleAddCal} className="sub-box-card" style={{ marginBottom: 14 }}>
              <div className="form-grid-3" style={{ gap: 10 }}>
                <div className="form-group">
                  <label>Nama Alat Ukur *</label>
                  <input value={calForm.equipment_name} onChange={(e) => setCalForm({ ...calForm, equipment_name: e.target.value })} placeholder="Timbangan Digital 50 kg" required />
                </div>
                <div className="form-group">
                  <label>Jenis</label>
                  <select value={calForm.equipment_type} onChange={(e) => setCalForm({ ...calForm, equipment_type: e.target.value })}>
                    <option value="Timbangan">Timbangan</option>
                    <option value="Moisture Meter">Moisture Meter</option>
                    <option value="Termometer">Termometer</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Jadwal Kalibrasi Berikutnya</label>
                  <input type="date" value={calForm.next_due_date} onChange={(e) => setCalForm({ ...calForm, next_due_date: e.target.value })} />
                </div>
              </div>
              <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Tambah Alat Kalibrasi</button>
              </div>
            </form>
          )}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kode &amp; Nama Alat</th>
                  <th>Jenis</th>
                  <th>Terakhir</th>
                  <th>Jatuh Tempo</th>
                  <th>Toleransi / Error</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {calData.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong className="mono">{c.equipment_code}</strong> — {c.equipment_name}
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{c.notes}</div>
                    </td>
                    <td>{c.equipment_type}</td>
                    <td className="mono">{c.last_calibrated_date || '—'}</td>
                    <td className="mono">{c.next_due_date || '—'}</td>
                    <td className="mono">{c.tolerance_spec} ({c.measured_error})</td>
                    <td>
                      <span className={`badge ${c.overdue ? 'badge-danger' : 'badge-ok'}`}>
                        {c.overdue ? 'LEWAT JADWAL' : c.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Critical Spareparts */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cog size={17} color="#c67a19" />
                Stok Suku Cadang Kritis — Die, Roller, Hammer, Screen &amp; V-Belt (WO-10)
              </h3>
              <p className="card-desc">Pantau stok minimum suku cadang aus cepat agar downtime mesin pelet dapat dicegah.</p>
            </div>
            <span className={`badge ${spData.low_stock_count > 0 ? 'badge-warn' : 'badge-ok'} mono`}>
              {spData.low_stock_count} Perlu Pesan Ulang
            </span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kode &amp; Suku Cadang</th>
                  <th>Mesin</th>
                  <th className="text-right">Stok / Min</th>
                  <th className="text-right">Est. Harga</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {spData.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong className="mono">{p.part_code}</strong> — {p.part_name}
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{p.category} · Pemasok: {p.supplier}</div>
                    </td>
                    <td className="mono">{p.machine_code || '—'}</td>
                    <td className="text-right mono">
                      <strong>{p.current_qty}</strong> / {p.min_stock_qty} {p.unit}
                    </td>
                    <td className="text-right mono">{formatRp(p.unit_price_rp)}</td>
                    <td>
                      <span className={`badge ${p.needs_reorder ? 'badge-danger' : 'badge-ok'}`}>
                        {p.stock_status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {canManageCal && (
                          <>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleAdjustPartQty(p, -1)}>-1</button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleAdjustPartQty(p, 1)}>+1</button>
                          </>
                        )}
                        {p.needs_reorder && (
                          <button type="button" className="btn btn-amber btn-sm" onClick={() => handleCreatePartPr(p)}>
                            <ShoppingCart size={12} /> PR
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Shift LOTO Safety Checklist */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={17} color="var(--brand-forest)" />
              Checklist K3 Pra-Shift: LOTO, Magnet, Saringan &amp; Aturan PLN 7,7 kVA (WO-10)
            </h3>
            <p className="card-desc">Wajib diisi tiap pergantian shift sebelum menyalakan mesin pelet (maksimal 1 mesin pelet RUN per shift pada PLN 7,7 kVA).</p>
          </div>
        </div>

        <form onSubmit={handleSaveLoto} className="sub-box-card" style={{ marginBottom: 14 }}>
          <div className="form-grid-3" style={{ gap: 10, marginBottom: 10 }}>
            <div className="form-group">
              <label>Tanggal</label>
              <input type="date" value={lotoForm.check_date} onChange={(e) => setLotoForm({ ...lotoForm, check_date: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Shift</label>
              <select value={lotoForm.shift} onChange={(e) => setLotoForm({ ...lotoForm, shift: e.target.value })}>
                <option value="Shift 1">Shift 1 (07:30–11:30)</option>
                <option value="Shift 2">Shift 2 (11:30–15:30)</option>
                <option value="Shift 3">Shift 3 (17:30–21:30)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Mesin Pelet Aktif (1/Shift)</label>
              <select value={lotoForm.machine_code} onChange={(e) => setLotoForm({ ...lotoForm, machine_code: e.target.value })}>
                <option value="AGR-LET180B">Mesin 1 — AGR-LET180B</option>
                <option value="AGR-LET160B-1">Mesin 2 — AGR-LET160B #1</option>
                <option value="AGR-LET160B-2">Mesin 3 — AGR-LET160B #2</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12.5, marginBottom: 10 }}>
            {[
              ['loto_verified', 'LOTO & Panel Listrik Aman'],
              ['magnet_cleaned', 'Magnet Penangkap Logam Bersih'],
              ['screen_intact', 'Saringan / Screen Utuh'],
              ['apd_complete', 'APD Operator Lengkap'],
              ['single_pellet_rule_ok', 'Aturan 1 Mesin Pelet/Shift (7,7 kVA)'],
              ['emergency_stop_tested', 'Tombol Emergency Stop Siap'],
            ].map(([k, lbl]) => (
              <label key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(lotoForm[k])}
                  onChange={(e) => setLotoForm({ ...lotoForm, [k]: e.target.checked })}
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              value={lotoForm.notes}
              onChange={(e) => setLotoForm({ ...lotoForm, notes: e.target.value })}
              placeholder="Catatan temuan shift..."
              style={{ flex: 1, minWidth: 200 }}
            />
            <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Simpan Checklist Shift</button>
          </div>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal &amp; Shift</th>
                <th>Mesin</th>
                <th>LOTO / Magnet / Screen / APD / 7,7kVA</th>
                <th>Status</th>
                <th>Pemeriksa</th>
              </tr>
            </thead>
            <tbody>
              {lotoItems.map((x) => (
                <tr key={x.id}>
                  <td className="mono">{x.check_date} · <strong>{x.shift}</strong></td>
                  <td className="mono">{x.machine_code}</td>
                  <td style={{ fontSize: 12 }}>
                    LOTO:{x.loto_verified ? '✓' : '✕'} · Magnet:{x.magnet_cleaned ? '✓' : '✕'} · Screen:{x.screen_intact ? '✓' : '✕'} · APD:{x.apd_complete ? '✓' : '✕'} · 1-Mesin:{x.single_pellet_rule_ok ? '✓' : '✕'}
                  </td>
                  <td>
                    <span className={`badge ${x.overall_status === 'AMAN' ? 'badge-ok' : 'badge-danger'}`}>
                      {x.overall_status}
                    </span>
                  </td>
                  <td>{x.checked_by}</td>
                </tr>
              ))}
              {lotoItems.length === 0 && (
                <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Belum ada catatan checklist pra-shift.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vehicle ASF Biosecurity Logs */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Truck size={17} color="#dc2626" />
              Log Biosecurity Armada &amp; Pencegahan ASF (WO-10)
            </h3>
            <p className="card-desc">Catat penyemprotan disinfektan kendaraan bahan baku/pengambil pakan dan penggunaan footbath di gerbang Wonorejo.</p>
          </div>
        </div>

        <form onSubmit={handleSaveBio} className="sub-box-card" style={{ marginBottom: 14 }}>
          <div className="form-grid-3" style={{ gap: 10 }}>
            <div className="form-group">
              <label>No. Polisi / Armada *</label>
              <input value={bioForm.vehicle_plate} onChange={(e) => setBioForm({ ...bioForm, vehicle_plate: e.target.value })} placeholder="PA 8123 KM" required />
            </div>
            <div className="form-group">
              <label>Sopir &amp; Asal</label>
              <input value={bioForm.driver_name} onChange={(e) => setBioForm({ ...bioForm, driver_name: e.target.value })} placeholder="Nama sopir" />
            </div>
            <div className="form-group">
              <label>Tujuan Kunjungan</label>
              <select value={bioForm.purpose} onChange={(e) => setBioForm({ ...bioForm, purpose: e.target.value })}>
                <option value="Pengiriman Bahan Baku">Pengiriman Bahan Baku</option>
                <option value="Pengambilan Pakan">Pengambilan Pakan</option>
                <option value="Tamu / Kunjungan">Tamu / Kunjungan</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', marginTop: 10, fontSize: 12.5 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input type="checkbox" checked={bioForm.disinfectant_sprayed} onChange={(e) => setBioForm({ ...bioForm, disinfectant_sprayed: e.target.checked })} />
              Disemprot Disinfektan Roda/Bak
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input type="checkbox" checked={bioForm.footbath_used} onChange={(e) => setBioForm({ ...bioForm, footbath_used: e.target.checked })} />
              Sopir Lewat Footbath
            </label>
            <select value={bioForm.asf_risk_level} onChange={(e) => setBioForm({ ...bioForm, asf_risk_level: e.target.value })} style={{ padding: '4px 8px', fontSize: 12 }}>
              <option value="Rendah">Risiko ASF: Rendah</option>
              <option value="Sedang">Risiko ASF: Sedang</option>
              <option value="Tinggi">Risiko ASF: Tinggi (Tolak Masuk)</option>
            </select>
            <button type="submit" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>
              <Plus size={14} /> Catat Biosecurity
            </button>
          </div>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Armada &amp; Sopir</th>
                <th>Tujuan</th>
                <th>Disinfektan / Footbath</th>
                <th>Risiko ASF</th>
                <th>Keputusan</th>
              </tr>
            </thead>
            <tbody>
              {bioItems.map((b) => (
                <tr key={b.id}>
                  <td className="mono">{b.visit_date} {b.visit_time}</td>
                  <td><strong className="mono">{b.vehicle_plate}</strong> · {b.driver_name || '—'}</td>
                  <td>{b.purpose}</td>
                  <td style={{ fontSize: 12 }}>Semprot: {b.disinfectant_sprayed ? '✓' : '✕'} · Footbath: {b.footbath_used ? '✓' : '✕'}</td>
                  <td><span className={`badge ${b.asf_risk_level === 'Tinggi' ? 'badge-danger' : b.asf_risk_level === 'Sedang' ? 'badge-warn' : 'badge-ok'}`}>{b.asf_risk_level}</span></td>
                  <td>
                    <span className={`badge ${b.cleared_to_enter ? 'badge-ok' : 'badge-danger'}`}>
                      {b.cleared_to_enter ? 'IZIN MASUK' : 'DITOLAK'}
                    </span>
                  </td>
                </tr>
              ))}
              {bioItems.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Belum ada log biosecurity armada.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
