import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FlaskConical,
  Factory,
  Boxes,
  Wallet,
  Wrench,
  ClipboardList,
  MessageSquare,
  LogOut,
  Menu,
  ShieldAlert,
  Cloud,
  BookOpen,
} from 'lucide-react';
import { apiRequest, getStoredAuth, saveAuth } from './api/client';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import FormulasiPage from './pages/FormulasiPage';
import ProduksiPage from './pages/ProduksiPage';
import StokPage from './pages/StokPage';
import PenjualanPage from './pages/PenjualanPage';
import MesinK3Page from './pages/MesinK3Page';
import Tugas4W1HPage from './pages/Tugas4W1HPage';
import IntegrasiGDrivePage from './pages/IntegrasiGDrivePage';
import DokumenStesPage from './pages/DokumenStesPage';
import WhatsAppModal from './components/WhatsAppModal';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard Eksekutif', subtitle: 'Ringkasan KPI, Target & Kapasitas', icon: LayoutDashboard, group: 'Operasional Utama' },
  { id: 'formulasi', label: 'Formulasi & Mixing', subtitle: 'Solver ME v9.1 & SOP Air Panas', icon: FlaskConical, group: 'Operasional Utama' },
  { id: 'produksi', label: 'Log Produksi & QC', subtitle: 'Batch Karung, Yield & Kadar Air', icon: Factory, group: 'Operasional Utama' },
  { id: 'stok', label: 'Gudang & Bahan Baku', subtitle: 'Stok, Cakupan Hari & Simulasi', icon: Boxes, group: 'Operasional Utama' },
  { id: 'penjualan', label: 'Penjualan, Kas & PR', subtitle: 'Buku Kas, Pelanggan & FORM_PR', icon: Wallet, group: 'Komersial & Tata Kelola' },
  { id: 'mesin', label: 'Mesin, Katalog & K3', subtitle: 'PLN 7.7/23 kVA, Katalog Mesin & SOP', icon: Wrench, group: 'Komersial & Tata Kelola' },
  { id: 'tugas', label: 'Serah Terima 4W1H', subtitle: 'Tugas 4W1H, Wewenang & Kontak', icon: ClipboardList, group: 'Komersial & Tata Kelola' },
  { id: 'gdrive', label: 'Konektor GDrive', subtitle: 'Folder 03_Pabrik_Pakan & Sync Sheets', icon: Cloud, group: 'Komersial & Tata Kelola' },
  { id: 'stes', label: 'Dokumen STES', subtitle: 'Blueprint Disertasi SE & Useful Knowledge (Joel Mokyr)', icon: BookOpen, group: 'Riset & Dokumen STES' },
];

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [activePage, setActivePage] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showWaModal, setShowWaModal] = useState(false);
  const [emergencyStop, setEmergencyStop] = useState(false);
  const [prefillBatch, setPrefillBatch] = useState(null);
  const [toast, setToast] = useState(null);

  function notify(message, isError = false) {
    setToast({ message, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3800);
  }

  useEffect(() => {
    if (!auth) return;
    apiRequest('/config')
      .then((res) => {
        setEmergencyStop(res.config?.emergency_stop === '1');
      })
      .catch(() => {});
  }, [auth]);

  if (!auth) {
    return <LoginPage onLoginSuccess={(a) => setAuth(a)} />;
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];
  const initials = (auth.user?.full_name || 'KP')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function handleNavigate(pageId) {
    setActivePage(pageId);
    setSidebarOpen(false);
  }

  function handleTransferToProduction(batchPayload) {
    setPrefillBatch(batchPayload);
    setActivePage('produksi');
    notify('Takaran Kalkulator Mixing dimuat ke Form Log Produksi!');
  }

  function handleLogout() {
    saveAuth(null);
    setAuth(null);
  }

  const groups = ['Operasional Utama', 'Komersial & Tata Kelola', 'Riset & Dokumen STES'];

  return (
    <div className="app-shell">
      <div className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/marten-logo.jpg" alt="MARTEN KPG" className="sidebar-logo" />
          <div>
            <div className="sidebar-brand-title">MARTEN KPG</div>
            <div className="sidebar-brand-sub">Pabrik Pakan · Wonorejo, Nabire</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Navigasi Utama">
          {groups.map((grp) => (
            <React.Fragment key={grp}>
              <div className="nav-section-label">{grp}</div>
              {NAV_ITEMS.filter((i) => i.group === grp).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    id={`nav-${item.id}`}
                    className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                    onClick={() => handleNavigate(item.id)}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{initials}</div>
            <div className="user-meta">
              <div className="user-name">{auth.user?.full_name}</div>
              <div className="user-role">{auth.user?.title}</div>
            </div>
          </div>
          <button className="btn btn-outline btn-sm" onClick={handleLogout} style={{ width: '100%', background: 'rgba(255,255,255,0.08)', color: '#fff', borderColor: 'rgba(255,255,255,0.18)' }}>
            <LogOut size={14} /> Ganti Akun / Keluar
          </button>
        </div>
      </aside>

      <div className="main-area">
        {emergencyStop && (
          <div className="emergency-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ShieldAlert size={19} />
              <span>STOP PRODUKSI K3 SEDANG AKTIF — Input produksi dikunci sampai area dinyatakan aman oleh PJ (Theo).</span>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => handleNavigate('mesin')}>
              Buka Kontrol K3
            </button>
          </div>
        )}

        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Buka menu">
              <Menu size={20} />
            </button>
            <div>
              <h1 className="page-title">{currentNav.label}</h1>
              <div className="page-subtitle">{currentNav.subtitle} · PT Kampung Papua Global (KPG)</div>
            </div>
          </div>

          <div className="topbar-actions">
            <button className="btn btn-amber btn-sm" onClick={() => setShowWaModal(true)}>
              <MessageSquare size={15} /> Laporan Sore WA
            </button>
          </div>
        </header>

        <main className="content-wrap">
          {activePage === 'dashboard' && (
            <DashboardPage
              onNavigate={handleNavigate}
              onOpenWaReport={() => setShowWaModal(true)}
              onNotify={notify}
            />
          )}
          {activePage === 'formulasi' && (
            <FormulasiPage onTransferToProduction={handleTransferToProduction} onNotify={notify} />
          )}
          {activePage === 'produksi' && (
            <ProduksiPage
              prefillBatch={prefillBatch}
              onClearPrefill={() => setPrefillBatch(null)}
              currentUser={auth.user}
              onNotify={notify}
            />
          )}
          {activePage === 'stok' && <StokPage onNotify={notify} />}
          {activePage === 'penjualan' && <PenjualanPage currentUser={auth.user} onNotify={notify} />}
          {activePage === 'mesin' && (
            <MesinK3Page onEmergencyChange={setEmergencyStop} onNotify={notify} />
          )}
          {activePage === 'tugas' && <Tugas4W1HPage onNotify={notify} />}
          {activePage === 'gdrive' && <IntegrasiGDrivePage onNotify={notify} />}
          {activePage === 'stes' && <DokumenStesPage currentUser={auth.user} onNotify={notify} />}
        </main>
      </div>

      {showWaModal && <WhatsAppModal onClose={() => setShowWaModal(false)} onNotify={notify} />}

      {toast && (
        <div className={`toast ${toast.isError ? 'error' : ''}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
