import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, ShieldAlert, AlertTriangle, CheckCircle2, X } from 'lucide-react';

const ConfirmContext = createContext(null);

export function ConfirmDialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);
  const confirmBtnRef = useRef(null);

  const closeWith = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(Boolean(result));
  }, []);

  const confirm = useCallback((options) => {
    const normalized =
      typeof options === 'string'
        ? { title: 'Konfirmasi Tindakan', message: options }
        : options || {};

    return new Promise((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setDialog({
        title: normalized.title || 'Konfirmasi Tindakan',
        message: normalized.message || 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
        highlight: normalized.highlight || '',
        note:
          normalized.note !== undefined
            ? normalized.note
            : normalized.variant === 'danger'
              ? 'Data yang dihapus tidak dapat dikembalikan.'
              : '',
        variant: normalized.variant || 'danger', // 'danger' | 'warning' | 'info'
        confirmLabel:
          normalized.confirmLabel ||
          (normalized.variant === 'warning'
            ? 'Ya, Lanjutkan'
            : normalized.variant === 'info'
              ? 'Konfirmasi'
              : 'Ya, Hapus'),
        cancelLabel: normalized.cancelLabel || 'Batal',
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWith(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = setTimeout(() => {
      confirmBtnRef.current?.focus();
    }, 30);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [dialog, closeWith]);

  const variant = dialog?.variant || 'danger';
  const Icon =
    variant === 'danger'
      ? Trash2
      : variant === 'warning'
        ? ShieldAlert
        : variant === 'info'
          ? CheckCircle2
          : AlertTriangle;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog &&
        createPortal(
          <div
            className="confirm-backdrop"
            role="presentation"
            onClick={() => closeWith(false)}
          >
            <div
              className={`confirm-dialog confirm-${variant}`}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-dialog-title"
              aria-describedby="confirm-dialog-desc"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="confirm-close-btn"
                onClick={() => closeWith(false)}
                aria-label="Tutup dialog"
              >
                <X size={16} />
              </button>

              <div className="confirm-body">
                <div className={`confirm-icon-wrap confirm-icon-${variant}`}>
                  <Icon size={22} />
                </div>

                <div className="confirm-text-col">
                  <h3 id="confirm-dialog-title" className="confirm-title">
                    {dialog.title}
                  </h3>

                  {dialog.highlight && (
                    <div className="confirm-highlight mono">{dialog.highlight}</div>
                  )}

                  <p id="confirm-dialog-desc" className="confirm-message">
                    {dialog.message}
                  </p>

                  {dialog.note && (
                    <div className="confirm-note">
                      <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                      <span>{dialog.note}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="confirm-footer">
                <button
                  type="button"
                  className="btn btn-outline confirm-cancel-btn"
                  onClick={() => closeWith(false)}
                >
                  {dialog.cancelLabel}
                </button>
                <button
                  ref={confirmBtnRef}
                  type="button"
                  className={`btn ${
                    variant === 'danger'
                      ? 'btn-danger'
                      : variant === 'warning'
                        ? 'btn-amber'
                        : 'btn-primary'
                  } confirm-ok-btn`}
                  onClick={() => closeWith(true)}
                >
                  <Icon size={15} />
                  {dialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    return (opts) =>
      Promise.resolve(
        window.confirm(typeof opts === 'string' ? opts : opts?.message || 'Lanjutkan?')
      );
  }
  return ctx;
}
