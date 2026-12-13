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
  ShieldAlert,
  Cloud,
  BookOpen,
  Sparkles,
  Users,
  Smartphone,
  Palette,
  Settings,
  X,
  FolderTree,
  Bot,
} from 'lucide-react';
import { apiRequest, getStoredAuth, saveAuth } from './api/client';
import { resolveRbac, canAccessMenu, canDo } from './utils/rbac';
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
import AiWhatsAppPage from './pages/AiWhatsAppPage';
import PemberdayaanSdmPage from './pages/PemberdayaanSdmPage';
import KerangkaBisnisPage from './pages/KerangkaBisnisPage';
import AutomationsPage from './pages/AutomationsPage';
import WhatsAppModal from './components/WhatsAppModal';
import AccountSettingsModal from './components/AccountSettingsModal';
import AndroidDownloadModal from './components/AndroidDownloadModal';
import ThemeWidget, {
  applyThemeToDocument,
  loadSavedTheme,
  saveThemePrefs,
} from './components/ThemeWidget';

function MenuThreeLinesIcon({ collapsed = false }) {
  return (
    <svg
      className={`menu-hamburger-svg ${collapsed ? 'is-collapsed' : ''}`}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="3.5" y1="6.5" x2="20.5" y2="6.5" />
      <line x1="3.5" y1="12" x2={collapsed ? '20.5' : '16.5'} y2="12" />
      <line x1="3.5" y1="17.5" x2={collapsed ? '20.5' : '19'} y2="17.5" />
    </svg>
  );
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', subtitle: 'Ringkasan KPI, Target & Operasional Sesuai Role', icon: LayoutDashboard, group: 'Operasional Utama' },
  { id: 'kerangka', label: 'Kerangka Bisnis & QMS', subtitle: '16 Folder Aktif GDrive, Bisnis 2027, Supply Chain, PoC, TDU & SOP v1.4', icon: FolderTree, group: 'Operasional Utama' },
  { id: 'automations', label: 'Otomasi Belakang Layar', subtitle: 'Background Automations Terjadwal dari 16 Folder Aktif GDrive', icon: Bot, group: 'Operasional Utama' },
  { id: 'ai_wa', label: 'AI Hub (WA, Media & GDrive)', subtitle: 'WA Dinamis, Galeri Media & Analisis Folder GDrive', icon: Sparkles, group: 'Operasional Utama' },
  { id: 'formulasi', label: 'Formulasi & Mixing', subtitle: 'Solver ME v9.1 & SOP Air Panas', icon: FlaskConical, group: 'Operasional Utama' },
  { id: 'produksi', label: 'Log Produksi & QC', subtitle: 'Batch Karung, Yield, Pra-Olah & Traceability', icon: Factory, group: 'Operasional Utama' },
  { id: 'stok', label: 'Gudang & Bahan Baku', subtitle: 'Gate D1 QC, Stok, FEFO & Simulasi', icon: Boxes, group: 'Operasional Utama' },
  { id: 'penjualan', label: 'Penjualan, Kas & PR', subtitle: 'Buku Kas, Lot FEFO, Pelanggan & FORM_PR', icon: Wallet, group: 'Komersial & Tata Kelola' },
  { id: 'mesin', label: 'Mesin, Katalog & K3', subtitle: 'PLN 7.7/23 kVA, Kalibrasi, Sparepart, LOTO & ASF', icon: Wrench, group: 'Komersial & Tata Kelola' },
  { id: 'sdm', label: 'Pemberdayaan SDM & TDU', subtitle: 'Staf (CRUD), Pemetaan Peran, Kalender, Gantt, Log Book & TDU', icon: Users, group: 'Komersial & Tata Kelola' },
  { id: 'tugas', label: 'Serah Terima 4W1H', subtitle: 'Tugas 4W1H, Audit Trail & Kontak', icon: ClipboardList, group: 'Komersial & Tata Kelola' },
  { id: 'gdrive', label: 'Konektor GDrive (16 Folder)', subtitle: 'Proyek Marten (16 Folder Aktif + Arsip) & Sync 2-Arah Sheets', icon: Cloud, group: 'Komersial & Tata Kelola' },
  { id: 'stes', label: 'Dokumen STES', subtitle: 'Blueprint Disertasi SE & Useful Knowledge (Joel Mokyr)', icon: BookOpen, group: 'Riset & Dokumen STES' },
];

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [activePage, setActivePage] = useState('dashboard');
  const [aiHubInitialTab, setAiHubInitialTab] = useState('wa');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('marten_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState(() => loadSavedTheme());
  const [themeWidgetHidden, setThemeWidgetHidden] = useState(() => {
    try {
      return localStorage.getItem('marten_theme_widget_hidden') === '1';
    } catch {
      return false;
    }
  });
  const [themeOpenSignal, setThemeOpenSignal] = useState(0);
  const [showWaModal, setShowWaModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showApkModal, setShowApkModal] = useState(false);
  const [emergencyStop, setEmergencyStop] = useState(false);
  const [automationCount, setAutomationCount] = useState(null);
  const [prefillBatch, setPrefillBatch] = useState(null);
  const [toast, setToast] = useState(null);

  const rbac = resolveRbac(auth);

  // Sync live user profile & RBAC policy from server on mount/token change
  useEffect(() => {
    if (!auth?.token) return;
    let active = true;
    apiRequest('/auth/me')
      .then((res) => {
        if (!active) return;
        if (!res?.user) {
          saveAuth(null);
          setAuth(null);
          return;
        }
        const nextAuth = {
          ...auth,
          user: res.user,
          rbac: res.rbac || auth.rbac,
          is_super_admin: Boolean(res.is_super_admin),
          is_admin: Boolean(res.is_admin),
        };
        saveAuth(nextAuth);
        setAuth((prev) => (prev?.token === auth.token ? nextAuth : prev));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [auth?.token]);

  useEffect(() => {
    if (!auth?.token) return;
    if (!canAccessMenu(rbac, 'automations')) {
      setAutomationCount(null);
      return;
    }
    apiRequest('/automations')
      .then((res) => {
        if (typeof res?.summary?.total_jobs === 'number') {
          setAutomationCount(res.summary.total_jobs);
        }
      })
      .catch(() => {});
  }, [auth?.token, rbac.role]);

  // Auto-redirect away from unauthorized page when switching accounts or role changes
  useEffect(() => {
    if (!auth) return;
    if (!canAccessMenu(rbac, activePage)) {
      const firstAllowed = NAV_ITEMS.find((n) => canAccessMenu(rbac, n.id))?.id || 'dashboard';
      setActivePage(firstAllowed);
    }
  }, [auth, rbac.role, activePage]);

  function handleSetThemeWidgetHidden(next) {
    setThemeWidgetHidden(next);
    try {
      localStorage.setItem('marten_theme_widget_hidden', next ? '1' : '0');
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePrefs(theme);

    if (theme.mode !== 'auto' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleOsChange = () => applyThemeToDocument(theme);
    mq.addEventListener?.('change', handleOsChange);
    return () => mq.removeEventListener?.('change', handleOsChange);
  }, [theme]);

  function toggleSidebarCollapse() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('marten_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function notify(message, isError = false) {
    setToast({ message, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3800);
  }

  useEffect(() => {
    if (!auth?.token) return;
    apiRequest('/config')
      .then((res) => {
        setEmergencyStop(res.config?.emergency_stop === '1');
      })
      .catch(() => {});
  }, [auth?.token]);

  if (!auth) {
    return (
      <>
        <LoginPage onLoginSuccess={(a) => setAuth(a)} onOpenApkModal={() => setShowApkModal(true)} />
        {showApkModal && <AndroidDownloadModal onClose={() => setShowApkModal(false)} onNotify={notify} />}
        <ThemeWidget
          theme={theme}
          onChangeTheme={setTheme}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebarCollapse}
          showSidebarControl={false}
          hidden={false}
        />
        {toast && (
          <div className={`toast ${toast.isError ? 'error' : ''}`} role="status">
            {toast.message}
          </div>
        )}
      </>
    );
  }

  const allowedNavItems = NAV_ITEMS.filter((n) => canAccessMenu(rbac, n.id));
  const currentNav = allowedNavItems.find((n) => n.id === activePage) || allowedNavItems[0] || NAV_ITEMS[0];
  const initials = (auth.user?.full_name || 'KP')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function handleNavigate(pageId) {
    if (!canAccessMenu(rbac, pageId)) {
      notify('Menu tersebut berada di luar hak akses role Anda.', true);
      return;
    }
    setActivePage(pageId);
    setSidebarOpen(false);
  }

  function handleTransferToProduction(batchPayload) {
    if (!canAccessMenu(rbac, 'produksi')) {
      notify('Role Anda tidak memiliki akses ke halaman Log Produksi.', true);
      return;
    }
    setPrefillBatch(batchPayload);
    setActivePage('produksi');
    notify('Takaran Kalkulator Mixing dimuat ke Form Log Produksi!');
  }

  function handleLogout() {
    saveAuth(null);
    setAuth(null);
  }

  const allGroups = ['Operasional Utama', 'Komersial & Tata Kelola', 'Riset & Dokumen STES'];
  const groups = allGroups.filter((grp) => allowedNavItems.some((i) => i.group === grp));
  const mobileQuickItems = [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
    { id: 'produksi', label: 'Produksi', icon: Factory },
    { id: 'stok', label: 'Stok', icon: Boxes },
    { id: 'penjualan', label: 'Penjualan', icon: Wallet },
    { id: 'ai_wa', label: 'AI Hub', icon: Sparkles },
    { id: 'tugas', label: '4W1H', icon: ClipboardList },
  ]
    .filter((i) => canAccessMenu(rbac, i.id))
    .slice(0, 4);

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <div className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar sidebar-glass ${sidebarOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-brand">
          <img src="/marten-logo.jpg" alt="MARTEN KPG" className="sidebar-logo" />
          {!sidebarCollapsed && (
            <div className="sidebar-brand-text">
              <div className="sidebar-brand-title">MARTEN KPG</div>
              <div className="sidebar-brand-sub">Pabrik Pakan · Wonorejo, Nabire</div>
            </div>
          )}
          <button
            type="button"
            className="mobile-drawer-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu navigasi"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Navigasi Utama">
          {groups.map((grp, grpIdx) => (
            <React.Fragment key={grp}>
              {sidebarCollapsed ? (
                grpIdx > 0 && <div className="nav-section-divider" aria-hidden="true" />
              ) : (
                <div className="nav-section-label">{grp}</div>
              )}
              {allowedNavItems
                .filter((i) => i.group === grp)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      id={`nav-${item.id}`}
                      className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                      onClick={() => handleNavigate(item.id)}
                      data-tooltip={item.label}
                      title={sidebarCollapsed ? item.label : undefined}
                      aria-label={item.label}
                    >
                      <span className="nav-icon-wrap">
                        <Icon size={18} />
                      </span>
                      {!sidebarCollapsed && <span className="nav-label">{item.label}</span>}
                    </button>
                  );
                })}
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="user-chip user-chip-btn"
            onClick={() => setShowSettingsModal(true)}
            title={`Pengaturan & Profil: ${auth.user?.full_name} — ${auth.user?.title}`}
            aria-label="Buka Profil & Pengaturan Akun"
          >
            <div className="user-avatar">{initials}</div>
            {!sidebarCollapsed && (
              <div className="user-meta">
                <div className="user-name">{auth.user?.full_name}</div>
                <div className="user-role">{auth.user?.title}</div>
              </div>
            )}
          </button>
          <button
            id="btn-sidebar-settings"
            type="button"
            className={`btn btn-outline btn-sm sidebar-logout-btn ${sidebarCollapsed ? 'icon-only' : ''}`}
            onClick={() => setShowSettingsModal(true)}
            title="Pengaturan Akun (Profil, Ganti Key/PIN, Log Aktivitas & Keluar)"
            aria-label="Pengaturan Akun"
          >
            <Settings size={16} />
            {!sidebarCollapsed && <span>Pengaturan</span>}
          </button>
        </div>
      </aside>

      <div className="main-area">
        {emergencyStop && (
          <div className="emergency-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ShieldAlert size={19} style={{ flexShrink: 0 }} />
              <span>STOP PRODUKSI K3 SEDANG AKTIF — Input produksi dikunci sampai area dinyatakan aman oleh PJ (Theo) / Admin.</span>
            </div>
            {canAccessMenu(rbac, 'mesin') && (
              <button className="btn btn-outline btn-sm" onClick={() => handleNavigate('mesin')}>
                Buka Kontrol K3
              </button>
            )}
          </div>
        )}

        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              title="Buka Menu"
            >
              <MenuThreeLinesIcon collapsed={true} />
            </button>
            <button
              type="button"
              id="btn-desktop-menu-toggle"
              className="desktop-collapse-btn"
              onClick={toggleSidebarCollapse}
              title={sidebarCollapsed ? 'Perluas Menu Sidebar' : 'Ciutkan Menu Sidebar'}
              aria-label="Toggle Menu Sidebar"
            >
              <MenuThreeLinesIcon collapsed={sidebarCollapsed} />
            </button>
            <div className="topbar-title-wrap">
              <h1 className="page-title">
                {activePage === 'dashboard' && rbac.dashboard?.mode_label
                  ? `Dashboard · ${rbac.dashboard.mode_label}`
                  : currentNav.label}
              </h1>
              <div className="page-subtitle">
                {activePage === 'automations' && automationCount !== null
                  ? `${automationCount} Background Automations Terjadwal dari 16 Folder Aktif GDrive`
                  : currentNav.subtitle}{' '}
                · PT Kampung Papua Global (KPG)
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              id="btn-topbar-account"
              className="topbar-user-pill"
              onClick={() => setShowSettingsModal(true)}
              title={`Pengaturan Akun & Profil (${auth.user?.full_name} · ${auth.user?.title})`}
              aria-label="Buka Pengaturan Akun & Profil"
            >
              <span className="topbar-user-dot" />
              <span>{auth.user?.full_name}</span>
            </button>
            <button
              type="button"
              id="btn-topbar-theme"
              className="btn btn-outline btn-sm"
              onClick={() => {
                handleSetThemeWidgetHidden(false);
                setThemeOpenSignal((n) => n + 1);
              }}
              title="Buka / Munculkan Widget Pengaturan Tema (Terang, Gelap, Otomatis)"
              aria-label="Pengaturan Tema"
            >
              <Palette size={15} />
              <span className="topbar-btn-label">Tema</span>
            </button>
            <button
              type="button"
              id="btn-download-apk"
              className="btn btn-outline btn-sm"
              onClick={() => setShowApkModal(true)}
              title="Unduh Aplikasi Android (.apk) & Panduan Pemasangan HP"
              aria-label="Unduh Aplikasi Android"
            >
              <Smartphone size={15} />
              <span className="topbar-btn-label">Unduh APK</span>
            </button>
            {canDo(rbac, 'view_wa_report') && (
              <button
                type="button"
                id="btn-topbar-wa-report"
                className="btn btn-amber btn-sm"
                onClick={() => setShowWaModal(true)}
                title="Laporan Sore WA (17:00 WIT)"
                aria-label="Laporan Sore WA"
              >
                <MessageSquare size={15} />
                <span className="topbar-btn-label">Laporan Sore WA</span>
              </button>
            )}
          </div>
        </header>

        <main className="content-wrap">
          {activePage === 'dashboard' && canAccessMenu(rbac, 'dashboard') && (
            <DashboardPage
              currentUser={auth.user}
              rbac={rbac}
              onNavigate={handleNavigate}
              onOpenWaReport={() => setShowWaModal(true)}
              onNotify={notify}
            />
          )}
          {activePage === 'kerangka' && canAccessMenu(rbac, 'kerangka') && (
            <KerangkaBisnisPage user={auth.user} rbac={rbac} onNavigate={handleNavigate} onNotify={notify} />
          )}
          {activePage === 'automations' && canAccessMenu(rbac, 'automations') && (
            <AutomationsPage
              currentUser={auth.user}
              rbac={rbac}
              onNavigate={handleNavigate}
              onNotify={notify}
              onCountChange={setAutomationCount}
            />
          )}
          {activePage === 'ai_wa' && canAccessMenu(rbac, 'ai_wa') && (
            <AiWhatsAppPage
              initialTab={aiHubInitialTab}
              currentUser={auth.user}
              rbac={rbac}
              onNavigate={handleNavigate}
              onNotify={notify}
            />
          )}
          {activePage === 'formulasi' && canAccessMenu(rbac, 'formulasi') && (
            <FormulasiPage
              currentUser={auth.user}
              rbac={rbac}
              onTransferToProduction={handleTransferToProduction}
              onNotify={notify}
            />
          )}
          {activePage === 'produksi' && canAccessMenu(rbac, 'produksi') && (
            <ProduksiPage
              prefillBatch={prefillBatch}
              onClearPrefill={() => setPrefillBatch(null)}
              currentUser={auth.user}
              rbac={rbac}
              onNotify={notify}
            />
          )}
          {activePage === 'stok' && canAccessMenu(rbac, 'stok') && (
            <StokPage currentUser={auth.user} rbac={rbac} onNotify={notify} />
          )}
          {activePage === 'penjualan' && canAccessMenu(rbac, 'penjualan') && (
            <PenjualanPage currentUser={auth.user} rbac={rbac} onNotify={notify} />
          )}
          {activePage === 'mesin' && canAccessMenu(rbac, 'mesin') && (
            <MesinK3Page currentUser={auth.user} rbac={rbac} onEmergencyChange={setEmergencyStop} onNotify={notify} />
          )}
          {activePage === 'sdm' && canAccessMenu(rbac, 'sdm') && (
            <PemberdayaanSdmPage currentUser={auth.user} rbac={rbac} onNotify={notify} />
          )}
          {activePage === 'tugas' && canAccessMenu(rbac, 'tugas') && (
            <Tugas4W1HPage currentUser={auth.user} rbac={rbac} onNotify={notify} />
          )}
          {activePage === 'gdrive' && canAccessMenu(rbac, 'gdrive') && (
            <IntegrasiGDrivePage
              currentUser={auth.user}
              rbac={rbac}
              onNotify={notify}
              onOpenAiAnalyze={() => {
                setAiHubInitialTab('gdrive_ai');
                handleNavigate('ai_wa');
              }}
            />
          )}
          {activePage === 'stes' && canAccessMenu(rbac, 'stes') && (
            <DokumenStesPage currentUser={auth.user} rbac={rbac} onNotify={notify} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Quick-Navigation Bar (filtered by role) */}
      <nav className="mobile-bottom-nav" aria-label="Navigasi Cepat HP">
        {mobileQuickItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-item ${activePage === item.id ? 'active' : ''}`}
              onClick={() => handleNavigate(item.id)}
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {showWaModal && canDo(rbac, 'view_wa_report') && (
        <WhatsAppModal onClose={() => setShowWaModal(false)} onNotify={notify} />
      )}
      {showApkModal && <AndroidDownloadModal onClose={() => setShowApkModal(false)} onNotify={notify} />}
      {showSettingsModal && (
        <AccountSettingsModal
          currentUser={auth.user}
          rbac={rbac}
          onClose={() => setShowSettingsModal(false)}
          onLogout={handleLogout}
          onNotify={notify}
        />
      )}

      <ThemeWidget
        theme={theme}
        onChangeTheme={setTheme}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={toggleSidebarCollapse}
        hidden={themeWidgetHidden}
        onSetHidden={handleSetThemeWidgetHidden}
        openSignal={themeOpenSignal}
      />

      {toast && (
        <div className={`toast ${toast.isError ? 'error' : ''}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
