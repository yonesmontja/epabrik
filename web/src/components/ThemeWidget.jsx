import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  GripVertical,
  EyeOff,
  Move,
} from 'lucide-react';

export const THEME_PRESETS = [
  {
    id: 'forest',
    name: 'Papua Emerald',
    primary: '#0f4c3a',
    mid: '#166950',
    accent: '#d97706',
    canvasLight: '#f6f8fa',
    canvasDark: '#0b1117',
  },
  {
    id: 'ocean',
    name: 'Teluk Nabire',
    primary: '#0f4361',
    mid: '#196188',
    accent: '#d97706',
    canvasLight: '#f4f7fb',
    canvasDark: '#0a1219',
  },
  {
    id: 'emerald',
    name: 'Cendrawasih',
    primary: '#0d5640',
    mid: '#157a5c',
    accent: '#ca8a04',
    canvasLight: '#f4f9f7',
    canvasDark: '#0b1412',
  },
  {
    id: 'terracotta',
    name: 'Highland Papua',
    primary: '#7c2d12',
    mid: '#9a3b1b',
    accent: '#d97706',
    canvasLight: '#faf7f5',
    canvasDark: '#16100d',
  },
  {
    id: 'indigo',
    name: 'Royal Indigo',
    primary: '#2b2d6e',
    mid: '#3e4196',
    accent: '#e09124',
    canvasLight: '#f5f6fb',
    canvasDark: '#0e101c',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Slate',
    primary: '#1e293b',
    mid: '#334155',
    accent: '#d97706',
    canvasLight: '#f6f7f9',
    canvasDark: '#0d1015',
  },
];

const STORAGE_KEY = 'marten_theme_prefs_v1';
const POS_STORAGE_KEY = 'marten_theme_widget_pos_v1';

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

function getDefaultPos(fabW, fabH = 42) {
  if (typeof window === 'undefined') return { x: 20, y: 20 };
  const isMobile = window.innerWidth <= 680;
  const effectiveW = fabW ?? (isMobile ? 82 : 148);
  const bottomMargin = isMobile ? 74 : 20;
  const rightMargin = isMobile ? 12 : 22;
  return {
    x: Math.max(10, window.innerWidth - effectiveW - rightMargin),
    y: Math.max(12, window.innerHeight - fabH - bottomMargin),
  };
}

function clampPos(pos, fabW = 148, fabH = 44) {
  if (typeof window === 'undefined') return pos;
  const isMobile = window.innerWidth <= 680;
  const bottomPad = isMobile ? 68 : 12;
  return {
    x: Math.max(10, Math.min(window.innerWidth - fabW - 10, pos.x)),
    y: Math.max(10, Math.min(window.innerHeight - fabH - bottomPad, pos.y)),
  };
}

function loadSavedPos() {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p?.x === 'number' && typeof p?.y === 'number') {
      return clampPos(p);
    }
  } catch {
    // ignore
  }
  return null;
}

export default function ThemeWidget({
  theme,
  onChangeTheme,
  sidebarCollapsed,
  onToggleSidebar,
  showSidebarControl = true,
  hidden = false,
  onSetHidden,
  openSignal = 0,
}) {
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState(() => loadSavedPos() || getDefaultPos());
  const rootRef = useRef(null);
  const fabRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Allow external trigger (e.g. Top Bar Theme button) to reveal & open the widget
  useEffect(() => {
    if (openSignal > 0) {
      onSetHidden?.(false);
      setOpen(true);
    }
  }, [openSignal]);

  // Clamp position on mount & window resize so widget never leaves viewport
  useLayoutEffect(() => {
    function syncBounds() {
      const fabRect = fabRef.current?.getBoundingClientRect();
      const w = fabRect?.width || 148;
      const h = fabRect?.height || 44;
      setPos((curr) => clampPos(curr, w, h));
    }
    syncBounds();
    window.addEventListener('resize', syncBounds);
    return () => window.removeEventListener('resize', syncBounds);
  }, [hidden]);

  // Persist dragged position
  useEffect(() => {
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
    } catch {
      // ignore
    }
  }, [pos]);

  // Close panel on outside click or Escape
  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  function startDrag(e) {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Don't start drag when clicking interactive buttons inside header
    if (e.target.closest?.('.theme-no-drag')) return;

    const target = e.currentTarget;
    target.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  }

  function onDragMove(e) {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;
    if (!ds.moved && Math.hypot(dx, dy) >= 6) {
      ds.moved = true;
      setDragging(true);
    }
    if (ds.moved) {
      const fabRect = fabRef.current?.getBoundingClientRect();
      const w = fabRect?.width || 148;
      const h = fabRect?.height || 44;
      setPos(clampPos({ x: ds.origX + dx, y: ds.origY + dy }, w, h));
    }
  }

  function endDrag(e) {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    e.currentTarget?.releasePointerCapture?.(e.pointerId);
    ds.active = false;
    if (ds.moved) {
      setDragging(false);
      // Keep moved=true briefly so the synthetic click event right after pointerup is ignored
      setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 60);
    }
  }

  function handleFabClick() {
    if (dragStateRef.current.moved) return;
    setOpen((v) => !v);
  }

  function handleResetPos() {
    const fabRect = fabRef.current?.getBoundingClientRect();
    const def = getDefaultPos(fabRect?.width || 148, fabRect?.height || 44);
    setPos(def);
  }

  if (hidden) return null;

  const ModeIcon = theme.mode === 'dark' ? Moon : theme.mode === 'light' ? Sun : Monitor;
  const activePreset = THEME_PRESETS.find((p) => p.id === theme.presetId);
  const swatchHex = theme.presetId === 'custom' ? theme.customColor : (activePreset?.primary || '#173b2d');

  // Smart popover placement relative to current dragged position
  const vpW = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vpH = typeof window !== 'undefined' ? window.innerHeight : 800;
  const openBelow = pos.y < vpH * 0.48;
  const alignLeft = pos.x < vpW * 0.45;
  const panelStyle = {
    position: 'absolute',
    ...(openBelow ? { top: 'calc(100% + 10px)' } : { bottom: 'calc(100% + 10px)' }),
    ...(alignLeft ? { left: 0 } : { right: 0 }),
  };

  return (
    <div
      className={`theme-widget-root ${dragging ? 'is-dragging' : ''}`}
      ref={rootRef}
      style={{ left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' }}
    >
      {open && (
        <div
          className="theme-widget-panel"
          style={panelStyle}
          role="dialog"
          aria-label="Pengaturan Tema & Warna Halaman"
        >
          <div
            className="theme-widget-header theme-drag-handle"
            onPointerDown={startDrag}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            title="Seret bagian ini untuk menggeser posisi widget"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <GripVertical size={15} style={{ opacity: 0.55 }} />
              <Palette size={16} color="var(--brand-amber)" />
              <strong>Tampilan &amp; Warna</strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {onSetHidden && (
                <button
                  type="button"
                  className="theme-icon-btn theme-no-drag"
                  onClick={() => {
                    setOpen(false);
                    onSetHidden(true);
                  }}
                  title="Sembunyikan tombol melayang (bisa dibuka lagi dari ikon Tema di Top Bar)"
                  aria-label="Sembunyikan widget tema"
                >
                  <EyeOff size={14} />
                </button>
              )}
              <button
                type="button"
                className="theme-icon-btn theme-no-drag"
                onClick={() => setOpen(false)}
                title="Tutup panel pengaturan tema"
                aria-label="Tutup widget tema"
              >
                <X size={15} />
              </button>
            </div>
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
          <div className="theme-widget-footer" style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ flex: 1, fontSize: 11.5 }}
              onClick={handleResetPos}
              title="Kembalikan widget ke pojok kanan bawah"
            >
              <Move size={13} /> Reset Posisi
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ flex: 1, fontSize: 11.5 }}
              onClick={() => onChangeTheme(DEFAULT_THEME)}
              title="Kembalikan tema ke bawaan Papua Forest"
            >
              <RotateCcw size={13} /> Reset Tema
            </button>
          </div>
        </div>
      )}

      <div className="theme-fab-group">
        <button
          ref={fabRef}
          type="button"
          id="theme-widget-trigger"
          className={`theme-widget-fab ${open ? 'open' : ''} ${dragging ? 'dragging' : ''}`}
          onPointerDown={startDrag}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={handleFabClick}
          title="Klik untuk buka/tutup pengaturan Tema (Terang/Gelap/Otomatis) — Seret untuk menggeser posisi"
          aria-expanded={open}
        >
          <GripVertical size={14} style={{ opacity: 0.72, marginLeft: -4 }} />
          <span className="theme-fab-dot" style={{ background: swatchHex }} />
          <ModeIcon size={14} />
          <span className="theme-fab-label">{open ? 'Tutup' : 'Tema'}</span>
        </button>
      </div>
    </div>
  );
}
