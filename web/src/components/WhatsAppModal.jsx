import React, { useEffect, useState } from 'react';
import { Copy, Check, ExternalLink, X, MessageSquare } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function WhatsAppModal({ onClose, onNotify }) {
  const [date, setDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  async function loadReport(targetDate = '') {
    setLoading(true);
    try {
      const qs = targetDate ? `?date=${encodeURIComponent(targetDate)}` : '';
      const data = await apiRequest(`/reports/whatsapp${qs}`);
      setReport(data);
      if (!targetDate && data.date) setDate(data.date);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport('');
  }, []);

  async function handleCopy() {
    if (!report?.text) return;
    try {
      await navigator.clipboard.writeText(report.text);
      setCopied(true);
      onNotify?.('Laporan sore 17:00 WIT disalin ke clipboard — siap tempel ke WhatsApp!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify?.('Gagal menyalin otomatis. Silakan blok dan salin teks laporan.', true);
    }
  }

  function handleOpenWa() {
    if (!report?.text) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(report.text)}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <MessageSquare size={20} color="#173b2d" />
            <div>
              <h3 className="card-title">Laporan Sore 17:00 WIT (Format WhatsApp KPG)</h3>
              <p className="card-desc">Dikirim Gabriel / Theo ke Dion & Pak Eng Go</p>
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="wa-report-date">Tanggal Laporan</label>
              <input
                id="wa-report-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  loadReport(e.target.value);
                }}
              />
            </div>
            <button className="btn btn-outline" onClick={() => loadReport(date)}>
              Muat Ulang
            </button>
          </div>

          {loading ? (
            <p style={{ color: 'var(--ink-muted)', fontSize: 13 }}>Menyusun rekap otomatis dari database...</p>
          ) : (
            <div className="wa-preview">{report?.text}</div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>
            Tutup
          </button>
          <button className="btn btn-outline" onClick={handleOpenWa} disabled={!report?.text}>
            <ExternalLink size={15} /> Buka WhatsApp
          </button>
          <button className="btn btn-primary" onClick={handleCopy} disabled={!report?.text}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Tersalin!' : 'Salin Laporan'}
          </button>
        </div>
      </div>
    </div>
  );
}
