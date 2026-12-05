import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function ChangePinModal({ currentUser, onClose, onNotify }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (newPin !== confirmPin) {
      onNotify?.('Konfirmasi PIN baru tidak cocok.', true);
      return;
    }
    if (!/^\d{4,8}$/.test(newPin.trim())) {
      onNotify?.('PIN baru harus 4–8 digit angka.', true);
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/auth/change-pin', {
        method: 'POST',
        body: { current_pin: currentPin.trim(), new_pin: newPin.trim() },
      });
      onNotify?.('PIN akun berhasil diperbarui & dicatat di Audit Trail!');
      onClose?.();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <KeyRound size={18} color="var(--brand-amber)" />
            <div>
              <h3 className="card-title">Ganti PIN Akses Akun</h3>
              <p className="card-desc">
                {currentUser?.full_name} ({currentUser?.title})
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <div style={{ padding: 10, borderRadius: 9, background: 'var(--brand-forest-soft)', fontSize: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
            <ShieldCheck size={16} color="var(--brand-forest)" />
            <span>PIN dienkripsi menggunakan <strong>scrypt</strong> di server dan perubahan dicatat pada Audit Trail KPG.</span>
          </div>

          <div className="field">
            <label>PIN Saat Ini</label>
            <input
              type="password"
              inputMode="numeric"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="Masukkan PIN lama (bawaan: 1234)"
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label>PIN Baru (4–8 digit)</label>
              <input
                type="password"
                inputMode="numeric"
                minLength={4}
                maxLength={8}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Contoh: 2468"
                required
              />
            </div>
            <div className="field">
              <label>Ulangi PIN Baru</label>
              <input
                type="password"
                inputMode="numeric"
                minLength={4}
                maxLength={8}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Ketik ulang PIN baru"
                required
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan PIN Baru'}
          </button>
        </div>
      </form>
    </div>
  );
}
