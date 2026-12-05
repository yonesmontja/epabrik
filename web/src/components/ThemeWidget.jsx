import React, { useEffect, useRef, useState } from 'react';
import {
  Palette,
  Sun,
  Moon,
  Monitor,
  Check,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
} from 'lucide-react';

export const THEME_PRESETS = [
  {
    id: 'forest',
    name: 'Papua Forest',
    primary: '#173b2d',
    mid: '#235742',
    accent: '#c67a19',
    canvasLight: '#f5f2eb',
    canvasDark: '#0d1512',
  },
  {
    id: 'ocean',
    name: 'Teluk Nabire',
    primary: '#0f4361',
    mid: '#196188',
    accent: '#d97706',
    canvasLight: '#eef4f8',
    canvasDark: '#0a131a',
  },
  {
    id: 'emerald',
    name: 'Cendrawasih',
    primary: '#0d5640',
    mid: '#157a5c',
    accent: '#ca8a04',
    canvasLight: '#eef6f2',
    canvasDark: '#0b1613',
  },
  {
    id: 'terracotta',
    name: 'Highland Papua',
    primary: '#7c2d12',
    mid: '#9a3b1b',
    accent: '#d97706',
    canvasLight: '#f8f2ee',
    canvasDark: '#17100d',
  },
  {
    id: 'indigo',
    name: 'Royal Indigo',
    primary: '#2b2d6e',
    mid: '#3e4196',
    accent: '#e09124',
    canvasLight: '#f1f2f9',
    canvasDark: '#0e101c',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Gold',
    primary: '#25292e',
    mid: '#3b4047',
    accent: '#d97706',
    canvasLight: '#f2f3f5',
    canvasDark: '#0e1012',
  },
];

const STORAGE_KEY = 'marten_theme_prefs_v1';

export const DEFAULT_THEME = {
  mode: 'auto', // 'light' | 'dark' | 'auto'
  presetId: 'forest',
  customColor: '#173b2d',
};

function hexToRgb(hex) {
  const clean = String(hex || '#173b2d').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 23, g: 59, b: 45 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function adjustBrightness(hex, factor) {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = clamp(r * factor);
  const ng = clamp(g * factor);
  const nb = clamp(b * factor);
  return `#${[nr, ng, nb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function loadSavedTheme() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw);
    return {
      mode: ['light', 'dark', 'auto'].includes(parsed.mode) ? parsed.mode : 'auto',
      presetId: parsed.presetId || 'forest',
      customColor: parsed.customColor || '#173b2d',
    };
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveThemePrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function resolveEffectiveMode(mode) {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyThemeToDocument(prefs) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const effectiveMode = resolveEffectiveMode(prefs.mode);
  root.setAttribute('data-theme', effectiveMode);

  const preset = THEME_PRESETS.find((p) => p.id === prefs.presetId);
  const primary = prefs.presetId === 'custom' ? prefs.customColor : (preset?.primary || '#173b2d');
  const mid = prefs.presetId === 'custom' ? adjustBrightness(primary, 1.25) : (preset?.mid || '#235742');
  const accent = preset?.accent || '#c67a19';
  const { r, g, b } = hexToRgb(primary);
  const { r: ar, g: ag, b: ab } = hexToRgb(accent);

  root.style.setProperty('--brand-forest', primary);
  root.style.setProperty('--brand-forest-mid', mid);
  root.style.setProperty('--brand-amber', accent);
  root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
  root.style.setProperty('--amber-rgb', `${ar}, ${ag}, ${ab}`);

  if (effectiveMode === 'dark') {
    root.style.setProperty('--bg-canvas', preset?.canvasDark || '#0e1412');
    root.style.setProperty('--brand-forest-soft', `rgba(${r}, ${g}, ${b}, 0.28)`);
    root.style.setProperty('--sidebar-glass-bg', `rgba(${Math.max(10, Math.round(r * 0.45))}, ${Math.max(14, Math.round(g * 0.45))}, ${Math.max(14, Math.round(b * 0.45))}, 0.68)`);
  } else {
    root.style.setProperty('--bg-canvas', preset?.canvasLight || '#f5f2eb');
    root.style.setProperty('--brand-forest-soft', `rgba(${r}, ${g}, ${b}, 0.11)`);
    root.style.setProperty('--sidebar-glass-bg', `rgba(${r}, ${g}, ${b}, 0.76)`);
  }
}

export default function ThemeWidget({
  theme,
  onChangeTheme,
  sidebarCollapsed,
  onToggleSidebar,
  showSidebarControl = true,
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (open && panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const ModeIcon = theme.mode === 'dark' ? Moon : theme.mode === 'light' ? Sun : Monitor;
  const activePreset = THEME_PRESETS.find((p) => p.id === theme.presetId);
  const swatchHex = theme.presetId === 'custom' ? theme.customColor : (activePreset?.primary || '#173b2d');

  return (
    <div className="theme-widget-root" ref={panelRef}>
      {open && (
        <div className="theme-widget-panel" role="dialog" aria-label="Pengaturan Tema & Warna Halaman">
          <div className="theme-widget-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Palette size={16} color="var(--brand-amber)" />
              <strong>Tampilan &amp; Warna</strong>
            </div>
            <button
              type="button"
              className="theme-icon-btn"
              onClick={() => setOpen(false)}
              aria-label="Tutup widget tema"
            >
              <X size={15} />
            </button>
          </div>

          {/* 1. Appearance Mode (Terang / Gelap / Otomatis) */}
          <div className="theme-section">
            <div className="theme-section-title">Mode Gaya Halaman</div>
            <div className="theme-mode-grid">
              {[
                { id: 'light', label: 'Terang', icon: Sun },
                { id: 'dark', label: 'Gelap', icon: Moon },
                { id: 'auto', label: 'Otomatis', icon: Monitor },
              ].map((m) => {
                const Icon = m.icon;
                const isActive = theme.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`theme-mode-btn ${isActive ? 'active' : ''}`}
                    onClick={() => onChangeTheme({ ...theme, mode: m.id })}
                  >
                    <Icon size={15} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Page Color Presets + Custom Color */}
          <div className="theme-section">
            <div className="theme-section-title">Warna Tema &amp; Sidebar Glass</div>
            <div className="theme-swatch-grid">
              {THEME_PRESETS.map((preset) => {
                const selected = theme.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`theme-swatch-item ${selected ? 'selected' : ''}`}
                    onClick={() => onChangeTheme({ ...theme, presetId: preset.id })}
                    title={preset.name}
                  >
                    <span
                      className="theme-swatch-dot"
                      style={{
                        background: `linear-gradient(135deg, ${preset.primary} 0%, ${preset.mid} 68%, ${preset.accent} 100%)`,
                      }}
                    >
                      {selected && <Check size={12} color="#ffffff" strokeWidth={3} />}
                    </span>
                    <span className="theme-swatch-name">{preset.name}</span>
                  </button>
                );
              })}
            </div>

            <label className="theme-custom-picker">
              <span>Warna Kustom Bebas</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                  {theme.presetId === 'custom' ? theme.customColor.toUpperCase() : 'Pilih'}
                </span>
                <input
                  type="color"
                  value={theme.customColor}
                  onChange={(e) =>
                    onChangeTheme({
                      ...theme,
                      presetId: 'custom',
                      customColor: e.target.value,
                    })
                  }
                  aria-label="Pilih warna kustom"
                />
              </div>
            </label>
          </div>

          {/* 3. Sidebar Glass Mode Quick Toggle */}
          {showSidebarControl && (
            <div className="theme-section">
              <div className="theme-section-title">Mode Sidebar Glass</div>
              <button
                type="button"
                className="theme-sidebar-toggle"
                onClick={onToggleSidebar}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
                <span>{sidebarCollapsed ? 'Perluas Sidebar (Ikon + Teks)' : 'Ciutkan ke Ikon Saja (Glass Rail)'}</span>
              </button>
            </div>
          )}

          {/* Reset Footer */}
          <div className="theme-widget-footer">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ width: '100%', fontSize: 12 }}
              onClick={() => onChangeTheme(DEFAULT_THEME)}
            >
              <RotateCcw size={13} /> Kembalikan ke Bawaan (Papua Forest)
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        id="theme-widget-trigger"
        className={`theme-widget-fab ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        title="Ubah Gaya (Terang / Gelap / Otomatis) & Warna Halaman"
        aria-expanded={open}
      >
        <span className="theme-fab-dot" style={{ background: swatchHex }} />
        <Palette size={16} />
        <ModeIcon size={14} style={{ opacity: 0.82 }} />
        <span className="theme-fab-label">Tema</span>
      </button>
    </div>
  );
}
