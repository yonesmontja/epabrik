import React, { useEffect, useState } from 'react';
import {
  Settings,
  User,
  KeyRound,
  LogOut,
  ShieldCheck,
  Activity,
  RefreshCw,
  Search,
  CheckCircle2,
  X,
  Phone,
  Briefcase,
  Award,
  BadgeCheck,
  Users,
  UserPlus,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useConfirm } from './ConfirmDialog';

const AUDIT_ADMIN_ROLES = new Set(['admin', 'direktur', 'manajer_proyek']);

const ROLE_LABELS = {
  admin: 'Super Admin (100% Akses)',
  direktur: 'Direktur PT KPG',
  manajer_proyek: 'Manajer Proyek & Formulator',
  pj_pabrik: 'Penanggung Jawab Pabrik (PJ)',
  supervisor: 'Supervisor Lapangan',
  keuangan: 'Pengadaan & Keuangan',
  penjualan: 'Penjualan & Pemasaran',
  operator: 'Operator Pabrik Bersertifikat',
  staf_uji_coba: 'Staf Lapangan (Uji Coba)',
};

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    const normalized = String(iso).includes('T') ? iso : String(iso).replace(' ', 'T') + 'Z';
    return new Date(normalized).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

function getActionBadgeClass(action) {
  const a = String(action || '').toUpperCase();
  if (a.includes('DELETE') || a.includes('EMERGENCY')) return 'badge-danger';
  if (a.includes('LOGIN') || a.includes('CREATE') || a.includes('SYNC')) return 'badge-ok';
  if (a.includes('CHANGE_PIN') || a.includes('LOGOUT') || a.includes('HOLD')) return 'badge-warn';
  return 'badge-info';
}

export default function AccountSettingsModal({ currentUser, rbac, onClose, onLogout, onNotify }) {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState('profile');
  const [meData, setMeData] = useState(null);
  const [loadingMe, setLoadingMe] = useState(true);

  // Change PIN form state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  // Admin activity logs state
  const [logsData, setLogsData] = useState({ logs: [], actors: [], is_admin: false });
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [actorFilter, setActorFilter] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');

  // Super Admin user management state
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminRoles, setAdminRoles] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    username: '',
    full_name: '',
    role: 'operator',
    title: '',
    pin: '1234',
    phone: '',
    certified_operator: false,
  });
  const [savingUser, setSavingUser] = useState(false);

  const isSuperAdmin = Boolean(meData?.is_super_admin ?? (currentUser?.role === 'admin' || rbac?.is_super_admin));
  const isAdmin = Boolean(meData?.is_admin ?? AUDIT_ADMIN_ROLES.has(currentUser?.role));
  const profile = meData?.profile || currentUser || {};
  const permissions = meData?.permissions || [];

  const initials = (profile.full_name || 'KPG')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function loadProfile() {
    setLoadingMe(true);
    try {
      const res = await apiRequest('/auth/me');
      setMeData(res);
    } catch {
      setMeData(null);
    } finally {
      setLoadingMe(false);
    }
  }

  async function loadLogs(actor = actorFilter, q = logSearch) {
    setLoadingLogs(true);
    try {
      const params = new URLSearchParams({ limit: '150' });
      if (actor && actor !== 'ALL') params.set('actor', actor);
      if (q.trim()) params.set('q', q.trim());
      const res = await apiRequest(`/audit-logs?${params.toString()}`);
      setLogsData(res);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoadingLogs(false);
    }
  }

  async function loadAdminUsers() {
    if (!isSuperAdmin) return;
    setLoadingUsers(true);
    try {
      const res = await apiRequest('/admin/users');
      setAdminUsers(res.users || []);
      setAdminRoles(res.roles || []);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoadingUsers(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, []);

  useEffect(() => {
    if (activeTab === 'activity') {
      loadLogs();
    } else if (activeTab === 'users' && isSuperAdmin) {
      loadAdminUsers();
    }
  }, [activeTab, actorFilter, isSuperAdmin]);

  async function handleCreateUser(e) {
    e.preventDefault();
    if (!newUserForm.username.trim() || !newUserForm.full_name.trim()) {
      onNotify?.('Username dan nama lengkap wajib diisi.', true);
      return;
    }
    setSavingUser(true);
    try {
      await apiRequest('/admin/users', { method: 'POST', body: newUserForm });
      onNotify?.(`Akun "${newUserForm.full_name}" berhasil ditambahkan!`);
      setNewUserForm({
        username: '',
        full_name: '',
        role: 'operator',
        title: '',
        pin: '1234',
        phone: '',
        certified_operator: false,
      });
      await loadAdminUsers();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSavingUser(false);
    }
  }

  async function handleUpdateUserRole(u, nextRole) {
    try {
      await apiRequest(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: { role: nextRole },
      });
      onNotify?.(`Role ${u.full_name} diperbarui ke ${ROLE_LABELS[nextRole] || nextRole}.`);
      await loadAdminUsers();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleToggleUserActive(u) {
    try {
      await apiRequest(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: { active: !u.active },
      });
      onNotify?.(`Status akun ${u.full_name} → ${!u.active ? 'Aktif' : 'Nonaktif'}.`);
      await loadAdminUsers();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleResetUserPin(u) {
    const ok = await confirm({
      title: 'Reset PIN ke Default (1234)?',
      highlight: `${u.full_name} (@${u.username})`,
      message: 'PIN login pengguna ini akan direset menjadi 1234. Pengguna dapat menggantinya sendiri setelah masuk.',
      variant: 'warning',
      confirmLabel: 'Ya, Reset ke 1234',
    });
    if (!ok) return;
    try {
      await apiRequest(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: { reset_pin: '1234' },
      });
      onNotify?.(`PIN ${u.full_name} berhasil direset ke 1234.`);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteUser(u) {
    const ok = await confirm({
      title: 'Hapus Akun Pengguna?',
      highlight: `${u.full_name} (@${u.username})`,
      message: 'Akun ini akan dihapus permanen dan tidak dapat masuk lagi ke sistem.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Akun',
    });
    if (!ok) return;
    try {
      await apiRequest(`/admin/users/${u.id}`, { method: 'DELETE' });
      onNotify?.(`Akun ${u.full_name} telah dihapus.`);
      await loadAdminUsers();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleChangePinSubmit(e) {
    e.preventDefault();
    if (newPin !== confirmPin) {
      onNotify?.('Konfirmasi Key / PIN baru tidak cocok.', true);
      return;
    }
    if (!/^\d{4,8}$/.test(newPin.trim())) {
      onNotify?.('Key / PIN baru harus 4–8 digit angka.', true);
      return;
    }
    setSavingPin(true);
    try {
      await apiRequest('/auth/change-pin', {
        method: 'POST',
        body: { current_pin: currentPin.trim(), new_pin: newPin.trim() },
      });
      onNotify?.('Key / PIN akun berhasil diperbarui & dicatat pada Log Aktivitas!');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSavingPin(false);
    }
  }

  async function handleLogoutClick() {
    const ok = await confirm({
      title: 'Keluar dari Akun?',
      highlight: `${profile.full_name} (${ROLE_LABELS[profile.role] || profile.role})`,
      message: 'Sesi Anda saat ini akan diakhiri dan dicatat pada Log Aktivitas. Anda dapat masuk kembali kapan saja atau berganti akun.',
      variant: 'warning',
      confirmLabel: 'Ya, Keluar Sekarang',
    });
    if (!ok) return;
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // tetap lanjut logout di sisi klien
    }
    onClose?.();
    onLogout?.();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: activeTab === 'activity' || activeTab === 'users' ? 920 : 640, width: '96%' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div
              className="user-avatar"
              style={{ width: 42, height: 42, fontSize: 15, flexShrink: 0 }}
            >
              {initials}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <h3 className="card-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Settings size={16} /> Pengaturan Akun &amp; Profil
                </h3>
                <span className={`badge ${isSuperAdmin ? 'badge-ok' : isAdmin ? 'badge-warn' : 'badge-info'}`}>
                  {ROLE_LABELS[profile.role] || profile.role || 'User'}
                </span>
              </div>
              <p className="card-desc" style={{ marginTop: 2 }}>
                {profile.full_name} (@{profile.username}) · {profile.title || 'Tim PT KPG'}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Tutup pengaturan">
            <X size={16} />
          </button>
        </div>

        {/* Navigation Tabs inside Settings Modal */}
        <div style={{ padding: '12px 20px 0' }}>
          <div className="tabs" style={{ marginBottom: 0 }}>
            <button
              id="settings-tab-profile"
              type="button"
              className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <User size={14} /> Profil &amp; Role
            </button>
            <button
              id="settings-tab-security"
              type="button"
              className={`tab-btn ${activeTab === 'security' ? 'active' : ''}`}
              onClick={() => setActiveTab('security')}
            >
              <KeyRound size={14} /> Ganti Key / PIN &amp; Keluar
            </button>
            {isAdmin && (
              <button
                id="settings-tab-activity"
                type="button"
                className={`tab-btn ${activeTab === 'activity' ? 'active' : ''}`}
                onClick={() => setActiveTab('activity')}
              >
                <Activity size={14} /> Log Aktivitas Semua User
              </button>
            )}
            {isSuperAdmin && (
              <button
                id="settings-tab-users"
                type="button"
                className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <Users size={14} /> Kelola User &amp; Role (Admin)
              </button>
            )}
          </div>
        </div>

        <div className="modal-body" style={{ maxHeight: '68vh', overflowY: 'auto' }}>
          {/* TAB 1: PROFILE & ROLE DETAILS */}
          {activeTab === 'profile' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {loadingMe ? (
                <div className="sub-box-card">Memuat detail profil pengguna...</div>
              ) : (
                <>
                  <div className="sub-box-card">
                    <div className="sub-box-head" style={{ marginBottom: 10 }}>
                      <div className="sub-box-title">Identitas &amp; Peran Akun Aktif</div>
                      {profile.certified_operator && (
                        <span className="badge badge-ok">
                          <BadgeCheck size={12} /> Operator Tersertifikasi
                        </span>
                      )}
                    </div>
                    <div className="form-grid" style={{ gap: 10, fontSize: 13 }}>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>Nama Lengkap</div>
                        <div style={{ fontWeight: 700 }}>{profile.full_name || '—'}</div>
                      </div>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>Username Login</div>
                        <div className="mono" style={{ fontWeight: 700 }}>@{profile.username || '—'}</div>
                      </div>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>Role Sistem</div>
                        <div style={{ fontWeight: 700, color: 'var(--brand-forest)' }}>
                          {ROLE_LABELS[profile.role] || profile.role || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>Jabatan / Fungsi</div>
                        <div style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Briefcase size={13} /> {profile.title || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>Departemen &amp; Tahap</div>
                        <div style={{ fontWeight: 600 }}>
                          {profile.department || '—'} · {profile.employment_stage || 'Aktif'}
                        </div>
                      </div>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>No. HP / WhatsApp</div>
                        <div className="mono" style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Phone size={12} /> {profile.phone || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>Otoritas Persetujuan</div>
                        <div style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Award size={13} /> {profile.authority_level || 'Operasional Standar'}
                        </div>
                      </div>
                      <div>
                        <div className="muted" style={{ fontSize: 11.5 }}>Total Aktivitas Tercatat</div>
                        <div className="mono" style={{ fontWeight: 700 }}>
                          {meData?.my_activity_count ?? 0} aktivitas
                        </div>
                      </div>
                    </div>
                    {profile.functions?.length > 0 && (
                      <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                        <div className="muted" style={{ fontSize: 11.5, marginBottom: 6 }}>Fungsi Utama di Pabrik:</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {profile.functions.map((fn, idx) => (
                            <span key={idx} className="badge badge-info" style={{ fontWeight: 500 }}>{fn}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="sub-box-card">
                    <div className="sub-box-title" style={{ marginBottom: 8 }}>Hak Akses Role Aktif (RBAC)</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {permissions.map((perm, idx) => (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                          <CheckCircle2 size={14} color="var(--brand-forest)" style={{ flexShrink: 0 }} />
                          <span>{perm}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: CHANGE KEY / PIN & LOGOUT */}
          {activeTab === 'security' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <form className="sub-box-card" onSubmit={handleChangePinSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <KeyRound size={17} color="var(--brand-amber)" />
                  <div>
                    <div className="sub-box-title">Ganti Key / PIN Akses Akun</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      Enkripsi <strong>scrypt</strong> di server · perubahan otomatis dicatat pada Audit Trail.
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label>Key / PIN Saat Ini</label>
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
                    <label>Key / PIN Baru (4–8 digit)</label>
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
                    <label>Ulangi Key / PIN Baru</label>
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

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingPin}>
                    <ShieldCheck size={14} /> {savingPin ? 'Menyimpan...' : 'Simpan Key / PIN Baru'}
                  </button>
                </div>
              </form>

              <div
                className="sub-box-card"
                style={{
                  borderColor: 'rgba(220, 38, 38, 0.28)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div className="sub-box-title" style={{ color: 'var(--status-danger)' }}>
                    Keluar / Ganti Akun (Logout)
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                    Akhiri sesi <strong>{profile.full_name}</strong> dengan aman dan kembali ke layar masuk PIN.
                  </div>
                </div>
                <button
                  id="btn-settings-logout"
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleLogoutClick}
                >
                  <LogOut size={14} /> Keluar / Logout
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: ADMIN ALL-USERS ACTIVITY LOG */}
          {activeTab === 'activity' && isAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: 1 }}>
                  <select
                    value={actorFilter}
                    onChange={(e) => setActorFilter(e.target.value)}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-input)',
                      color: 'var(--ink-primary)',
                      fontSize: 12.5,
                    }}
                  >
                    <option value="ALL">Semua Pengguna ({(logsData.actors || []).length})</option>
                    {(logsData.actors || []).map((a) => (
                      <option key={a.username} value={a.username}>
                        {a.full_name} (@{a.username})
                      </option>
                    ))}
                  </select>
                  <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
                    <input
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadLogs(actorFilter, logSearch)}
                      placeholder="Cari aksi, modul, atau detail..."
                      style={{
                        width: '100%',
                        padding: '7px 10px 7px 30px',
                        borderRadius: 8,
                        border: '1px solid var(--border-strong)',
                        background: 'var(--bg-input)',
                        color: 'var(--ink-primary)',
                        fontSize: 12.5,
                      }}
                    />
                    <Search size={13} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--ink-muted)' }} />
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => loadLogs(actorFilter, logSearch)}
                  disabled={loadingLogs}
                >
                  <RefreshCw size={13} className={loadingLogs ? 'spin' : ''} /> Muat Ulang
                </button>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Pengguna &amp; Role</th>
                      <th>Aksi</th>
                      <th>Modul</th>
                      <th>Detail Aktivitas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingLogs ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: 20 }}>Memuat log aktivitas seluruh pengguna...</td>
                      </tr>
                    ) : (logsData.logs || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: 20, color: 'var(--ink-muted)' }}>
                          Tidak ada catatan aktivitas yang cocok dengan filter.
                        </td>
                      </tr>
                    ) : (
                      logsData.logs.map((row) => (
                        <tr key={row.id}>
                          <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: 11.5 }}>
                            {formatDateTime(row.created_at)}
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, fontSize: 12.5 }}>{row.full_name || row.username}</div>
                            <div className="muted" style={{ fontSize: 11 }}>
                              @{row.username} · {ROLE_LABELS[row.role] || row.role || 'user'}
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${getActionBadgeClass(row.action)}`} style={{ fontSize: 10.5 }}>
                              {row.action}
                            </span>
                          </td>
                          <td className="mono" style={{ fontSize: 11.5 }}>{row.entity || '—'}</td>
                          <td style={{ fontSize: 12, maxWidth: 320 }}>{row.details || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: SUPER ADMIN USER & ROLE MANAGEMENT */}
          {activeTab === 'users' && isSuperAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <form className="sub-box-card" onSubmit={handleCreateUser}>
                <div className="sub-box-head" style={{ marginBottom: 10 }}>
                  <div className="sub-box-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <UserPlus size={15} /> Tambah Pengguna Baru
                  </div>
                  <span className="badge badge-ok">Khusus Super Admin</span>
                </div>
                <div className="form-grid" style={{ gap: 10 }}>
                  <label className="field">
                    <span>Username Login</span>
                    <input
                      type="text"
                      placeholder="mis. yonas"
                      value={newUserForm.username}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, username: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Nama Lengkap</span>
                    <input
                      type="text"
                      placeholder="mis. Yonas Kogoya"
                      value={newUserForm.full_name}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, full_name: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Role Hak Akses</span>
                    <select
                      value={newUserForm.role}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, role: e.target.value }))}
                    >
                      {(adminRoles.length ? adminRoles : Object.entries(ROLE_LABELS).map(([role, label]) => ({ role, label }))).map((r) => (
                        <option key={r.role} value={r.role}>
                          {r.label} ({r.role})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Jabatan / Keterangan</span>
                    <input
                      type="text"
                      placeholder="Opsional (otomatis ikut role)"
                      value={newUserForm.title}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, title: e.target.value }))}
                    />
                  </label>
                  <label className="field">
                    <span>PIN Awal (4–8 digit)</span>
                    <input
                      type="text"
                      value={newUserForm.pin}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, pin: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="field" style={{ justifyContent: 'flex-end' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={newUserForm.certified_operator}
                        onChange={(e) => setNewUserForm((f) => ({ ...f, certified_operator: e.target.checked }))}
                      />
                      Operator Mesin Bersertifikat K3
                    </span>
                  </label>
                </div>
                <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingUser}>
                    <UserPlus size={14} /> {savingUser ? 'Menyimpan...' : 'Buat Akun User'}
                  </button>
                </div>
              </form>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Pengguna</th>
                      <th>Role Hak Akses</th>
                      <th>Status</th>
                      <th className="text-right">Aksi Admin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingUsers ? (
                      <tr>
                        <td colSpan={4} className="muted">Memuat daftar pengguna...</td>
                      </tr>
                    ) : (
                      adminUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{u.full_name}</div>
                            <div className="muted" style={{ fontSize: 11.5 }}>
                              @{u.username} · {u.title}
                            </div>
                          </td>
                          <td>
                            <select
                              aria-label={`Role untuk ${u.username}`}
                              value={u.role}
                              disabled={u.username === 'admin'}
                              onChange={(e) => handleUpdateUserRole(u, e.target.value)}
                              style={{ fontSize: 12, padding: '4px 8px' }}
                            >
                              {(adminRoles.length ? adminRoles : Object.entries(ROLE_LABELS).map(([role, label]) => ({ role, label }))).map((r) => (
                                <option key={r.role} value={r.role}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <span className={`badge ${u.active ? 'badge-ok' : 'badge-danger'}`}>
                              {u.active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="text-right">
                            <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => handleResetUserPin(u)}
                                title="Reset PIN ke 1234"
                              >
                                <KeyRound size={12} /> Reset PIN
                              </button>
                              {u.username !== 'admin' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() => handleToggleUserActive(u)}
                                  >
                                    {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => handleDeleteUser(u)}
                                    title="Hapus User"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <div className="muted" style={{ fontSize: 11.5 }}>
            {isSuperAdmin
              ? 'Super Admin (100% Akses: Audit Global & Manajemen User)'
              : isAdmin
                ? 'Mode Manajerial: Akses Audit Log Seluruh User Aktif'
                : `Sesi aktif: ${profile.full_name} (${ROLE_LABELS[profile.role] || profile.role})`}
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
