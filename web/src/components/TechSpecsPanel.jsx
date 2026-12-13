import React, { useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  FileCode2,
  BookOpenCheck,
  Download,
  ExternalLink,
  FolderOpen,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { apiRequest, buildAuthUrl } from '../api/client';

function formatBytes(bytes) {
  const b = Number(bytes || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

const FORMAT_META = {
  XLSX: { icon: FileSpreadsheet, color: '#15803d', bg: '#dcfce7', label: 'Excel Workbook (.xlsx)' },
  PDF: { icon: FileText, color: '#dc2626', bg: '#fee2e2', label: 'Dokumen PDF A4 (.pdf)' },
  DOCX: { icon: BookOpenCheck, color: '#1d4ed8', bg: '#dbeafe', label: 'Microsoft Word (.docx)' },
  MD: { icon: FileCode2, color: '#7c3aed', bg: '#f3e8ff', label: 'Markdown Teknis (.md)' },
};

export default function TechSpecsPanel({ onNotify }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  async function loadSpecs() {
    try {
      const res = await apiRequest('/docs/spesifikasi-awal');
      setInfo(res);
    } catch {
      setInfo(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSpecs();
  }, []);

  async function handleSyncDocs() {
    setSyncing(true);
    try {
      const res = await apiRequest('/docs/spesifikasi-awal/sync', { method: 'POST' });
      onNotify?.(res.summary || 'Seluruh berkas dokumen teknis & disertasi berhasil disinkronkan!');
      await loadSpecs();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyinkronkan dokumen teknis.', true);
    } finally {
      setSyncing(false);
    }
  }

  if (loading) {
    return (
      <div className="card" style={{ marginBottom: 18 }}>
        Memuat paket Dokumen Teknis Konsep Awal (URS, ARS &amp; Formula Ilmiah)...
      </div>
    );
  }
  if (!info || !info.files?.length) return null;

  return (
    <div className="card tech-specs-card" style={{ marginBottom: 18 }}>
      <div className="card-header">
        <div>
          <h3 className="card-title">
            Paket Dokumen Teknis Konsep Awal (URS, ARS, Formula Ilmiah &amp; Work-Order SE)
          </h3>
          <p className="card-desc">
            4 berkas tersinkronisasi hasil <em>reverse engineering</em> ePabrik berbasis <strong>Checklist Manufaktur v4 (190 item)</strong> &amp; <strong>Functional Block Diagram (14 langkah)</strong> — tersedia untuk unduh langsung dari aplikasi maupun di subfolder Google Drive <strong>{info.folder_name}</strong>.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8, fontSize: 11.5, color: 'var(--ink-muted)' }}>
            <span className="badge badge-ok">
              <Clock size={11} /> Auto-Sync 2×/Minggu (AUTO-06)
            </span>
            {info.last_synced_at && (
              <span className="mono">
                Terakhir disinkronkan: {String(info.last_synced_at).replace('T', ' ').slice(0, 16)} UTC
              </span>
            )}
            {info.next_scheduled_sync_at && (
              <span className="mono">
                · Jadwal berikutnya: {String(info.next_scheduled_sync_at).slice(0, 10)}
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            id="btn-sync-tech-docs"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSyncDocs}
            disabled={syncing}
          >
            <RefreshCw size={14} className={syncing ? 'spin' : ''} />
            {syncing ? 'Menyinkronkan...' : 'Sinkron & Update Dokumen'}
          </button>
          <a
            className="btn btn-outline btn-sm"
            href={info.folder_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <FolderOpen size={14} /> Buka Folder {info.folder_name}
          </a>
        </div>
      </div>

      <div className="tech-specs-grid">
        {info.files.map((f) => {
          const meta = FORMAT_META[f.format] || FORMAT_META.PDF;
          const Icon = meta.icon;
          return (
            <div key={f.filename} className="tech-spec-item">
              <div className="tech-spec-top">
                <div className="tech-spec-icon" style={{ background: meta.bg, color: meta.color }}>
                  <Icon size={18} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="tech-spec-badge-row">
                    <span className="badge" style={{ background: meta.bg, color: meta.color }}>
                      {f.format}
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      {formatBytes(f.size_bytes)}
                    </span>
                  </div>
                  <div className="tech-spec-name" title={f.filename}>
                    {meta.label}
                  </div>
                </div>
              </div>

              <p className="tech-spec-desc">{f.description}</p>

              <div className="tech-spec-actions">
                <a className="btn btn-primary btn-sm" href={buildAuthUrl(f.download_url)} download={f.filename}>
                  <Download size={14} /> Unduh {f.format}
                </a>
                {f.gdrive_url && (
                  <a
                    className="btn btn-outline btn-sm"
                    href={f.gdrive_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={13} /> GDrive
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
