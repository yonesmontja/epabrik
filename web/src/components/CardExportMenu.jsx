import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Image as ImageIcon, FileText, FileSpreadsheet, Loader2 } from 'lucide-react';
import { exportCardAsPng, exportCardAsPdf, exportCardAsXlsx } from '../utils/cardExporter';

/**
 * Compact per-card Export Dropdown (PNG / PDF / XLSX) rendered via React Portal
 * so parent overflow/backdrop-filter never clips the menu.
 */
export default function CardExportMenu({
  cardRef,
  chartConfig = null,
  title,
  subtitle = '',
  formulaNote = '',
  table = null,
  filename,
  onNotify,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [coords, setCoords] = useState({ top: -9999, left: -9999 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  function computePosition(menuEl) {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuW = menuEl?.offsetWidth || 184;
    const menuH = menuEl?.offsetHeight || 126;
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const openUp = spaceBelow < menuH && rect.top > menuH;
    const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.right - menuW));
    const top = openUp
      ? Math.max(10, rect.top - menuH - 6)
      : Math.min(window.innerHeight - menuH - 10, rect.bottom + 6);
    setCoords({ top, left });
  }

  useLayoutEffect(() => {
    if (open) computePosition(menuRef.current);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        btnRef.current &&
        !btnRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScroll = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEsc);
    const raf = requestAnimationFrame(() => window.addEventListener('scroll', onScroll, true));
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEsc);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  async function runExport(kind) {
    setOpen(false);
    setBusy(true);
    try {
      const payload = {
        element: cardRef?.current || null,
        chartConfig,
        title,
        subtitle,
        formulaNote,
        table,
        filename: filename || title,
      };
      if (kind === 'png') {
        await exportCardAsPng(payload);
        onNotify?.(`Kartu "${title}" berhasil diekspor ke PNG.`);
      } else if (kind === 'pdf') {
        await exportCardAsPdf(payload);
        onNotify?.(`Kartu "${title}" berhasil diekspor ke PDF.`);
      } else if (kind === 'xlsx') {
        exportCardAsXlsx(payload);
        onNotify?.(`Data "${title}" berhasil diekspor ke Excel (.xlsx).`);
      }
    } catch (err) {
      onNotify?.(`Gagal ekspor ${kind.toUpperCase()}: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-export-wrap no-export">
      <button
        ref={btnRef}
        type="button"
        className={`card-export-btn ${compact ? 'compact' : ''} ${open ? 'active' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            computePosition(null);
            setOpen(true);
          }
        }}
        disabled={busy}
        title={`Unduh / Ekspor "${title}" (PNG, PDF, XLSX)`}
        aria-label={`Ekspor ${title}`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {busy ? (
          <Loader2 size={compact ? 12 : 13} className="spin" />
        ) : (
          <Download size={compact ? 12 : 13} strokeWidth={2.1} />
        )}
        {!compact && <span>Ekspor</span>}
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="kebab-menu card-export-menu"
            style={{ top: coords.top, left: coords.left }}
            role="menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-export-menu-label">Unduh / Ekspor Kartu</div>
            <button type="button" role="menuitem" className="kebab-item" onClick={() => runExport('png')}>
              <ImageIcon size={15} color="#0284c7" />
              <span>Gambar (.PNG)</span>
            </button>
            <button type="button" role="menuitem" className="kebab-item" onClick={() => runExport('pdf')}>
              <FileText size={15} color="#dc2626" />
              <span>Dokumen (.PDF)</span>
            </button>
            <button type="button" role="menuitem" className="kebab-item" onClick={() => runExport('xlsx')}>
              <FileSpreadsheet size={15} color="#15803d" />
              <span>Excel (.XLSX)</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}
