import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, ArrowRight, Smartphone } from 'lucide-react';
import { apiRequest, saveAuth } from '../api/client';

export default function LoginPage({ onLoginSuccess, onOpenApkModal }) {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState('theo');
  const [pin, setPin] = useState('1234');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest('/auth/users')
      .then((d) => {
        setUsers(d.users || []);
        if (d.users?.length) setSelectedUser(d.users[0].username);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const auth = await apiRequest('/auth/login', {
        method: 'POST',
        body: { username: selectedUser, pin },
      });
      saveAuth(auth);
      onLoginSuccess(auth);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand-pane">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <img
              src="/marten-logo.jpg"
              alt="Logo Pabrik Pakan MARTEN PT Kampung Papua Global"
              style={{ width: 92, height: 92, borderRadius: 16, objectFit: 'cover', background: '#f5f2eb' }}
            />
            <div>
              <h1 style={{ color: '#ffffff', fontSize: 26, fontWeight: 800, lineHeight: 1.2 }}>
                MARTEN Feed Mill
              </h1>
              <p style={{ color: 'rgba(247,245,240,0.78)', fontSize: 14, marginTop: 6 }}>
                Sistem Manajemen Pabrik Pakan Terpadu
                <br />
                <strong>PT Kampung Papua Global (KPG)</strong>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5, color: 'rgba(247,245,240,0.78)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} color="#ffd799" />
              <span>Lokasi Operasional: Wonorejo, Nabire, Papua Tengah</span>
            </div>
            <div>Sinkron Formulasi ME v9.1 · Kalkulator Mixing & SOP Lignobond Air Panas · Gudang & Penjualan · PLN 7.7/23 kVA · 4W1H</div>
            {onOpenApkModal && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenApkModal}
                style={{
                  marginTop: 6,
                  alignSelf: 'flex-start',
                  background: 'rgba(255, 255, 255, 0.14)',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 215, 153, 0.42)',
                  padding: '8px 13px',
                }}
              >
                <Smartphone size={15} color="#ffd799" />
                Unduh Aplikasi Android (.apk) &amp; Panduan Pasang
              </button>
            )}
          </div>
        </div>

        <form className="login-form-pane" onSubmit={handleSubmit}>
          <div>
            <h2 style={{ fontSize: 21, fontWeight: 800 }}>Masuk ke Sistem MARTEN</h2>
            <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 4 }}>
              Pilih akun tim KPG sesuai peran operasional Anda (PIN bawaan demo: <span className="mono">1234</span>).
            </p>
          </div>

          <div className="role-pill-grid">
            {users.map((u) => (
              <button
                type="button"
                key={u.username}
                className={`role-pill ${selectedUser === u.username ? 'selected' : ''}`}
                onClick={() => setSelectedUser(u.username)}
              >
                <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink-primary)' }}>{u.full_name}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>{u.title}</div>
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="login-pin">PIN Akses ({selectedUser})</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-pin"
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Masukkan PIN"
                required
              />
            </div>
          </div>

          {error && (
            <div style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger)', padding: '9px 12px', borderRadius: 8, fontSize: 13, fontWeight: 600 }}>
              {error}
            </div>
          )}

          <button id="login-submit-btn" type="submit" className="btn btn-primary" disabled={submitting} style={{ padding: '11px 16px', fontSize: 14 }}>
            <Lock size={15} />
            {submitting ? 'Memverifikasi...' : 'Masuk Dashboard'}
            <ArrowRight size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
