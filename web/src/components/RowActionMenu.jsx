import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

/**
 * Reusable Glassmorphic Kebab (⋮) Row Action Menu
 * Renders into document.body via React Portal so CSS backdrop-filter / transform / overflow
 * on parent .card or .table-wrap NEVER traps or clips the fixed-position dropdown.
 */
export default function RowActionMenu({ items = [], label = 'Aksi baris' }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: -9999, left: -9999 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  // Filter out hidden items and clean up standalone leading/trailing/duplicate dividers
  const visibleItems = items
    .filter((item) => item && !item.hidden)
    .filter((item, idx, arr) => {
      const isStandaloneDivider = item.divider && !item.label;
      if (!isStandaloneDivider) return true;
      if (idx === 0 || idx === arr.length - 1) return false;
      const prev = arr[idx - 1];
      return !(prev.divider && !prev.label);
    });

  const actionCount = visibleItems.filter((item) => Boolean(item.label)).length;

  function computePosition(menuEl) {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = menuEl?.offsetWidth || 208;
    const menuHeight = menuEl?.offsetHeight || Math.max(48, visibleItems.length * 36 + 14);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < menuHeight && spaceAbove > spaceBelow;

    const left = Math.max(
      10,
      Math.min(window.innerWidth - menuWidth - 10, rect.right - menuWidth)
    );
    const top = openUp
      ? Math.max(10, rect.top - menuHeight - 6)
      : Math.min(window.innerHeight - menuHeight - 10, rect.bottom + 6);

    setCoords({ top, left });
  }

  // Refine exact position once the portal menu mounts and has real offsetWidth/offsetHeight
  useLayoutEffect(() => {
    if (!open) return;
    computePosition(menuRef.current);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    function handleClickOutside(e) {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        btnRef.current &&
        !btnRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    function handleScroll(e) {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      setOpen(false);
    }

    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleScroll);

    // Attach scroll listener on next frame so browser focus-scroll on click doesn't close menu immediately
    let scrollAttached = false;
    const rafId = window.requestAnimationFrame(() => {
      window.addEventListener('scroll', handleScroll, true);
      scrollAttached = true;
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleScroll);
      if (scrollAttached) {
        window.removeEventListener('scroll', handleScroll, true);
      }
    };
  }, [open]);

  if (!actionCount) return null;

  function toggleMenu(e) {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    computePosition(null);
    setOpen(true);
  }

  function renderIcon(icon) {
    if (!icon) return null;
    if (React.isValidElement(icon)) return icon;
    const IconComp = icon;
    return <IconComp size={15} />;
  }

  return (
    <div className="kebab-wrap">
      <button
        ref={btnRef}
        type="button"
        className={`kebab-btn ${open ? 'active' : ''}`}
        onClick={toggleMenu}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        title={label}
      >
        <MoreVertical size={16} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="kebab-menu"
            style={{ top: coords.top, left: coords.left }}
            role="menu"
            onClick={(e) => e.stopPropagation()}
          >
            {visibleItems.map((item, idx) => {
              if (item.divider && !item.label) {
                return <div key={`div-${idx}`} className="kebab-divider" />;
              }
              return (
                <React.Fragment key={item.label || idx}>
                  {item.divider && idx > 0 && <div className="kebab-divider" />}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    className={`kebab-item ${item.danger ? 'danger' : ''}`}
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                  >
                    {renderIcon(item.icon)}
                    <span>{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
