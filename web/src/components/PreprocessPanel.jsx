import React, { useEffect, useState } from 'react';
import { Flame, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useConfirm } from './ConfirmDialog';

const TODAY = () => new Date().toISOString().slice(0, 10);

export default function PreprocessPanel({ user, onNotify }) {
  const confirm = useConfirm();
  const [data, setData] = useState({ logs: [], summary: { total: 0, alarms: 0 } });
  const [form, setForm] = useState({
    log_date: TODAY(),
    process_type: 'Pengeringan Jagung',
    batch_code: '',
    material_code: 'JAGUNG',
    wet_weight_kg: 200,
    dry_weight_kg: 178,
    moisture_start_pct: 21.5,
    moisture_end_pct: 13.2,
    ph_value: '',
    temp_c: 45,
    duration_hours: 6,
    notes: '',
  });

  const canDelete = ['admin', 'supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur'].includes(user?.role);

  async function load() {
    try {
      const res = await apiRequest('/preprocess');
      setData(res);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/preprocess', { method: 'POST', body: form });
      onNotify?.(
        res.log.alarm_flag
          ? `Log pra-olah tersimpan dengan ALARM: Kadar air akhir ${res.log.moisture_end_pct}% (>14%) atau pH di luar batas!`
          : `Log ${res.log.process_type} tersimpan.`
      );
      setForm((f) => ({ ...f, notes: '' }));
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function requestDelete(id) {
    const ok = await confirm({
      title: 'Hapus Log Pra-Olah Bahan?',
      message: 'Catatan pengeringan/fermentasi ini akan dihapus permanen.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus',
    });
    if (!ok) return;
    try {
      await apiRequest(`/preprocess/${id}`, { method: 'DELETE' });
      onNotify?.('Log pra-olah dihapus.');
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  const moistureAlarmPreview =
    /pengeringan/i.test(form.process_type) && form.moisture_end_pct !== '' && Number(form.moisture_end_pct) > 14;

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={17} color="#c67a19" />
            Log Pra-Olah Bahan — Pengeringan Jagung &amp; Fermentasi EM4 (WO-07 / FBD Blok 4)
          </h3>
          <p className="card-desc">
            Catat susut basah→kering, kadar air awal→akhir (alarm otomatis bila <strong>&gt; 14%</strong>), pH &amp; suhu EM4, tertaut ke kode batch produksi.
          </p>
        </div>
        <span className={`badge ${data.summary.alarms > 0 ? 'badge-danger' : 'badge-ok'} mono`}>
          {data.summary.total} Log · {data.summary.alarms} Alarm KA/pH
        </span>
      </div>

      <form onSubmit={handleSubmit} className="sub-box-card" style={{ marginBottom: 14 }}>
        <div className="form-grid-3" style={{ gap: 10 }}>
          <div className="form-group">
            <label>Tanggal</label>
            <input type="date" value={form.log_date} onChange={(e) => setForm({ ...form, log_date: e.target.value })} required />
          </div>
          <div className="form-group">
            <label>Jenis Pra-Olah</label>
            <select value={form.process_type} onChange={(e) => setForm({ ...form, process_type: e.target.value })}>
              <option value="Pengeringan Jagung">Pengeringan Jagung (Target KA ≤14%)</option>
              <option value="Fermentasi EM4">Fermentasi EM4 (Target pH 3.5–5.0)</option>
            </select>
          </div>
          <div className="form-group">
            <label>Kode Batch Tujuan (opsional)</label>
            <input value={form.batch_code} onChange={(e) => setForm({ ...form, batch_code: e.target.value })} placeholder="MRT-20261210-01" />
          </div>
          <div className="form-group">
            <label>Bahan Baku</label>
            <select value={form.material_code} onChange={(e) => setForm({ ...form, material_code: e.target.value })}>
              <option value="JAGUNG">JAGUNG</option>
              <option value="BEKATUL">BEKATUL</option>
              <option value="TEPUNG_IKAN">TEPUNG_IKAN</option>
            </select>
          </div>
          <div className="form-group">
            <label>Berat Basah (kg)</label>
            <input type="number" step="0.5" value={form.wet_weight_kg} onChange={(e) => setForm({ ...form, wet_weight_kg: Number(e.target.value) })} />
          </div>
          <div className="form-group">
            <label>Berat Kering / Hasil (kg)</label>
            <input type="number" step="0.5" value={form.dry_weight_kg} onChange={(e) => setForm({ ...form, dry_weight_kg: Number(e.target.value) })} />
          </div>
          <div className="form-group">
            <label>KA Awal (%)</label>
            <input type="number" step="0.1" value={form.moisture_start_pct} onChange={(e) => setForm({ ...form, moisture_start_pct: e.target.value })} />
          </div>
          <div className="form-group">
            <label>KA Akhir (%) — Alarm &gt;14%</label>
            <input type="number" step="0.1" value={form.moisture_end_pct} onChange={(e) => setForm({ ...form, moisture_end_pct: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Durasi (Jam)</label>
            <input type="number" step="0.5" value={form.duration_hours} onChange={(e) => setForm({ ...form, duration_hours: Number(e.target.value) })} />
          </div>
          {/fermentasi/i.test(form.process_type) && (
            <>
              <div className="form-group">
                <label>pH Fermentasi (3.5–5.0)</label>
                <input type="number" step="0.1" value={form.ph_value} onChange={(e) => setForm({ ...form, ph_value: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Suhu (°C)</label>
                <input type="number" step="0.5" value={form.temp_c} onChange={(e) => setForm({ ...form, temp_c: e.target.value })} />
              </div>
            </>
          )}
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label>Catatan</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Jemur Green House / oven pengering" />
          </div>
        </div>

        {moistureAlarmPreview && (
          <div className="alert-banner warn" style={{ marginTop: 10 }}>
            <AlertTriangle size={15} />
            <span>Peringatan: Kadar air akhir <strong>{form.moisture_end_pct}%</strong> melebihi batas aman <strong>14%</strong>. Lanjutkan pengeringan sebelum giling!</span>
          </div>
        )}

        <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={14} /> Simpan Log Pra-Olah
          </button>
        </div>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Proses &amp; Bahan</th>
              <th>Batch</th>
              <th className="text-right">Basah → Kering</th>
              <th className="text-right">KA Awal → Akhir</th>
              <th className="text-right">Durasi / pH</th>
              <th>Status</th>
              {canDelete && <th>Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {data.logs.map((l) => (
              <tr key={l.id}>
                <td className="mono">{l.log_date}</td>
                <td>
                  <strong>{l.process_type}</strong>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{l.material_code} · Op: {l.operator_name}</div>
                </td>
                <td className="mono">{l.batch_code || '—'}</td>
                <td className="text-right mono">{l.wet_weight_kg} → {l.dry_weight_kg} kg</td>
                <td className="text-right mono">{l.moisture_start_pct ?? '—'}% → <strong>{l.moisture_end_pct ?? '—'}%</strong></td>
                <td className="text-right mono">{l.duration_hours} jam {l.ph_value ? `· pH ${l.ph_value}` : ''}</td>
                <td>
                  <span className={`badge ${l.alarm_flag ? 'badge-danger' : 'badge-ok'}`}>
                    {l.alarm_flag ? 'ALARM (>14%)' : 'AMAN'}
                  </span>
                </td>
                {canDelete && (
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => requestDelete(l.id)}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {data.logs.length === 0 && (
              <tr>
                <td colSpan={canDelete ? 8 : 7} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                  Belum ada catatan pra-olah bahan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
