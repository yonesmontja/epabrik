import React, { useEffect, useState } from 'react';
import {
  Smartphone,
  Download,
  ShieldAlert,
  CheckCircle2,
  Copy,
  Check,
  AlertTriangle,
  Wifi,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

const INSTALL_STEPS = [
  {
    num: 1,
    title: 'Unduh File .apk & Abaikan Peringatan Browser ("File mungkin berbahaya")',
    summary:
      'Ketuk tombol "Unduh APK" di atas dari HP Android Anda (Chrome/Edge/Firefox). Jika muncul pop-up "File mungkin berbahaya / File might be harmful", ketuk "Tetap download / Download anyway".',
    tip: 'Peringatan ini otomatis muncul di Chrome untuk semua file .apk yang diunduh di luar Google Play Store, termasuk aplikasi internal perusahaan.',
  },
  {
    num: 2,
    title: 'Aktifkan Izin "Instal Aplikasi Tidak Dikenal" (Install Unknown Apps)',
    summary:
      'Buka file .apk yang selesai diunduh (via notifikasi atau menu Download Chrome). Jika Android menampilkan pesan keamanan "Demi keamanan, ponsel Anda tidak diizinkan menginstal aplikasi tidak dikenal dari sumber ini":',
    bullets: [
      'Ketuk tombol "Setelan" (Settings) pada pop-up tersebut.',
      'Aktifkan sakelar "Izinkan dari sumber ini" (Allow from this source) untuk browser Chrome/File Manager.',
      'Tekan tombol Kembali (Back) lalu ketuk "Instal" (Install).',
    ],
  },
  {
    num: 3,
    title: 'Antisipasi Peringatan Google Play Protect ("Aplikasi tidak aman diblokir")',
    summary:
      'Karena MARTEN KPG adalah aplikasi internal privat PT Kampung Papua Global (tidak dipublikasikan ke Play Store publik), Google Play Protect bisa memunculkan dialog blokir saat instalasi.',
    bullets: [
      'Pada kotak dialog Play Protect, JANGAN tekan OK langsung — ketuk tulisan kecil "Detail selengkapnya" (More details).',
      'Ketuk "Tetap instal" (Install anyway).',
      'Jika diminta verifikasi sidik jari/PIN layar HP, masukkan untuk melanjutkan pemasangan.',
    ],
  },
  {
    num: 4,
    title: 'Antisipasi Khusus Merek HP (Samsung, Xiaomi/Redmi, OPPO/Vivo/Realme)',
    summary:
      'Beberapa merek HP Android terbaru menerapkan lapisan keamanan tambahan untuk pemasangan file .apk:',
    bullets: [
      'Samsung (One UI 6+): Jika muncul "Diblokir oleh Pemblokir Otomatis (Auto Blocker)", buka Pengaturan HP → Keamanan dan privasi → Pemblokir Otomatis → matikan sementara saat instalasi, lalu aktifkan kembali setelah MARTEN terpasang.',
      'Xiaomi / Redmi / POCO (MIUI / HyperOS): Jika muncul hitung mundur 10 detik "Peringatan Keamanan", centang "Saya menyadari kemungkinan risikonya" → tunggu 10 detik → ketuk OK / Tetap Instal.',
      'OPPO / Realme / Vivo: Aktifkan izin "Instalasi dari browser ini" dan masukkan sandi/PIN perangkat bila diminta.',
    ],
  },
  {
    num: 5,
    title: 'Sinkronisasi Awal ke Server Publik (https://kpg.saprapor.com)',
    summary:
      'Setelah aplikasi MARTEN KPG terpasang dan dibuka di HP:',
    bullets: [
      'Buka tab "Operasi" → sub-tab "4W1H & Sync".',
      'Pastikan Alamat Server terisi https://kpg.saprapor.com (atau ketuk tombol cepat "Gunakan Server Publik kpg.saprapor.com").',
      'Isi Nama Operator/Username Anda (mis. Dion, Theo, atau Gabriel), lalu ketuk "Sync Server".',
      'Mode Offline-First aktif otomatis: pencatatan tetap jalan di area pabrik tanpa sinyal dan otomatis terkirim saat internet kembali tersambung.',
    ],
  },
];

const TROUBLESHOOTING = [
  {
    q: 'Muncul pesan "Aplikasi tidak terinstal" (App not installed)?',
    a: 'Hapus (uninstall) versi MARTEN KPG lama terlebih dahulu jika ada perbedaan tanda tangan build, lalu pastikan ruang penyimpanan HP tersisa minimal 150 MB. Jika HP Anda model lama (32-bit), unduh varian "Android Lama 32-bit (armv7)".',
  },
  {
    q: 'Muncul pesan "Terjadi masalah saat mengurai paket" (Parse error)?',
    a: 'File unduhan belum selesai sempurna (sinyal terputus) atau versi Android di bawah 6.0. Hapus file lama di folder Download lalu unduh ulang hingga 100%.',
  },
  {
    q: 'Bagaimana cara mengirim file/link ini ke HP operator lain (Theo, Gabriel, Pit)?',
    a: 'Klik tombol "Salin Link Unduhan WA" di bawah, lalu tempel di grup WhatsApp pabrik. Operator tinggal klik tautannya dari HP untuk langsung mengunduh tanpa harus login dulu.',
  },
];

export default function AndroidDownloadModal({ onClose, onNotify }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [checkedSteps, setCheckedSteps] = useState({});

  useEffect(() => {
    apiRequest('/downloads/android-info')
      .then((res) => setInfo(res))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, []);

  const primaryFile = info?.files?.find((f) => f.recommended) || info?.files?.[0] || null;
  const secondaryFiles = (info?.files || []).filter((f) => f.id !== primaryFile?.id);
  const publicOrigin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : info?.default_server || 'https://kpg.saprapor.com';
  const shareDownloadUrl = `${publicOrigin}${primaryFile?.download_url || '/api/downloads/android-apk'}`;

  function handleCopyShareLink() {
    const waText =
      `Unduh Aplikasi Android MARTEN KPG (v${info?.version || '1.9.0'}):\n` +
      `${shareDownloadUrl}\n\n` +
      `Tips pasang di HP Android:\n` +
      `1. Klik link di Chrome → pilih "Tetap download"\n` +
      `2. Buka file .apk → aktifkan "Izinkan dari sumber ini"\n` +
      `3. Jika muncul Play Protect → klik "Detail selengkapnya" → "Tetap instal"\n` +
      `4. Buka aplikasi → pilih akun Anda (Theo/Gabriel/Pit/Jidon/dll.) & masukkan PIN → Sync Server (${info?.default_server || 'https://kpg.saprapor.com'})`;

    navigator.clipboard?.writeText(waText).then(() => {
      setCopiedLink(true);
      onNotify?.('Link unduhan & panduan singkat WA tersalin ke clipboard!');
      setTimeout(() => setCopiedLink(false), 2600);
    });
  }

  function toggleStep(num) {
    setCheckedSteps((prev) => ({ ...prev, [num]: !prev[num] }));
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 760 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Unduh Aplikasi Android MARTEN KPG & Panduan Pemasangan"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--brand-forest-soft)',
                color: 'var(--brand-forest)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Smartphone size={19} />
            </div>
            <div>
              <h3 className="card-title" style={{ margin: 0 }}>
                Unduh Aplikasi Android MARTEN KPG (.apk)
              </h3>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Tersinkron ke {info?.default_server || 'https://kpg.saprapor.com'} · Mode Offline-First Lapangan
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Tutup">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: 16 }}>
          {/* Hero Download Card */}
          <div
            style={{
              padding: 18,
              borderRadius: 14,
              background: 'linear-gradient(135deg, var(--brand-forest) 0%, var(--brand-forest-mid) 100%)',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              boxShadow: '0 10px 26px rgba(15, 36, 27, 0.22)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <img
                src="/marten-logo.jpg"
                alt="MARTEN KPG"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 14,
                  objectFit: 'cover',
                  border: '2px solid rgba(255,255,255,0.28)',
                }}
              />
              <div style={{ flex: 1, minWidth: 210 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 16 }}>MARTEN KPG Android</strong>
                  <span
                    className="mono"
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 99,
                      background: 'rgba(255, 215, 153, 0.2)',
                      color: '#ffd799',
                      border: '1px solid rgba(255, 215, 153, 0.35)',
                    }}
                  >
                    v{info?.version || '1.9.0'}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.86, marginTop: 4 }}>
                  RBAC 9 Role Dinamis · Login Per-Akun & Ganti PIN · Kalkulator Mixing ME v9.1 · Laporan WA 17:00 WIT
                </div>
                {primaryFile && (
                  <div className="mono" style={{ fontSize: 11.5, opacity: 0.78, marginTop: 5 }}>
                    {primaryFile.filename} · {primaryFile.size_mb} MB · Min. {info?.min_android || 'Android 6.0+'}
                  </div>
                )}
              </div>
            </div>

            {loading ? (
              <div style={{ fontSize: 13, opacity: 0.85 }}>Memeriksa paket APK di server...</div>
            ) : primaryFile ? (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <a
                  href={primaryFile.download_url}
                  download={primaryFile.filename}
                  className="btn btn-amber"
                  style={{ fontWeight: 800, padding: '10px 18px', textDecoration: 'none' }}
                  onClick={() => onNotify?.(`Mengunduh ${primaryFile.filename} (${primaryFile.size_mb} MB)...`)}
                >
                  <Download size={16} /> Unduh APK Sekarang ({primaryFile.size_mb} MB)
                </a>

                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    background: 'rgba(255,255,255,0.14)',
                    color: '#ffffff',
                    border: '1px solid rgba(255,255,255,0.28)',
                    padding: '9px 14px',
                  }}
                  onClick={handleCopyShareLink}
                >
                  {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                  {copiedLink ? 'Tersalin untuk WhatsApp!' : 'Salin Link Unduhan WA'}
                </button>
              </div>
            ) : (
              <div
                style={{
                  background: 'rgba(220, 38, 38, 0.2)',
                  border: '1px solid rgba(254, 202, 202, 0.4)',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontSize: 12.5,
                }}
              >
                File APK belum ditemukan di folder rilis server. Hubungi admin untuk membangun paket rilis (`flutter build apk --release`).
              </div>
            )}

            {secondaryFiles.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  flexWrap: 'wrap',
                  paddingTop: 8,
                  borderTop: '1px solid rgba(255,255,255,0.14)',
                  fontSize: 12,
                  alignItems: 'center',
                }}
              >
                <span style={{ opacity: 0.8 }}>Varian lain:</span>
                {secondaryFiles.map((f) => (
                  <a
                    key={f.id}
                    href={f.download_url}
                    download={f.filename}
                    style={{
                      color: '#ffd799',
                      textDecoration: 'underline',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Download size={12} /> {f.label} ({f.size_mb} MB)
                  </a>
                ))}
              </div>
            )}

            {primaryFile?.sha256 && (
              <div
                className="mono"
                style={{
                  fontSize: 10.5,
                  opacity: 0.72,
                  wordBreak: 'break-all',
                  background: 'rgba(0,0,0,0.2)',
                  padding: '6px 9px',
                  borderRadius: 8,
                }}
              >
                SHA-256: {primaryFile.sha256}
              </div>
            )}
          </div>

          {/* Security Notice Banner */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 12,
              background: 'var(--status-warn-bg)',
              border: '1px solid rgba(217, 119, 6, 0.3)',
              color: 'var(--status-warn)',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <ShieldAlert size={19} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>Mengapa Android menampilkan peringatan keamanan saat memasang .apk ini?</strong>
              <div style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                Aplikasi <strong>MARTEN KPG</strong> didistribusikan secara privat langsung dari server pabrik{' '}
                <span className="mono">kpg.saprapor.com</span> (bukan melalui Google Play Store publik). Ikuti 5 langkah antisipasi di bawah agar pemasangan berjalan mulus di semua merek HP Android.
              </div>
            </div>
          </div>

          {/* 5-Step Interactive Installation Guide */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ fontSize: 14.5 }}>
                Panduan Pemasangan &amp; Antisipasi Kendala di HP Android
              </strong>
              <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                Klik tahap untuk mencentang ({Object.values(checkedSteps).filter(Boolean).length}/{INSTALL_STEPS.length})
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {INSTALL_STEPS.map((st) => {
                const done = Boolean(checkedSteps[st.num]);
                return (
                  <div
                    key={st.num}
                    className={`sop-step ${done ? 'done' : ''}`}
                    onClick={() => toggleStep(st.num)}
                    style={{ alignItems: 'flex-start' }}
                  >
                    <div className="sop-step-num" style={{ marginTop: 1 }}>
                      {done ? <CheckCircle2 size={15} /> : st.num}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.2 }}>{st.title}</div>
                      <div style={{ fontSize: 12.3, color: 'var(--ink-secondary)', marginTop: 3, lineHeight: 1.48 }}>
                        {st.summary}
                      </div>
                      {st.bullets && (
                        <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: 12.2, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                          {st.bullets.map((b, i) => (
                            <li key={i} style={{ marginBottom: 3 }}>{b}</li>
                          ))}
                        </ul>
                      )}
                      {st.tip && (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 5, fontStyle: 'italic' }}>
                          Catatan: {st.tip}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Troubleshooting Accordion */}
          <div
            style={{
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              overflow: 'hidden',
              background: 'var(--bg-surface-subtle)',
            }}
          >
            <div
              style={{
                padding: '10px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              <HelpCircle size={15} color="var(--brand-forest)" />
              Antisipasi Masalah Umum (Troubleshooting)
            </div>
            {TROUBLESHOOTING.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} style={{ borderBottom: idx < TROUBLESHOOTING.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      padding: '10px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      textAlign: 'left',
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: 'var(--ink-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <AlertTriangle size={13} color="var(--brand-amber)" />
                      {item.q}
                    </span>
                    {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                  {isOpen && (
                    <div style={{ padding: '0 14px 12px 34px', fontSize: 12.2, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--ink-muted)' }}>
            <Wifi size={13} /> Server Default: <strong className="mono">{info?.default_server || 'https://kpg.saprapor.com'}</strong>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              Tutup
            </button>
            {primaryFile && (
              <a
                href={primaryFile.download_url}
                download={primaryFile.filename}
                className="btn btn-primary btn-sm"
                style={{ textDecoration: 'none' }}
              >
                <Download size={14} /> Unduh {primaryFile.filename}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
