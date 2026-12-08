import React, { useEffect, useState } from 'react';
import { Calculator, Flame, ArrowRight, Save, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest, formatNum, formatRp } from '../api/client';

export default function FormulasiPage({ onTransferToProduction, onNotify }) {
  const [scenario, setScenario] = useState('B');
  const [fishPreset, setFishPreset] = useState('v3');
  const [bekatulRatio, setBekatulRatio] = useState(0.92);
  const [formulaData, setFormulaData] = useState(null);

  // Reverse Mixing Calculator State
  const [mixVariant, setMixVariant] = useState('Grower');
  const [mixMode, setMixMode] = useState('ingredient');
  const [anchorCode, setAnchorCode] = useState('JAGUNG');
  const [anchorKg, setAnchorKg] = useState(40);
  const [useHotWaterSop, setUseHotWaterSop] = useState(true);
  const [mixResult, setMixResult] = useState(null);

  const [editingPrice, setEditingPrice] = useState({});

  async function loadFormulas(sc = scenario, fp = fishPreset, br = bekatulRatio) {
    try {
      const data = await apiRequest(`/formulas?scenario=${sc}&fish_preset=${fp}&bekatul_ratio=${br}`);
      setFormulaData(data);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function runMixCalc(overrides = {}) {
    try {
      const payload = {
        scenario: overrides.scenario ?? scenario,
        fish_preset: overrides.fishPreset ?? fishPreset,
        bekatul_ratio: overrides.bekatulRatio ?? bekatulRatio,
        variant: overrides.variant ?? mixVariant,
        mode: overrides.mode ?? mixMode,
        anchor_code: overrides.anchorCode ?? anchorCode,
        anchor_kg: Number(overrides.anchorKg ?? anchorKg) || 1,
        use_hot_water_sop_lignobond: overrides.useHotWaterSop ?? useHotWaterSop,
      };
      const res = await apiRequest('/formulas/mix', { method: 'POST', body: payload });
      setMixResult(res);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    loadFormulas();
    runMixCalc();
  }, [scenario, fishPreset, bekatulRatio]);

  useEffect(() => {
    runMixCalc();
  }, [mixVariant, mixMode, anchorCode, anchorKg, useHotWaterSop]);

  async function saveActiveConfig() {
    try {
      await apiRequest('/config', {
        method: 'PATCH',
        body: {
          active_scenario: scenario,
          fish_preset: fishPreset,
          bekatul_ratio: String(bekatulRatio),
        },
      });
      onNotify?.(`Konfigurasi aktif disimpan: Skenario ${scenario}, Preset ${fishPreset}, Dedak ${Math.round(bekatulRatio * 100)}:${Math.round((1 - bekatulRatio) * 100)}`);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function updateMaterialPrice(code) {
    const newPrice = Number(editingPrice[code]);
    if (!newPrice || newPrice <= 0) return;
    try {
      await apiRequest(`/materials/${code}`, {
        method: 'PATCH',
        body: { price_per_kg: newPrice },
      });
      onNotify?.(`Harga bahan ${code} diperbarui menjadi ${formatRp(newPrice)}/kg`);
      loadFormulas();
      runMixCalc();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  function handleSendToProduction() {
    if (!mixResult) return;
    const findKg = (c) => mixResult.items.find((i) => i.code === c)?.kg || 0;
    onTransferToProduction?.({
      variant: mixResult.variant,
      jagung_kg: findKg('JAGUNG'),
      dedak_kg: findKg('DEDAK_CUSTOM'),
      tepung_ikan_kg: findKg('TEPUNG_IKAN'),
      mineral10_kg: findKg('MINERAL10'),
      pigmix_kg: findKg('PIGMIX'),
      lignobond_kg: findKg('LIGNOBOND'),
      output_sak25: mixResult.expected_output.sak_25kg,
      weighed_kg: mixResult.expected_output.kg,
      water_temp_c: 90,
      water_liters: mixResult.wet_mixing_sop.hot_water_liters_min,
      conditioning_min: 18,
      moisture_dough_pct: 28,
      moisture_dry_pct: 10.8,
    });
  }

  const variantsList = formulaData ? Object.values(formulaData.variants) : [];

  return (
    <>
      {/* Solver Configuration Bar */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Solver Formulasi ME (Sinkron Worksheet v9.1 & Kalkulator KPG v3)</h2>
            <p className="card-desc">
              Skenario B (Tanpa Minyak) memecahkan rasio Jagung : Dedak secara otomatis agar tepat mencapai ME 3.100 kkal/kg.
            </p>
          </div>
          <button className="btn btn-primary btn-sm" onClick={saveActiveConfig}>
            <Save size={14} /> Simpan sebagai Formula Aktif
          </button>
        </div>

        <div className="form-grid-3">
          <div className="field">
            <label htmlFor="sel-scenario">Skenario Produksi</label>
            <select id="sel-scenario" value={scenario} onChange={(e) => setScenario(e.target.value)}>
              <option value="B">Skenario B — Tanpa Minyak (Aktif Produksi Riil)</option>
              <option value="A">Skenario A — Dengan Minyak Sawit 2,6% (Rujukan)</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="sel-preset">Preset Inklusi Tepung Ikan</label>
            <select id="sel-preset" value={fishPreset} onChange={(e) => setFishPreset(e.target.value)}>
              <option value="v3">Formula Baru v3 — 33% / 27% / 21% (Step -6%)</option>
              <option value="v9_1">Worksheet v9.1 — 35% / 27% / 18%</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="rng-bekatul">
              Rasio Dedak Custom: <strong>{Math.round(bekatulRatio * 100)}% Bekatul : {Math.round((1 - bekatulRatio) * 100)}% Sekam</strong>
            </label>
            <input
              id="rng-bekatul"
              type="range"
              min="0.5"
              max="1.0"
              step="0.02"
              value={bekatulRatio}
              onChange={(e) => setBekatulRatio(Number(e.target.value))}
            />
            {formulaData && (
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                Dedak Custom → CP {formulaData.dedak_custom.cp_pct.toFixed(2)}% · ME {Math.round(formulaData.dedak_custom.me_kcal)} · {formatRp(formulaData.dedak_custom.price_per_kg)}/kg
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Reverse Mixing Calculator + Hot-Water Wet Mixing SOP */}
      <div className="grid-asymmetric">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calculator size={18} color="#173b2d" /> Kalkulator Mixing Bahan (Hitung Balik)
              </h3>
              <p className="card-desc">
                Masukkan berat 1 bahan yang tersedia (mis. Jagung 40 kg) atau total target adukan (mis. 50 kg / 100 kg).
              </p>
            </div>
            <button className="btn btn-amber btn-sm" onClick={handleSendToProduction} disabled={!mixResult}>
              Catat ke Log Produksi <ArrowRight size={14} />
            </button>
          </div>

          <div className="form-grid" style={{ marginBottom: 14 }}>
            <div className="field">
              <label htmlFor="mix-variant">Varian Pakan</label>
              <select id="mix-variant" value={mixVariant} onChange={(e) => setMixVariant(e.target.value)}>
                <option value="Starter">Starter (F-101)</option>
                <option value="Grower">Grower (F-102) — Utama</option>
                <option value="Finisher">Finisher (F-103)</option>
                <option value="Lapangan">Lapangan (56/15/27)</option>
                <option value="Legacy v1">Legacy v1 (48/20/30)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="mix-mode">Mode Hitung</label>
              <select id="mix-mode" value={mixMode} onChange={(e) => setMixMode(e.target.value)}>
                <option value="ingredient">Berdasarkan 1 Bahan Acuan</option>
                <option value="total">Berdasarkan Total Berat Adukan (kg)</option>
              </select>
            </div>

            {mixMode === 'ingredient' && (
              <div className="field">
                <label htmlFor="mix-anchor">Bahan Acuan yang Diketahui</label>
                <select id="mix-anchor" value={anchorCode} onChange={(e) => setAnchorCode(e.target.value)}>
                  <option value="JAGUNG">Jagung Kuning</option>
                  <option value="DEDAK_CUSTOM">Dedak Custom (Bekatul+Sekam)</option>
                  <option value="TEPUNG_IKAN">Tepung Ikan Banyuwangi</option>
                </select>
              </div>
            )}

            <div className="field">
              <label htmlFor="mix-kg">{mixMode === 'ingredient' ? 'Berat Bahan Acuan (kg)' : 'Target Total Batch (kg)'}</label>
              <input
                id="mix-kg"
                type="number"
                min="1"
                step="0.5"
                value={anchorKg}
                onChange={(e) => setAnchorKg(e.target.value)}
              />
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 14, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={useHotWaterSop}
              onChange={(e) => setUseHotWaterSop(e.target.checked)}
            />
            <span>Gunakan dosis Lignobond <strong>0,20% (100 g / 50 kg)</strong> sesuai Panduan Pengadukan Basah Air Panas</span>
          </label>

          {mixResult && (
            <>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                <span className="badge badge-info mono">Total Batch: {mixResult.total_batch_kg} kg</span>
                <span className={`badge ${mixResult.fits_mixer ? 'badge-ok' : 'badge-danger'}`}>
                  Mixer AGR-MVT100: {mixResult.status_batch}
                </span>
                <span className="badge badge-neutral mono">
                  Estimasi Hasil: {mixResult.expected_output.sak_25kg} sak @25kg ({mixResult.expected_output.kg} kg)
                </span>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Bahan</th>
                      <th className="text-right">% Formula</th>
                      <th className="text-right">Takaran (kg)</th>
                      <th className="text-right">Sak @50kg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mixResult.items
                      .filter((i) => i.pct > 0)
                      .map((item) => (
                        <tr key={item.code}>
                          <td style={{ fontWeight: 600 }}>
                            {item.name}
                            {item.code === 'DEDAK_CUSTOM' && (
                              <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 400 }}>
                                ↳ Bekatul {mixResult.dedak_breakdown.bekatul_kg} kg + Sekam {mixResult.dedak_breakdown.sekam_kg} kg ({mixResult.dedak_breakdown.ratio_label})
                              </div>
                            )}
                          </td>
                          <td className="text-right mono">{item.pct.toFixed(2)}%</td>
                          <td className="text-right mono" style={{ fontWeight: 700 }}>
                            {item.kg < 1 ? `${item.kg.toFixed(2)} kg (${item.grams} g)` : `${item.kg.toFixed(2)} kg`}
                          </td>
                          <td className="text-right mono">{item.sak_50kg.toFixed(3)}</td>
                        </tr>
                      ))}
                    <tr style={{ background: 'var(--bg-surface-subtle)', fontWeight: 800 }}>
                      <td>TOTAL ADUKAN KERING</td>
                      <td className="text-right mono">100.00%</td>
                      <td className="text-right mono">{mixResult.total_batch_kg.toFixed(2)} kg</td>
                      <td className="text-right mono">{(mixResult.total_batch_kg / 50).toFixed(3)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Hot-Water Wet Mixing SOP Card */}
        <div className="card" style={{ background: '#fcfaf5' }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Flame size={18} color="#c67a19" /> Takaran Pengadukan Basah & Gelatinisasi
              </h3>
              <p className="card-desc">Otomatis menyesuaikan total batch ({mixResult?.total_batch_kg ?? 0} kg)</p>
            </div>
          </div>

          {mixResult && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div style={{ padding: 12, borderRadius: 10, background: '#fff', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>Air Panas Mendidih (15–18%)</div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: 'var(--brand-amber)', marginTop: 2 }}>
                    {mixResult.wet_mixing_sop.hot_water_liters_min} – {mixResult.wet_mixing_sop.hot_water_liters_max} L
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Suhu wajib 85°C – 95°C</div>
                </div>

                <div style={{ padding: 12, borderRadius: 10, background: '#fff', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>Lignobond Campur Kering</div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: 'var(--brand-forest)', marginTop: 2 }}>
                    {mixResult.wet_mixing_sop.lignobond_sop_grams} gram
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Aduk di mixer, jangan larutkan di air</div>
                </div>
              </div>

              <div style={{ padding: 13, borderRadius: 10, background: 'var(--status-ok-bg)', fontSize: 12.5, color: '#16362a', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div><strong>1. Mixer Kering:</strong> {mixResult.wet_mixing_sop.dry_mix_minutes}</div>
                <div><strong>2. Siram Air Panas:</strong> Bertahap sambil aduk cepat pakai sekop/cangkul</div>
                <div><strong>3. Seed Moisture Meter Adonan:</strong> Target <strong>26% – 30%</strong> (bukan 42%!)</div>
                <div><strong>4. Pemeraman (Conditioning):</strong> Tutup terpal rapat <strong>15 – 20 menit</strong></div>
                <div><strong>5. Jemur Green House:</strong> Hingga kadar air <strong>10% – 11%</strong> (batas jual ≤14%)</div>
              </div>

              <div style={{ padding: 12, borderRadius: 10, background: '#fff', border: '1px solid var(--border-subtle)', fontSize: 12.5 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Estimasi Gizi & Margin Varian {mixResult.variant}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))', gap: 8 }}>
                  <div><span style={{ color: 'var(--ink-muted)' }}>CP:</span> <strong className="mono">{mixResult.nutrition.cp_pct}%</strong></div>
                  <div><span style={{ color: 'var(--ink-muted)' }}>ME:</span> <strong className="mono">{mixResult.nutrition.me_kcal}</strong></div>
                  <div><span style={{ color: 'var(--ink-muted)' }}>Serat:</span> <strong className="mono">{mixResult.nutrition.cf_pct}%</strong></div>
                  <div><span style={{ color: 'var(--ink-muted)' }}>Lys SID:</span> <strong className="mono">{mixResult.nutrition.lys_sid_pct}%</strong></div>
                  <div><span style={{ color: 'var(--ink-muted)' }}>HPP:</span> <strong className="mono">{formatRp(mixResult.economics.hpp_bahan_kg)}</strong></div>
                  <div><span style={{ color: 'var(--ink-muted)' }}>GPM:</span> <strong className="mono" style={{ color: 'var(--status-ok)' }}>{mixResult.economics.gpm_pct}%</strong></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full Comparison Matrix across all 5 variants */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Matriks Komposisi, Nutrisi & HPP Semua Varian (Skenario {scenario})</h3>
            <p className="card-desc">Hasil perhitungan otomatis per kg dan kebutuhan per 1 ton (1.000 kg) pakan</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => loadFormulas()}>
            <RefreshCw size={14} /> Hitung Ulang
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Varian</th>
                <th className="text-right">Jagung</th>
                <th className="text-right">Dedak</th>
                <th className="text-right">T. Ikan</th>
                <th className="text-right">CP %</th>
                <th className="text-right">ME</th>
                <th className="text-right">Lys SID</th>
                <th className="text-right">CF %</th>
                <th className="text-right">HPP Bahan</th>
                <th className="text-right">HPP Efektif</th>
                <th className="text-right">Margin / kg</th>
                <th>Status Nutrisi</th>
              </tr>
            </thead>
            <tbody>
              {variantsList.map((v) => (
                <tr key={v.name}>
                  <td>
                    <strong>{v.name}</strong>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{v.code}</div>
                  </td>
                  <td className="text-right mono">{v.composition.JAGUNG.toFixed(2)}%</td>
                  <td className="text-right mono">{v.composition.DEDAK_CUSTOM.toFixed(2)}%</td>
                  <td className="text-right mono">{v.composition.TEPUNG_IKAN.toFixed(2)}%</td>
                  <td className="text-right mono">
                    <span style={{ color: v.checks.cp_ok ? 'var(--status-ok)' : 'var(--status-danger)', fontWeight: 700 }}>
                      {v.nutrition.cp_pct}%
                    </span>
                  </td>
                  <td className="text-right mono">{v.nutrition.me_kcal}</td>
                  <td className="text-right mono">
                    <span style={{ color: v.checks.lys_sid_ok ? 'var(--status-ok)' : 'var(--status-warn)', fontWeight: 700 }}>
                      {v.nutrition.lys_sid_pct}%
                    </span>
                  </td>
                  <td className="text-right mono">{v.nutrition.cf_pct}%</td>
                  <td className="text-right mono">{formatRp(v.economics.hpp_bahan_kg)}</td>
                  <td className="text-right mono">{formatRp(v.economics.hpp_efektif_kg)}</td>
                  <td className="text-right mono" style={{ fontWeight: 700, color: 'var(--status-ok)' }}>
                    {formatRp(v.economics.margin_kotor_kg)} ({v.economics.gpm_pct}%)
                  </td>
                  <td>
                    {v.nutrition_status === 'Lolos semua target' ? (
                      <span className="badge badge-ok"><CheckCircle2 size={12} /> Lolos</span>
                    ) : (
                      <span className="badge badge-warn"><AlertTriangle size={12} /> Cek Target</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Raw Material Nutrition & Price Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Master Data Bahan Baku (LITERASI v9.0 & Harga Nabire)</h3>
            <p className="card-desc">Perbarui harga bahan bila harga pemasok berubah — HPP & GPM semua varian otomatis terhitung ulang.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Bahan</th>
                <th className="text-right">CP %</th>
                <th className="text-right">ME (kkal)</th>
                <th className="text-right">CF %</th>
                <th className="text-right">Lys %</th>
                <th className="text-right">Harga (Rp/kg)</th>
                <th>Ubah Harga</th>
              </tr>
            </thead>
            <tbody>
              {(formulaData?.materials || []).map((m) => (
                <tr key={m.code}>
                  <td className="mono" style={{ fontWeight: 700 }}>{m.code}</td>
                  <td>
                    <strong>{m.name}</strong>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{m.notes}</div>
                  </td>
                  <td className="text-right mono">{m.cp_pct}</td>
                  <td className="text-right mono">{m.me_kcal}</td>
                  <td className="text-right mono">{m.cf_pct}</td>
                  <td className="text-right mono">{m.lys_pct}</td>
                  <td className="text-right mono" style={{ fontWeight: 700 }}>{formatRp(m.price_per_kg)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="number"
                        style={{ width: 92, padding: '5px 7px', border: '1px solid var(--border-strong)', borderRadius: 6, fontSize: 12 }}
                        placeholder={String(m.price_per_kg)}
                        value={editingPrice[m.code] ?? ''}
                        onChange={(e) => setEditingPrice({ ...editingPrice, [m.code]: e.target.value })}
                      />
                      <button className="btn btn-outline btn-sm" onClick={() => updateMaterialPrice(m.code)}>
                        Simpan
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
