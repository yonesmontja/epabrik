import React, { useEffect, useState } from 'react';
import {
  FlaskConical,
  ShieldCheck,
  Plus,
  ExternalLink,
  Trash2,
  AlertTriangle,
  FolderOpen,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useConfirm } from './ConfirmDialog';

const TODAY = () => new Date().toISOString().slice(0, 10);

export default function QmsLabRegulatoryPanel({ user, onNotify }) {
  const confirm = useConfirm();
  const [labData, setLabData] = useState(null);
  const [regData, setRegData] = useState(null);

  const [labForm, setLabForm] = useState({
    test_date: TODAY(),
    batch_code: '',
    lab_name: 'Lab Uji Mutu Pakan Eksternal',
    sample_code: '',
    variant: 'Grower',
    cp_pct: 17.4,
    fat_pct: 4.5,
    cf_pct: 5.8,
    ash_pct: 7.2,
    moisture_pct: 10.6,
    aflatoxin_ppb: 12,
    mixer_cv_pct: 6.5,
    pdi_pct: 94.0,
    notes: '',
  });

  const canManageLab = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'].includes(user?.role);
  const canManageReg = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur'].includes(user?.role);

  async function loadAll() {
    try {
      const [labs, regs] = await Promise.all([apiRequest('/lab-tests'), apiRequest('/regulatory')]);
      setLabData(labs);
      setRegData(regs);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAddLab(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/lab-tests', { method: 'POST', body: labForm });
      onNotify?.(
        `Hasil lab disimpan (${res.result.sni_compliant ? 'PATUH SNI' : `DEVIASI: ${res.evaluation.issues.join(', ')}`}).`
      );
      setLabForm((f) => ({ ...f, sample_code: '', notes: '' }));
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleUpdateReg(item, patch) {
    try {
      await apiRequest(`/regulatory/${item.id}`, { method: 'PATCH', body: patch });
      onNotify?.(`Status izin ${item.reg_code} diperbarui.`);
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function requestDeleteLab(id) {
    const ok = await confirm({
      title: 'Hapus Hasil Uji Lab Eksternal?',
      message: 'Catatan proksimat lab ini akan dihapus permanen.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus',
    });
    if (!ok) return;
    try {
      await apiRequest(`/lab-tests/${id}`, { method: 'DELETE' });
      onNotify?.('Hasil uji lab dihapus.');
      loadAll();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 18 }}>
      {/* WO-08: External Lab Proximate vs SNI */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FlaskConical size={17} color="var(--brand-forest)" />
              Hasil Uji Lab Proksimat Eksternal vs Target Formula &amp; SNI (WO-08)
            </h3>
            <p className="card-desc">
              Validasi otomatis PK (Starter ≥18%, Grower ≥16%, Finisher ≥14%), Serat Kasar ≤8%, KA ≤14%, Aflatoksin ≤50 ppb &amp; CV Mixer &lt;10%.
            </p>
          </div>
          {labData?.summary && (
            <span className={`badge ${labData.summary.non_compliant > 0 ? 'badge-warn' : 'badge-ok'} mono`}>
              Kepatuhan SNI: {labData.summary.compliance_rate_pct}% ({labData.summary.compliant}/{labData.summary.total})
            </span>
          )}
        </div>

        {canManageLab && (
          <form onSubmit={handleAddLab} className="sub-box-card" style={{ marginBottom: 14 }}>
            <div className="form-grid-3" style={{ gap: 10 }}>
              <div className="form-group">
                <label>Tanggal Lab</label>
                <input type="date" value={labForm.test_date} onChange={(e) => setLabForm({ ...labForm, test_date: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Kode Batch</label>
                <input value={labForm.batch_code} onChange={(e) => setLabForm({ ...labForm, batch_code: e.target.value })} placeholder="MRT-20261210-01" />
              </div>
              <div className="form-group">
                <label>Varian</label>
                <select value={labForm.variant} onChange={(e) => setLabForm({ ...labForm, variant: e.target.value })}>
                  <option value="Starter">Starter (PK ≥18%)</option>
                  <option value="Grower">Grower (PK ≥16%)</option>
                  <option value="Finisher">Finisher (PK ≥14%)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Nama Lab</label>
                <input value={labForm.lab_name} onChange={(e) => setLabForm({ ...labForm, lab_name: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Protein Kasar — PK (%)</label>
                <input type="number" step="0.1" value={labForm.cp_pct} onChange={(e) => setLabForm({ ...labForm, cp_pct: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Serat Kasar — SK (≤8%)</label>
                <input type="number" step="0.1" value={labForm.cf_pct} onChange={(e) => setLabForm({ ...labForm, cf_pct: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Kadar Air — KA (≤14%)</label>
                <input type="number" step="0.1" value={labForm.moisture_pct} onChange={(e) => setLabForm({ ...labForm, moisture_pct: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Aflatoksin (ppb, ≤50)</label>
                <input type="number" step="0.5" value={labForm.aflatoxin_ppb} onChange={(e) => setLabForm({ ...labForm, aflatoxin_ppb: e.target.value })} />
              </div>
              <div className="form-group">
                <label>CV Mixer (%, &lt;10%)</label>
                <input type="number" step="0.1" value={labForm.mixer_cv_pct} onChange={(e) => setLabForm({ ...labForm, mixer_cv_pct: e.target.value })} />
              </div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} /> Catat Hasil Lab Proksimat
              </button>
            </div>
          </form>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Batch &amp; Lab</th>
                <th className="text-right">PK %</th>
                <th className="text-right">SK %</th>
                <th className="text-right">KA %</th>
                <th className="text-right">Aflatoksin</th>
                <th className="text-right">CV Mixer</th>
                <th>SNI</th>
                {canManageLab && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {(labData?.results || []).map((r) => (
                <tr key={r.id}>
                  <td className="mono">{r.test_date}</td>
                  <td>
                    <strong className="mono">{r.batch_code || '—'}</strong> ({r.variant})
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{r.lab_name}</div>
                  </td>
                  <td className="text-right mono">{r.cp_pct ?? '—'}%</td>
                  <td className="text-right mono">{r.cf_pct ?? '—'}%</td>
                  <td className="text-right mono">{r.moisture_pct ?? '—'}%</td>
                  <td className="text-right mono">{r.aflatoxin_ppb ?? '—'} ppb</td>
                  <td className="text-right mono">{r.mixer_cv_pct ?? '—'}%</td>
                  <td>
                    <span className={`badge ${r.sni_compliant ? 'badge-ok' : 'badge-danger'}`}>
                      {r.sni_compliant ? 'PATUH SNI' : 'DEVIASI'}
                    </span>
                  </td>
                  {canManageLab && (
                    <td>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => requestDeleteLab(r.id)}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {(!labData?.results || labData.results.length === 0) && (
                <tr>
                  <td colSpan={canManageLab ? 9 : 8} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    Belum ada hasil uji lab eksternal.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* WO-13: Regulatory Compliance Tracker */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={17} color="#1d4ed8" />
              Tracker Regulasi, Perizinan &amp; Sertifikasi (WO-13)
            </h3>
            <p className="card-desc">
              Terhubung ke folder Google Drive <strong>08_SDM_SOP/Izin_dan_Legalitas</strong> dengan peringatan otomatis <strong>AUTO-04</strong> 60 hari sebelum kadaluarsa.
            </p>
          </div>
          {regData?.legal_folder_url && (
            <a
              className="btn btn-outline btn-sm"
              href={regData.legal_folder_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FolderOpen size={14} /> Buka Izin_dan_Legalitas
            </a>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode &amp; Dokumen Izin</th>
                <th>Instansi</th>
                <th>No. Registrasi</th>
                <th>Berlaku s/d</th>
                <th>Status</th>
                <th>Bukti</th>
              </tr>
            </thead>
            <tbody>
              {(regData?.items || []).map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong className="mono">{item.reg_code}</strong> — {item.title}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>PIC: {item.pic_name} · {item.notes}</div>
                  </td>
                  <td>{item.authority}</td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {canManageReg ? (
                      <input
                        defaultValue={item.registration_no || ''}
                        placeholder="Isi No. Izin"
                        style={{ padding: '4px 7px', fontSize: 12, width: 150 }}
                        onBlur={(e) => {
                          if (e.target.value !== (item.registration_no || '')) {
                            handleUpdateReg(item, { registration_no: e.target.value });
                          }
                        }}
                      />
                    ) : (
                      item.registration_no || '—'
                    )}
                  </td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    <div>{item.expiry_date || '—'}</div>
                    {item.expiry_alert && (
                      <span className="badge badge-danger" style={{ marginTop: 3 }}>
                        <AlertTriangle size={11} /> {item.days_to_expiry} hr
                      </span>
                    )}
                  </td>
                  <td>
                    {canManageReg ? (
                      <select
                        value={item.status}
                        onChange={(e) => handleUpdateReg(item, { status: e.target.value })}
                        style={{ padding: '4px 7px', fontSize: 12 }}
                      >
                        <option value="Belum Mulai">Belum Mulai</option>
                        <option value="Persiapan">Persiapan</option>
                        <option value="Diajukan">Diajukan</option>
                        <option value="Aktif">Aktif</option>
                        <option value="Akan Kadaluarsa">Akan Kadaluarsa</option>
                        <option value="Kadaluarsa">Kadaluarsa</option>
                      </select>
                    ) : (
                      <span className={`badge ${item.status === 'Aktif' ? 'badge-ok' : 'badge-warn'}`}>{item.status}</span>
                    )}
                  </td>
                  <td>
                    {item.gdrive_file_url && (
                      <a
                        className="btn btn-outline btn-sm"
                        href={item.gdrive_file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink size={12} /> Drive
                      </a>
                    )}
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
