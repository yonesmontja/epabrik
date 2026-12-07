import React, { useEffect, useRef, useState } from 'react';
import { MoreVertical } from 'lucide-react';

/**
 * Reusable Glassmorphic Kebab (⋮) Row Action Menu
 * Uses viewport-anchored fixed positioning so dropdowns are NEVER clipped inside overflow-x tables.
 */
export default function RowActionMenu({ items = [], label = 'Aksi baris' }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const visibleItems = items.filter((item) => item && !item.hidden);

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
    function handleScroll() {
      setOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [open]);

  if (!visibleItems.length) return null;

  function toggleMenu(e) {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 196;
      const approxHeight = visibleItems.length * 38 + 16;
      const openUp = rect.bottom + approxHeight > window.innerHeight - 16;
      const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
      const top = openUp ? Math.max(12, rect.top - approxHeight - 6) : rect.bottom + 6;
      setCoords({ top, left });
    }
    setOpen(true);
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
        title={label}
      >
        <MoreVertical size={16} />
      </button>

      {open && (
        <div
          ref={menuRef}
          className="kebab-menu"
          style={{ top: coords.top, left: coords.left }}
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          {visibleItems.map((item, idx) => {
            const Icon = item.icon;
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
                  {Icon && <Icon size={15} />}
                  <span>{item.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
