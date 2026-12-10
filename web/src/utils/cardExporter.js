import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import Chart from 'chart.js/auto';

const COMPANY_TITLE = 'PT Kampung Papua Global · Pabrik Pakan MARTEN (Wanggar, Nabire)';
const SYSTEM_LABEL = 'ePabrik MARTEN · https://kpg.saprapor.com';

export function safeFileName(str) {
  return String(str || 'ekspor_marten')
    .toLowerCase()
    .replace(/[^a-z0-9\-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 72);
}

function formatDateId() {
  return new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function triggerDownload(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Render Chart.js config to a crisp offscreen canvas with pure white background
 */
export async function renderChartStaticCanvas(config, width = 1120, height = 520, scale = 2) {
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${width}px;height:${height}px;pointer-events:none;background:#ffffff;`;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  host.appendChild(canvas);
  document.body.appendChild(host);

  const prevColor = Chart.defaults.color;
  const prevBorder = Chart.defaults.borderColor;
  Chart.defaults.color = '#1e293b';
  Chart.defaults.borderColor = '#e2e8f0';

  const whiteBgPlugin = {
    id: 'martenWhiteBg',
    beforeDraw(chart) {
      const ctx = chart.ctx;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, chart.width, chart.height);
      ctx.restore();
    },
  };

  let instance = null;
  try {
    instance = new Chart(canvas, {
      ...config,
      options: {
        ...(config.options || {}),
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        devicePixelRatio: scale,
      },
      plugins: [...(config.plugins || []), whiteBgPlugin],
    });
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    out.getContext('2d').drawImage(canvas, 0, 0);
    return out;
  } finally {
    instance?.destroy();
    Chart.defaults.color = prevColor;
    Chart.defaults.borderColor = prevBorder;
    host.remove();
  }
}

async function captureElementDataUrl(element) {
  return toPng(element, {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: '#ffffff',
    filter: (node) => {
      if (node && node.classList && node.classList.contains('no-export')) return false;
      return true;
    },
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Export any Dashboard Card or Custom Chart as a branded high-DPI PNG
 */
export async function exportCardAsPng({ element, chartConfig, title, subtitle = '', filename }) {
  const S = 2;
  const PAD = 32;
  const KOP = 104;
  const FOOT = 42;

  let contentImg;
  let contentW;
  let contentH;

  if (chartConfig) {
    const staticCanvas = await renderChartStaticCanvas(chartConfig, 1136, 520, S);
    contentImg = staticCanvas;
    contentW = 1136;
    contentH = 520;
  } else if (element) {
    const dataUrl = await captureElementDataUrl(element);
    const img = await loadImage(dataUrl);
    contentImg = img;
    const rect = element.getBoundingClientRect();
    contentW = Math.max(640, Math.min(1160, Math.round(rect.width)));
    contentH = Math.round((img.height / Math.max(1, img.width)) * contentW);
  } else {
    throw new Error('Tidak ada elemen kartu atau grafik yang dapat diekspor ke PNG.');
  }

  const W = contentW + PAD * 2;
  const H = KOP + contentH + FOOT + PAD;
  const out = document.createElement('canvas');
  out.width = W * S;
  out.height = H * S;
  const ctx = out.getContext('2d');
  ctx.scale(S, S);

  // Canvas background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Top forest-green accent strip
  ctx.fillStyle = '#1b4d3e';
  ctx.fillRect(0, 0, W, 8);

  // Header text
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1b4d3e';
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(COMPANY_TITLE.toUpperCase(), PAD, 34, W - PAD * 2);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(title || 'Kartu Dashboard MARTEN', PAD, 62, W - PAD * 2);

  if (subtitle) {
    ctx.fillStyle = '#475569';
    ctx.font = '500 12.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, PAD, 84, W - PAD * 2);
  }

  // Divider
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, KOP - 8);
  ctx.lineTo(W - PAD, KOP - 8);
  ctx.stroke();

  // Visual Card / Chart
  ctx.drawImage(contentImg, PAD, KOP, contentW, contentH);

  // Footer
  const fy = KOP + contentH + 22;
  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(PAD, fy - 12);
  ctx.lineTo(W - PAD, fy - 12);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '500 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(SYSTEM_LABEL, PAD, fy + 6);
  ctx.textAlign = 'right';
  ctx.fillText(`Diekspor: ${formatDateId()}`, W - PAD, fy + 6);

  triggerDownload(out.toDataURL('image/png'), `${safeFileName(filename || title)}.png`);
}

/**
 * Export any Dashboard Card or Custom Chart as an executive A4 PDF (Visual + Structured Data Table + Formula Note)
 */
export async function exportCardAsPdf({
  element,
  chartConfig,
  title,
  subtitle = '',
  formulaNote = '',
  table = null,
  filename,
}) {
  const isWide = Boolean(chartConfig) || (table?.headers?.length || 0) >= 5;
  const doc = new jsPDF({
    orientation: isWide ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const margin = 14;
  const usableW = pw - margin * 2;

  // Forest-green executive header banner
  doc.setFillColor(27, 77, 62);
  doc.rect(0, 0, pw, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(COMPANY_TITLE.toUpperCase(), margin, 9);
  doc.setFontSize(14);
  doc.text(String(title || 'Laporan Kartu Dashboard'), margin, 17.5);

  let y = 30;
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  if (subtitle) {
    const subLines = doc.splitTextToSize(subtitle, usableW);
    doc.text(subLines, margin, y);
    y += subLines.length * 4.5 + 2;
  }

  // Embed visual snapshot
  try {
    let imgData = null;
    let ratio = 0.45;
    if (chartConfig) {
      const staticCanvas = await renderChartStaticCanvas(chartConfig, 1120, 480, 2);
      imgData = staticCanvas.toDataURL('image/png');
      ratio = 480 / 1120;
    } else if (element) {
      imgData = await captureElementDataUrl(element);
      const img = await loadImage(imgData);
      ratio = img.height / Math.max(1, img.width);
    }

    if (imgData) {
      const maxH = isWide ? 82 : 76;
      let imgW = usableW;
      let imgH = imgW * ratio;
      if (imgH > maxH) {
        imgH = maxH;
        imgW = imgH / Math.max(0.05, ratio);
      }
      const xPos = margin + (usableW - imgW) / 2;
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(xPos - 1, y - 1, imgW + 2, imgH + 2, 2, 2);
      doc.addImage(imgData, 'PNG', xPos, y, imgW, imgH);
      y += imgH + 7;
    }
  } catch {
    // Graceful fallback: continue with tabular PDF if DOM capture fails
  }

  // Structured data table
  if (table?.headers?.length && table?.rows?.length) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [table.headers.map((h) => String(h))],
      body: table.rows.map((r) => r.map((v) => (v === null || v === undefined ? '-' : String(v)))),
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 2.5,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
      },
      headStyles: {
        fillColor: [27, 77, 62],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });
    y = (doc.lastAutoTable?.finalY || y) + 6;
  }

  // Scientific formula note
  if (formulaNote) {
    if (y > ph - 26) {
      doc.addPage();
      y = 18;
    }
    doc.setFillColor(232, 243, 238);
    const noteLines = doc.splitTextToSize(`Formula Ilmiah: ${formulaNote}`, usableW - 6);
    const boxH = noteLines.length * 4 + 5;
    doc.roundedRect(margin, y, usableW, boxH, 1.5, 1.5, 'F');
    doc.setTextColor(27, 77, 62);
    doc.setFontSize(7.8);
    doc.text(noteLines, margin + 3, y + 4.5);
  }

  // Page footer on all pages
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, ph - 11, pw - margin, ph - 11);
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    doc.text(`${SYSTEM_LABEL} · Diekspor: ${formatDateId()}`, margin, ph - 6.5);
    doc.text(`Halaman ${p} / ${totalPages}`, pw - margin, ph - 6.5, { align: 'right' });
  }

  doc.save(`${safeFileName(filename || title)}.pdf`);
}

/**
 * Export any Dashboard Card or Custom Chart as a real Excel (.xlsx) workbook
 */
export function exportCardAsXlsx({ title, subtitle = '', formulaNote = '', table, filename }) {
  const headers = table?.headers?.length ? table.headers : ['Metrik', 'Nilai'];
  const rows = table?.rows?.length ? table.rows : [['Informasi', 'Belum ada data']];

  const aoa = [
    [COMPANY_TITLE],
    [title || 'Data Kartu Dashboard MARTEN'],
    [subtitle || ''],
    ...(formulaNote ? [[`Formula Ilmiah: ${formulaNote}`]] : []),
    [`Diekspor pada: ${formatDateId()}`],
    [],
    headers,
    ...rows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = headers.map((h, ci) => {
    const maxLen = Math.max(
      String(h || '').length,
      ...rows.map((r) => String(r[ci] ?? '').length)
    );
    return { wch: Math.min(44, Math.max(14, maxLen + 4)) };
  });

  const wb = XLSX.utils.book_new();
  const sheetName = String(title || 'Data')
    .replace(/[\\/?*[\]:]/g, '')
    .slice(0, 30) || 'Data';
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${safeFileName(filename || title)}.xlsx`);
}
