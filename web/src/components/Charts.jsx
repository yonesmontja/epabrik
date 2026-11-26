import React from 'react';

export function DailyProductionChart({ series = [] }) {
  const recent = series.slice(-18);
  if (!recent.length) {
    return <p style={{ color: 'var(--ink-muted)', fontSize: 13 }}>Belum ada data produksi harian.</p>;
  }
  const maxKg = Math.max(...recent.map((d) => Number(d.effective_kg || 0)), 250);
  const width = 640;
  const height = 210;
  const padL = 42;
  const padB = 34;
  const padT = 16;
  const padR = 12;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const barW = Math.max(10, Math.floor(chartW / recent.length) - 8);

  const yTicks = [0, Math.round(maxKg * 0.5), Math.round(maxKg)];
  const targetLineY = padT + chartH - (Math.min(215, maxKg) / maxKg) * chartH;

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {yTicks.map((t) => {
          const y = padT + chartH - (t / maxKg) * chartH;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#ebe5d8" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#76857d" fontFamily="JetBrains Mono, monospace">
                {t}
              </text>
            </g>
          );
        })}

        {/* Target Lembur 215 kg/hari line */}
        <line
          x1={padL}
          y1={targetLineY}
          x2={width - padR}
          y2={targetLineY}
          stroke="#c67a19"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <text
          x={width - padR - 4}
          y={targetLineY - 5}
          textAnchor="end"
          fontSize="9.5"
          fontWeight="700"
          fill="#b4690e"
        >
          Target Lembur 215 kg/hr
        </text>

        {recent.map((d, idx) => {
          const val = Number(d.effective_kg || 0);
          const h = (val / maxKg) * chartH;
          const slotW = chartW / recent.length;
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const y = padT + chartH - h;
          const isHigh = val >= 215;
          const label = d.date.slice(5).replace('-', '/');
          return (
            <g key={d.date}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(2, h)}
                rx="4"
                fill={isHigh ? '#173b2d' : '#4a7c66'}
              >
                <title>{`${d.date}: ${val} kg (${d.output_sak25} sak 25kg) | Yield ${d.yield_pct ?? '-'}%`}</title>
              </rect>
              {idx % 2 === 0 && (
                <text
                  x={x + barW / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#66756d"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function StockCoverageBars({ alerts = [] }) {
  const maxDays = 180;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {alerts.map((item) => {
        const pct = Math.min(100, Math.round((Number(item.coverage_days || 0) / maxDays) * 100));
        const fillClass =
          item.status === 'Kritis' ? 'danger' : item.status === 'Pesan Ulang' ? 'amber' : '';
        return (
          <div key={item.code} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>{item.name}</span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                {Math.round(item.current_kg).toLocaleString('id-ID')} kg · <strong>{item.coverage_days} hr</strong>
              </span>
            </div>
            <div className="progress-track">
              <div className={`progress-fill ${fillClass}`} style={{ width: `${Math.max(4, pct)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
