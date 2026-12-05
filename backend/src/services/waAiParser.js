const zlib = require('node:zlib');
const { solveAllFormulas, evaluateProductionBatch, round } = require('./formulaEngine');
const { getConfigMap, getMaterialsMap, computeProductionStats } = require('./analyticsService');

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Pure-Node zero-dependency ZIP text extractor for WhatsApp export archives (.zip containing chat.txt / _chat.txt / *.md)
 */
function extractTextFromZipBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 30 || buf.readUInt32LE(0) !== 0x04034b50) {
    return null;
  }
  const files = [];
  let offset = 0;
  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const compression = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.subarray(offset + 30, offset + 30 + nameLen).toString('utf8');
    const dataStart = offset + 30 + nameLen + extraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) break;

    if (/\.(txt|md)$/i.test(name) && !name.startsWith('__MACOSX/')) {
      const rawData = buf.subarray(dataStart, dataEnd);
      try {
        const text =
          compression === 0
            ? rawData.toString('utf8')
            : compression === 8
            ? zlib.inflateRawSync(rawData).toString('utf8')
            : null;
        if (text) files.push({ name, text });
      } catch {
        // skip corrupted entry
      }
    }
    offset = dataEnd;
    // Skip optional data descriptor if present
    if (offset + 16 <= buf.length && buf.readUInt32LE(offset) === 0x08074b50) {
      offset += 16;
    }
  }
  if (!files.length) return null;
  // Prefer chat.txt / _chat.txt over .md
  files.sort((a, b) => (a.name.endsWith('.txt') ? -1 : 1) - (b.name.endsWith('.txt') ? -1 : 1));
  return files[0];
}

/**
 * Normalize WhatsApp date formats into YYYY-MM-DD:
 * - iOS/WA Web: 12/3/26 (MM/DD/YY) or 03/12/2026 (DD/MM/YYYY)
 * - Body explicit date: "Nabire 03-12-2026"
 */
function parseWaHeaderDate(datePart) {
  const s = String(datePart || '').trim();
  const m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  let y = Number(m[3]);
  if (y < 100) y += 2000;

  let month;
  let day;
  if (a > 12) {
    day = a;
    month = b;
  } else if (b > 12) {
    month = a;
    day = b;
  } else if (String(m[3]).length === 2) {
    // Standard iOS/US WhatsApp export uses M/D/YY (e.g., 11/29/26, 12/3/26, 12/5/26)
    month = a;
    day = b;
  } else {
    // Indonesian DD/MM/YYYY
    day = a;
    month = b;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseExplicitBodyDate(text) {
  const m = String(text || '').match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Parses raw WhatsApp export (.txt/.md) or freeform pasted WhatsApp message into structured message turns
 */
function parseWhatsAppMessages(rawText) {
  const lines = String(rawText || '').replace(/\u200e|\u200f|\ufeff/g, '').split(/\r?\n/);
  const messages = [];

  // Format 1: [12/3/26, 4:19:19 PM] Theo Timika: message
  const iosRegex = /^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*[APMapm]{2})?)\]\s+([^:]+?):\s*(.*)$/;
  // Format 2: 03/12/26 16.19 - Theo Timika: message
  const androidRegex = /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?:\s*[APMapm]{2})?)\s*[-–]\s*([^:]+?):\s*(.*)$/;
  // System / Call line: [12/3/26, 3:22:42 PM] - [Telepon]
  const sysRegex = /^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+[^\]]+\]\s*[-–]?\s*\[?(Telepon|Panggilan|Pesan|Missed)/i;

  let current = null;
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      if (current) current.text += '\n';
      continue;
    }
    if (/terenkripsi secara end-to-end|end-to-end encrypted/i.test(line)) continue;
    if (sysRegex.test(line)) {
      current = null;
      continue;
    }

    const mIos = line.match(iosRegex);
    const mAnd = !mIos ? line.match(androidRegex) : null;
    const match = mIos || mAnd;

    if (match) {
      if (current) {
        current.text = current.text.trim();
        messages.push(current);
      }
      const dateStr = parseWaHeaderDate(match[1]) || new Date().toISOString().slice(0, 10);
      current = {
        date: dateStr,
        time: match[2].trim(),
        sender: match[3].trim(),
        text: match[4].trim(),
      };
    } else if (current) {
      current.text += `\n${line}`;
    } else {
      // Plain pasted WhatsApp text without export timestamps
      const explicitDate = parseExplicitBodyDate(line) || new Date().toISOString().slice(0, 10);
      current = {
        date: explicitDate,
        time: '',
        sender: 'Tim Lapangan',
        text: line,
      };
    }
  }
  if (current) {
    current.text = current.text.trim();
    messages.push(current);
  }

  return messages.map((m) => {
    const explicitDate = parseExplicitBodyDate(m.text);
    const cleaned = m.text
      .replace(/<(pesan suara|gambar|video|stiker|dokumen|media|pesan album)[^>]*>/gi, '')
      .trim();
    return {
      ...m,
      date: explicitDate || m.date,
      cleaned,
    };
  });
}

function normalizeSenderToOperator(sender) {
  const low = String(sender || '').toLowerCase();
  if (low.includes('theo')) return 'Theo';
  if (low.includes('gabriel')) return 'Gabriel';
  if (low.includes('pit')) return 'Pit';
  if (low.includes('jerry')) return 'Jerry';
  if (low.includes('dion') || low === 'anda') return 'Dion';
  if (low.includes('jidon')) return 'Jidon';
  if (low.includes('shanti')) return 'Shanti';
  if (low.includes('eng')) return 'Pak Eng Go';
  return sender || 'Theo';
}

function parseIndonesianCurrency(text) {
  const s = String(text || '');
  const mJt = s.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/i);
  if (mJt) return Math.round(Number(mJt[1].replace(',', '.')) * 1000000);
  const mRb = s.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(?:rb|ribu|k)\b/i);
  if (mRb) return Math.round(Number(mRb[1].replace(',', '.')) * 1000);
  const mRp = s.match(/rp\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,})/i);
  if (mRp) return Number(mRp[1].replace(/[.,]/g, ''));
  return 0;
}

/**
 * Domain-specific NLP Heuristic AI tailored to MARTEN PT KPG (Papua/Indonesian colloquial WA messages)
 * Works 100% offline inside Docker without needing any external API key!
 */
function runDomainHeuristicParser(db, messages) {
  const config = getConfigMap(db);
  const materialsMap = getMaterialsMap(db);
  const prodStats = computeProductionStats(db);
  const formulaResult = solveAllFormulas(materialsMap, {
    ...config,
    actual_yield_ratio: prodStats.valid_yield_pct / 100,
  });
  const growerComp = formulaResult.variants.Grower.composition;

  const candidates = [];
  let ignoredCount = 0;

  // Track procurement threads across multiple turns (e.g. "benang jahit habis" -> "Sumber Jaya Teknik" -> "sdh beli benang jahit")
  const procurementByItem = new Map();

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const txt = msg.cleaned;
    if (!txt || txt.length < 4) {
      ignoredCount++;
      continue;
    }

    const low = txt.toLowerCase();
    const operator = normalizeSenderToOperator(msg.sender);
    let matchedAny = false;

    // 1. PRODUCTION REPORT DETECTION
    // Matches: "Produksi hari ini karung 25 ada 6 sak 15 kilo dan giling jagung dapat 7 karung ... Total Karung 25 ada 72 sak Karung 50 ada 51 sak"
    const isProduction =
      /(produksi\s*(hari\s*ini|pagi|siang|malam|pakan)?|cetak\s*pelet|hasil\s*produksi|batch\s*(grower|starter|finisher))/i.test(low) ||
      (/(karung\s*25|sak\s*25)/i.test(low) && /(giling|cetak|pelet|produksi|kilo|kg)/i.test(low));

    if (isProduction) {
      matchedAny = true;
      const variant = /starter/i.test(low) ? 'Starter' : /finisher/i.test(low) ? 'Finisher' : 'Grower';
      const session = /malam/i.test(low) ? 'Malam' : /siang|sore/i.test(low) ? 'Siang' : 'Pagi';

      // Extract today's output (prioritize text before "Total" so cumulative stock isn't confused with today's output!)
      const todaySection = txt.split(/\btotal\b/i)[0] || txt;
      const totalSection = txt.split(/\btotal\b/i)[1] || '';

      let sak25 = 0;
      let extraKg = 0;
      let sak50 = 0;

      // Pattern A: "karung 25 ada 6 sak 15 kilo" or "6 sak 25kg + 15 kg"
      const m25WithExtra = todaySection.match(/(?:karung|sak)\s*25(?:\s*kg)?\s*(?:ada|dapat|:|=)?\s*(\d+(?:[.,]\d+)?)\s*(?:sak|karung)(?:\s*(?:dan|\+|lebih)?\s*(\d+(?:[.,]\d+)?)\s*(?:kilo|kg))?/i);
      const mAlt25 = todaySection.match(/(\d+(?:[.,]\d+)?)\s*(?:sak|karung)\s*(?:@?\s*)?25\s*kg/i);
      if (m25WithExtra) {
        sak25 = Number(m25WithExtra[1].replace(',', '.'));
        extraKg = m25WithExtra[2] ? Number(m25WithExtra[2].replace(',', '.')) : 0;
      } else if (mAlt25) {
        sak25 = Number(mAlt25[1].replace(',', '.'));
      }

      const m50 = todaySection.match(/(?:karung|sak)\s*50(?:\s*kg)?\s*(?:ada|dapat|:|=)?\s*(\d+(?:[.,]\d+)?)\s*(?:sak|karung)/i)
        || todaySection.match(/(\d+(?:[.,]\d+)?)\s*(?:sak|karung)\s*(?:@?\s*)?50\s*kg/i);
      if (m50) {
        sak50 = Number(m50[1].replace(',', '.'));
      }

      const totalOutputKg = round(sak25 * 25 + extraKg + sak50 * 50, 1);
      const normalizedSak25 = round(sak25 + extraKg / 25, 2);

      // Extract corn grinding info & cumulative stock info for notes
      const mGiling = todaySection.match(/giling\s+jagung\s*(?:dapat|ada|:)?\s*(\d+(?:[.,]\d+)?)\s*(?:karung|sak|kg)/i);
      const mTot25 = totalSection.match(/(?:karung|sak)\s*25\s*(?:ada|:)?\s*(\d+)\s*(?:sak|karung)/i);
      const mTot50 = totalSection.match(/(?:karung|sak)\s*50\s*(?:ada|:)?\s*(\d+)\s*(?:sak|karung)/i);

      // Estimate raw material inputs proportionally from active formula so yield & inventory tracking stay coherent
      const variantComp = (formulaResult.variants[variant]?.composition) || growerComp;
      const estInputKg = totalOutputKg > 0 ? round(totalOutputKg / 0.985, 2) : 70.0;
      const jagungKg = round((estInputKg * (variantComp.JAGUNG || 56.69)) / 100, 2);
      const dedakKg = round((estInputKg * (variantComp.DEDAK_CUSTOM || 14.71)) / 100, 2);
      const ikanKg = round((estInputKg * (variantComp.TEPUNG_IKAN || 27.0)) / 100, 2);
      const min10Kg = round((estInputKg * (variantComp.MINERAL10 || 1.0)) / 100, 2);
      const pigmixKg = round((estInputKg * (variantComp.PIGMIX || 0.5)) / 100, 2);
      const lignoKg = round((estInputKg * (variantComp.LIGNOBOND || 0.1)) / 100, 2);

      // Check moisture if mentioned
      const mDry = txt.match(/kadar\s*air(?:\s*kering)?\s*(?::|=|adalah)?\s*(\d+(?:[.,]\d+)?)\s*%/i);
      const dryMoisture = mDry ? Number(mDry[1].replace(',', '.')) : 10.8;

      const extraNotes = [];
      if (mGiling) extraNotes.push(`Giling jagung: ${mGiling[1]} karung`);
      if (mTot25 || mTot50) {
        extraNotes.push(
          `Snapshot stok pakan jadi WA: 25kg=${mTot25 ? mTot25[1] : '-'} sak, 50kg=${mTot50 ? mTot50[1] : '-'} sak`
        );
      }

      candidates.push({
        id: `wa-prod-${i}`,
        target_table: 'production_logs',
        target_label: 'Log Produksi & QC',
        confidence: totalOutputKg > 0 ? 0.95 : 0.78,
        source_date: msg.date,
        source_sender: msg.sender,
        source_quote: txt.slice(0, 260),
        reasoning: `Terdeteksi laporan produksi harian (${sak25} sak 25kg${extraKg ? ` + ${extraKg} kg` : ''}${sak50 ? ` + ${sak50} sak 50kg` : ''} = ${totalOutputKg} kg). Takaran bahan baku diestimasi otomatis memakai formula aktif ${variant} (dapat disesuaikan sebelum disimpan).`,
        data: {
          prod_date: msg.date,
          session,
          variant,
          jagung_kg: jagungKg,
          dedak_kg: dedakKg,
          tepung_ikan_kg: ikanKg,
          mineral10_kg: min10Kg,
          pigmix_kg: pigmixKg,
          lignobond_kg: lignoKg,
          output_sak25: normalizedSak25,
          output_sak50: sak50,
          weighed_kg: totalOutputKg,
          moisture_dough_pct: 28.0,
          moisture_dry_pct: dryMoisture,
          operator_name: operator,
          notes: `Impor AI WA (${msg.sender}): ${extraNotes.join(' · ') || txt.slice(0, 140)}`,
        },
      });
    }

    // 2. PLN OUTAGE / ELECTRICAL DISRUPTION DETECTION
    const isPlnOutage =
      /(pln|listrik|lampu|mcb)/i.test(low) &&
      /(padam|mati|gangguan|perbaikan|trip|tidak ada aktivitas|tdk ada aktivitas|libur)/i.test(low);

    if (isPlnOutage) {
      matchedAny = true;
      // Extract time range if mentioned (e.g., "10.00 hingga 16.30")
      const mTimeRange = txt.match(/(\d{1,2})[:.](\d{2})\s*(?:wit)?\s*(?:hingga|sampai|s\/d|-|–)\s*(\d{1,2})[:.](\d{2})/i);
      let startTime = '08:00';
      let endTime = '16:00';
      let durationMin = 480;
      if (mTimeRange) {
        const sh = Number(mTimeRange[1]);
        const sm = Number(mTimeRange[2]);
        const eh = Number(mTimeRange[3]);
        const em = Number(mTimeRange[4]);
        startTime = `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`;
        endTime = `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
        durationMin = Math.max(15, (eh * 60 + em) - (sh * 60 + sm));
      } else if (!/(tidak ada aktivitas|seharian|full)/i.test(low)) {
        durationMin = 120;
        endTime = '10:00';
      }

      // Check follow-up location note in next 2-4 messages (e.g. "Tepat di depan jln keluar rumahnya pak marten")
      let locationDetail = '';
      for (let k = i + 1; k <= Math.min(messages.length - 1, i + 5); k++) {
        if (messages[k].date === msg.date && /(tiang|depan|rumah|marten|perbaiki|nyala)/i.test(messages[k].cleaned)) {
          locationDetail += (locationDetail ? ' · ' : '') + messages[k].cleaned;
        }
      }

      candidates.push({
        id: `wa-pln-${i}`,
        target_table: 'pln_outages',
        target_label: 'Log Padam & Gangguan PLN',
        confidence: 0.94,
        source_date: msg.date,
        source_sender: msg.sender,
        source_quote: txt.slice(0, 320),
        reasoning: `Terdeteksi laporan gangguan/pemadaman listrik PLN yang menghentikan aktivitas pabrik (${durationMin} menit).`,
        data: {
          outage_date: msg.date,
          start_time: startTime,
          end_time: endTime,
          duration_minutes: durationMin,
          affected_machines: 'Seluruh Line Pabrik (Tiang PLN Utama)',
          reported_by: operator,
          notes: `${txt.slice(0, 320)}${locationDetail ? ` | Info lanjutan: ${locationDetail.slice(0, 220)}` : ''}`,
        },
      });
    }

    // 3. PURCHASE REQUEST / CONSUMABLE SHORTAGE / PROCUREMENT DETECTION
    const isConsumableShortage =
      /(benang\s*jahit|karung\s*kosong|jarum\s*jahit|oli\s*gearbox|grease|v-?belt|lignobond|mineral|pigmix|solar|bensin)/i.test(low) &&
      /(habis|kurang|beli|pesan|butuh|kosong|tutup|trf|transfer)/i.test(low);

    if (isConsumableShortage) {
      matchedAny = true;
      const itemMatch = txt.match(/(benang\s*jahit|karung\s*kosong|jarum\s*jahit|oli\s*gearbox|grease|v-?belt|lignobond|mineral-?10|pigmix|solar|bensin)/i);
      const rawItem = itemMatch ? itemMatch[1] : 'Perlengkapan Pabrik';
      const itemKey = rawItem.toLowerCase().replace(/\s+/g, '_');
      const prettyItem = rawItem
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');

      // Scan next 3 messages for store/supplier name (e.g., "Di toko Sumber Jaya Teknik atau Jaya Teknik di Oyehe")
      let detectedSupplier = '';
      for (let k = Math.max(0, i - 1); k <= Math.min(messages.length - 1, i + 4); k++) {
        const supM = messages[k].cleaned.match(/(?:di\s+)?toko\s+([A-Za-z0-9\s/]+?(?:oyehe|nabire|teknik|77))/i);
        if (supM) {
          detectedSupplier = supM[1].trim();
          break;
        }
      }

      const alreadyBought = /(sdh|sudah|telah)\s+beli/i.test(low);
      const costRp = parseIndonesianCurrency(txt);

      if (procurementByItem.has(itemKey)) {
        const existing = procurementByItem.get(itemKey);
        if (alreadyBought) {
          existing.data.status = 'Dibeli (Menunggu Reimburse/Transfer)';
          const updateSnippet = `Update ${msg.date} (${operator}): ${txt}`;
          if (!existing.data.notes.includes(updateSnippet)) {
            existing.data.notes += ` | ${updateSnippet}`;
          }
          existing.confidence = 0.96;
          existing.reasoning = `Digabungkan lintas percakapan: dilaporkan habis (${existing.source_date}) lalu sudah dibeli oleh ${operator} pada ${msg.date}.`;
        }
        if (detectedSupplier && !existing.data.supplier) {
          existing.data.supplier = detectedSupplier;
        }
        if (costRp > 0) existing.data.estimated_cost = costRp;
      } else {
        const cand = {
          id: `wa-pr-${i}`,
          target_table: 'purchase_requests',
          target_label: 'Purchase Request (FORM_PR)',
          confidence: alreadyBought ? 0.92 : 0.88,
          source_date: msg.date,
          source_sender: msg.sender,
          source_quote: txt.slice(0, 220),
          reasoning: alreadyBought
            ? `Terdeteksi pembelian perlengkapan lapangan (${prettyItem}) oleh ${operator} untuk dicatat di FORM_PR / reimburse.`
            : `Terdeteksi laporan kehabisan stok perlengkapan (${prettyItem}) yang memerlukan pengadaan.`,
          data: {
            req_date: msg.date,
            item_name: prettyItem === 'Benang Jahit' ? 'Benang Jahit Karung Pakan' : prettyItem,
            category: /(lignobond|mineral|pigmix)/i.test(itemKey) ? 'Bahan Baku' : 'Perlengkapan & Operasional',
            quantity: 1,
            unit: /benang/i.test(itemKey) ? 'roll/paket' : 'unit',
            estimated_cost: costRp || 150000,
            supplier: detectedSupplier || 'Toko Lokal Nabire / Oyehe',
            requested_by: operator,
            status: alreadyBought ? 'Dibeli (Menunggu Reimburse/Transfer)' : 'Diajukan',
            notes: `Dari WA (${msg.date}, ${msg.sender}): ${txt.slice(0, 180)}`,
          },
        };
        procurementByItem.set(itemKey, cand);
        candidates.push(cand);
      }
    }

    // 4. RAW MATERIAL STOCK RECEIPT DETECTION
    const isStockReceipt =
      /(terima|masuk|datang|tiba|bongkar)\s+(jagung|bekatul|dedak|tepung\s*ikan|ikan|mineral|pigmix|lignobond)/i.test(low) ||
      /(jagung|bekatul|dedak|tepung\s*ikan|lignobond)\s+(masuk|datang|tiba)\s+\d+/i.test(low);

    if (isStockReceipt) {
      matchedAny = true;
      const matCode = /jagung/i.test(low)
        ? 'JAGUNG'
        : /bekatul|dedak/i.test(low)
        ? 'BEKATUL'
        : /ikan/i.test(low)
        ? 'TEPUNG_IKAN'
        : /mineral/i.test(low)
        ? 'MINERAL10'
        : /pigmix/i.test(low)
        ? 'PIGMIX'
        : 'LIGNOBOND';
      const mKg = txt.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)/i);
      const mTon = txt.match(/(\d+(?:[.,]\d+)?)\s*ton/i);
      const mSak = txt.match(/(\d+(?:[.,]\d+)?)\s*(?:sak|karung)/i);
      const weightKg = mTon
        ? Number(mTon[1].replace(',', '.')) * 1000
        : mKg
        ? Number(mKg[1].replace(',', '.'))
        : mSak
        ? Number(mSak[1].replace(',', '.')) * 50
        : 500;

      candidates.push({
        id: `wa-rcv-${i}`,
        target_table: 'stock_receipts',
        target_label: 'Penerimaan Bahan Baku (Stok Masuk)',
        confidence: 0.9,
        source_date: msg.date,
        source_sender: msg.sender,
        source_quote: txt.slice(0, 220),
        reasoning: `Terdeteksi penerimaan bahan baku ${matCode} sejumlah ${weightKg} kg.`,
        data: {
          receipt_date: msg.date,
          material_code: matCode,
          weight_kg: weightKg,
          supplier: 'Pemasok Lokal Nabire',
          created_by: operator,
          notes: `Impor AI WA (${msg.sender}): ${txt.slice(0, 160)}`,
        },
      });
    }

    // 5. SALES / CASH LEDGER DETECTION
    const isSale =
      (/(order|pesan\s*pakan|beli\s*pakan|ambil\s*pakan|terjual|lunas|bayar\s*pakan|sampel\s*pakan)/i.test(low) &&
        /(\d+\s*(?:sak|karung)|rp|rb|ribu|jt|25\s*kg|50\s*kg)/i.test(low)) ||
      /(isi\s*bensin|ganti\s*ban|ongkir)/i.test(low);

    if (isSale && !isProduction) {
      matchedAny = true;
      const isExpense = /(isi\s*bensin|ganti\s*ban|ongkir|bbm)/i.test(low);
      const isSample = /sampel|sample|marketing/i.test(low);
      const mSak25 = txt.match(/(\d+(?:[.,]\d+)?)\s*(?:sak|karung)(?:\s*25\s*kg)?/i);
      const sak25 = isExpense ? 0 : mSak25 ? Number(mSak25[1].replace(',', '.')) : 1;
      const amt = parseIndonesianCurrency(txt) || (isExpense ? 60000 : isSample ? 0 : sak25 * 270000);

      candidates.push({
        id: `wa-sale-${i}`,
        target_table: 'sales_transactions',
        target_label: 'Buku Kas & Penjualan',
        confidence: 0.87,
        source_date: msg.date,
        source_sender: msg.sender,
        source_quote: txt.slice(0, 220),
        reasoning: isExpense
          ? `Terdeteksi pengeluaran operasional/ongkir sebesar Rp ${amt.toLocaleString('id-ID')}.`
          : `Terdeteksi transaksi penjualan/sampel pakan (${sak25} sak 25kg).`,
        data: {
          tx_date: msg.date,
          customer_name: isExpense ? txt.slice(0, 42) : `Pelanggan WA (${msg.sender})`,
          tx_type: isExpense ? 'Operasional' : isSample ? 'Marketing' : 'Order',
          variant: /starter/i.test(low) ? 'Starter' : /finisher/i.test(low) ? 'Finisher' : 'Grower',
          sak_25kg: sak25,
          sak_50kg: 0,
          total_amount: amt,
          pic_name: operator,
          notes: `Impor AI WA: ${txt.slice(0, 160)}`,
        },
      });
    }

    // 6. MACHINE ISSUE / K3 SAFETY INCIDENT DETECTION
    const isMachineOrK3 =
      /(mesin|roller|pelet|mixer|hammer|konveyor|katrol)/i.test(low) &&
      /(rusak|panas|macet|mengeras|bermasalah|patah|celaka|terjepit|konslet|k3)/i.test(low);

    if (isMachineOrK3) {
      matchedAny = true;
      const isK3 = /(celaka|terjepit|konslet|k3|bahaya|luka)/i.test(low);
      candidates.push({
        id: `wa-k3-${i}`,
        target_table: isK3 ? 'safety_incidents' : 'machine_maintenance',
        target_label: isK3 ? 'Laporan Insiden K3' : 'Perawatan Mesin (PM)',
        confidence: 0.88,
        source_date: msg.date,
        source_sender: msg.sender,
        source_quote: txt.slice(0, 220),
        reasoning: isK3
          ? 'Terdeteksi indikasi insiden keselamatan kerja (K3) di lapangan.'
          : 'Terdeteksi laporan gangguan/kerusakan teknis mesin produksi untuk dijadwalkan perawatan (PM).',
        data: isK3
          ? {
              incident_date: msg.date,
              severity: 'Tinggi',
              area: 'Area Produksi',
              machine_code: /180|4\s*roller/i.test(low) ? 'LET180B' : 'LET160B-1',
              description: txt.slice(0, 240),
              action_taken: 'Pemeriksaan teknis & pengamanan area segera.',
              reported_by: operator,
            }
          : {
              machine_code: /180|4\s*roller/i.test(low) ? 'LET180B' : /mixer/i.test(low) ? 'AGR-MVT100' : /hammer/i.test(low) ? 'HAMMER-01' : 'LET160B-1',
              machine_name: /180|4\s*roller/i.test(low) ? 'Mesin Pelet 4 Roller AGR-LET180B' : 'Mesin Produksi MARTEN',
              task_name: `Tindak lanjut gangguan WA (${msg.date}): ${txt.slice(0, 90)}`,
              interval_hours: 40,
              priority: 'Tinggi',
              performed_by: operator,
              notes: txt.slice(0, 240),
            },
      });
    }

    // 7. FIELD LOGISTICS / COORDINATION TASK (4W1H)
    // E.g. "2 kali ke bandra dan 2 kali ke kantor PLN" or "Kopi dan pakan sdh bawa kembali ke rumah dari bandara?"
    const isFieldTask =
      /(bandra|bandara|kantor\s*pln|kunjungan|koordinasi|antar\s*pakan|kopi\s*dan\s*pakan)/i.test(low) &&
      !isSale;

    if (isFieldTask && !candidates.some((c) => c.target_table === 'tasks_4w1h' && c.source_date === msg.date)) {
      matchedAny = true;
      candidates.push({
        id: `wa-task-${i}`,
        target_table: 'tasks_4w1h',
        target_label: 'Log Tugas & Koordinasi 4W1H',
        confidence: 0.85,
        source_date: msg.date,
        source_sender: msg.sender,
        source_quote: txt.slice(0, 240),
        reasoning: 'Terdeteksi aktivitas koordinasi lapangan (kantor PLN / logistik bandara & pakan) yang relevan dicatat pada papan 4W1H.',
        data: {
          phase: /pln/i.test(low) ? 'C. Listrik & PLN' : 'D. Penjualan & Keuangan',
          what_task: /bandra|bandara/i.test(low)
            ? `Koordinasi lapangan PLN & logistik pakan/kopi ke Bandara Nabire (${msg.date})`
            : `Koordinasi lapangan (${msg.date}): ${txt.slice(0, 90)}`,
          who_pj: 'Theo',
          who_executor: operator,
          when_start: msg.date,
          when_end: msg.date,
          where_loc: /bandra|bandara/i.test(low) ? 'Kantor PLN & Bandara Nabire' : 'Pabrik Wonorejo / Nabire',
          why_reason: 'Tindak lanjut gangguan listrik pabrik & kelancaran logistik pengiriman KPG.',
          how_method: txt.slice(0, 220),
          evidence: `Laporan WA ${msg.sender} (${msg.date})`,
          status: /sudah|sdh|berhasil|datang/i.test(low) ? 'Proses' : 'Belum',
        },
      });
    }

    if (!matchedAny) {
      ignoredCount++;
    }
  }

  return {
    engine: 'marten_domain_nlp',
    summary:
      candidates.length > 0
        ? `AI berhasil menerjemahkan ${candidates.length} data operasional dari ${messages.length} pesan WhatsApp (${ignoredCount} pesan obrolan non-operasional disaring otomatis).`
        : `Tidak ditemukan data operasional pabrik yang jelas pada ${messages.length} pesan tersebut. Coba tempelkan pesan laporan produksi, stok, penjualan, pengadaan, atau gangguan PLN.`,
    messages_total: messages.length,
    messages_relevant: messages.length - ignoredCount,
    messages_ignored: ignoredCount,
    candidates,
  };
}

/**
 * Optional LLM-Enhanced WhatsApp Extraction (Gemini / OpenAI) if API Key is provided
 * Automatically falls back to runDomainHeuristicParser if no key or network error!
 */
async function parseWhatsAppWithAi(db, rawText, { apiKey = '', provider = 'gemini' } = {}) {
  const messages = parseWhatsAppMessages(rawText);
  const cfg = getConfigMap(db);
  const resolvedKey = (apiKey || cfg.ai_api_key || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '').trim();
  const resolvedProvider = (provider || cfg.ai_provider || (process.env.GEMINI_API_KEY ? 'gemini' : 'openai')).toLowerCase();

  if (!resolvedKey) {
    return runDomainHeuristicParser(db, messages);
  }

  const systemPrompt = `Anda adalah asisten AI sistem ERP Pabrik Pakan MARTEN PT Kampung Papua Global (KPG) di Wonorejo, Nabire, Papua Tengah.
Terjemahkan percakapan WhatsApp berbahasa Indonesia/Papua berikut menjadi JSON terstruktur untuk modul ePabrik.
HANYA ekstrak kejadian operasional nyata (abaikan basa-basi, pesan suara kosong, motor/laundry, transit pribadi).
Modul target yang sah (target_table):
1. "production_logs": { prod_date (YYYY-MM-DD), session ("Pagi"|"Siang"|"Malam"), variant ("Starter"|"Grower"|"Finisher"), output_sak25 (number), output_sak50 (number), weighed_kg (number), jagung_kg, dedak_kg, tepung_ikan_kg, mineral10_kg, pigmix_kg, lignobond_kg, moisture_dry_pct, operator_name, notes }
2. "pln_outages": { outage_date, start_time, end_time, duration_minutes, affected_machines, reported_by, notes }
3. "purchase_requests": { req_date, item_name, category, quantity, unit, estimated_cost, supplier, requested_by, status, notes }
4. "stock_receipts": { receipt_date, material_code ("JAGUNG"|"BEKATUL"|"TEPUNG_IKAN"|"MINERAL10"|"PIGMIX"|"LIGNOBOND"), weight_kg, supplier, created_by, notes }
5. "sales_transactions": { tx_date, customer_name, tx_type ("Order"|"Marketing"|"Ongkir"|"Operasional"), variant, sak_25kg, sak_50kg, total_amount, pic_name, notes }
6. "machine_maintenance": { machine_code, machine_name, task_name, interval_hours, priority, performed_by, notes }
7. "safety_incidents": { incident_date, severity, area, machine_code, description, action_taken, reported_by }
8. "tasks_4w1h": { phase, what_task, who_pj, who_executor, when_start, when_end, where_loc, why_reason, how_method, evidence, status ("Belum"|"Proses"|"Selesai") }

Balas HANYA JSON valid berbentuk:
{"summary":"...","candidates":[{"id":"ai-1","target_table":"...","target_label":"...","confidence":0.95,"source_date":"YYYY-MM-DD","source_sender":"...","source_quote":"...","reasoning":"...","data":{...}}]}`;

  try {
    let rawJsonText = '';
    if (resolvedProvider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(resolvedKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n--- PESAN WHATSAPP ---\n${rawText.slice(0, 14000)}` }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = await res.json();
      rawJsonText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolvedKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: rawText.slice(0, 14000) },
          ],
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const json = await res.json();
      rawJsonText = json.choices?.[0]?.message?.content || '';
    }

    const parsed = JSON.parse(rawJsonText);
    if (Array.isArray(parsed.candidates) && parsed.candidates.length > 0) {
      return {
        engine: resolvedProvider === 'gemini' ? 'gemini_ai' : 'openai_ai',
        summary: parsed.summary || `LLM AI (${resolvedProvider}) mengekstrak ${parsed.candidates.length} data operasional.`,
        messages_total: messages.length,
        messages_relevant: parsed.candidates.length,
        messages_ignored: Math.max(0, messages.length - parsed.candidates.length),
        candidates: parsed.candidates,
      };
    }
  } catch {
    // Graceful fallback to offline domain NLP parser
  }

  return runDomainHeuristicParser(db, messages);
}

/**
 * Commits approved candidates from AI WhatsApp review into real SQLite tables
 */
function commitParsedCandidates(db, candidates, currentUser) {
  const config = getConfigMap(db);
  const materialsMap = getMaterialsMap(db);
  const prodStats = computeProductionStats(db);
  const formulaResult = solveAllFormulas(materialsMap, {
    ...config,
    actual_yield_ratio: prodStats.valid_yield_pct / 100,
  });
  const limit = Number(config.theo_budget_limit_rp || 2500000);
  const actorName = currentUser?.full_name || 'Theo';
  const results = [];

  for (const cand of candidates || []) {
    const table = cand.target_table;
    const d = cand.data || {};
    try {
      if (table === 'production_logs') {
        if (config.emergency_stop === '1') {
          results.push({ id: cand.id, target_table: table, ok: false, error: 'STOP PRODUKSI K3 sedang aktif (HTTP 423).' });
          continue;
        }
        const prodDate = d.prod_date || new Date().toISOString().slice(0, 10);
        const expiryDate = addDays(prodDate, 90);
        const evalRes = evaluateProductionBatch(d, formulaResult, config);
        const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM production_logs WHERE prod_date = ?').get(prodDate).cnt;
        const batchCode = `MRT-${prodDate.replace(/-/g, '')}-WA${String(cnt + 1).padStart(2, '0')}`;
        const info = db
          .prepare(`
            INSERT INTO production_logs (
              batch_code, prod_date, expiry_date, session, variant,
              jagung_kg, dedak_kg, tepung_ikan_kg, mineral10_kg, pigmix_kg, lignobond_kg,
              total_input_kg, output_sak25, output_sak50, weighed_kg, effective_kg, yield_pct,
              inhouse_sak25, sold_sak25, sample_sak25,
              moisture_dough_pct, moisture_dry_pct, qc_status, water_temp_c, water_liters, conditioning_min,
              formula_max_diff, formula_compliant, flag, valid_batch, operator_name, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            batchCode,
            prodDate,
            expiryDate,
            d.session || 'Pagi',
            d.variant || 'Grower',
            Number(d.jagung_kg || 0),
            Number(d.dedak_kg || 0),
            Number(d.tepung_ikan_kg || 0),
            Number(d.mineral10_kg || 0),
            Number(d.pigmix_kg || 0),
            Number(d.lignobond_kg || 0),
            evalRes.total_input_kg,
            Number(d.output_sak25 || 0),
            Number(d.output_sak50 || 0),
            d.weighed_kg !== undefined && d.weighed_kg !== '' ? Number(d.weighed_kg) : null,
            evalRes.effective_kg,
            evalRes.yield_pct,
            0, 0, 0,
            Number(d.moisture_dough_pct || 28.0),
            Number(d.moisture_dry_pct || 10.8),
            evalRes.qc_status,
            90,
            round(evalRes.total_input_kg * 0.16, 1),
            18,
            evalRes.formula_max_diff,
            evalRes.formula_compliant,
            evalRes.flag,
            evalRes.valid_batch,
            d.operator_name || actorName,
            d.notes || ''
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `Batch ${batchCode} (${evalRes.effective_kg} kg)` });
      } else if (table === 'pln_outages') {
        const info = db
          .prepare(`
            INSERT INTO pln_outages (outage_date, start_time, end_time, duration_minutes, affected_machines, notes, reported_by)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            d.outage_date || new Date().toISOString().slice(0, 10),
            d.start_time || '08:00',
            d.end_time || '16:00',
            Math.max(1, Number(d.duration_minutes || 60)),
            d.affected_machines || 'PLN Pabrik',
            d.notes || '',
            d.reported_by || actorName
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `Log PLN Padam (${d.duration_minutes} menit)` });
      } else if (table === 'purchase_requests') {
        const estCost = Number(d.estimated_cost || 0);
        const approvalTier = estCost > limit ? 'Pak Eng Go' : 'Theo';
        const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM purchase_requests').get().cnt;
        const prNumber = `PR-KPG-2026-${String(cnt + 1).padStart(3, '0')}`;
        const info = db
          .prepare(`
            INSERT INTO purchase_requests (
              pr_number, req_date, item_name, category, quantity, unit,
              estimated_cost, supplier, approval_tier, status, requested_by, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            prNumber,
            d.req_date || new Date().toISOString().slice(0, 10),
            String(d.item_name || 'Kebutuhan Lapangan').trim(),
            d.category || 'Perlengkapan',
            Number(d.quantity || 1),
            d.unit || 'unit',
            estCost,
            d.supplier || '',
            approvalTier,
            d.status || (estCost > limit ? 'Menunggu Eskalasi' : 'Diajukan'),
            d.requested_by || actorName,
            d.notes || ''
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `${prNumber} (${d.item_name})` });
      } else if (table === 'stock_receipts') {
        const code = String(d.material_code || 'JAGUNG').toUpperCase();
        const weightKg = Math.max(1, Number(d.weight_kg || 50));
        const rDate = d.receipt_date || new Date().toISOString().slice(0, 10);
        const mat = db.prepare('SELECT price_per_kg FROM raw_materials WHERE code = ?').get(code);
        const info = db
          .prepare(`
            INSERT INTO stock_receipts (receipt_date, material_code, sacks_50kg, weight_kg, price_per_kg, supplier, doc_number, notes, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            rDate,
            code,
            round(weightKg / 50, 2),
            weightKg,
            mat?.price_per_kg || 0,
            d.supplier || 'Pemasok Nabire',
            `WA-${rDate.replace(/-/g, '')}-${code}`,
            d.notes || '',
            d.created_by || actorName
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `Stok Masuk ${code} +${weightKg} kg` });
      } else if (table === 'sales_transactions') {
        const txType = d.tx_type || 'Order';
        const amt = Number(d.total_amount || 0);
        const isExpense = txType === 'Ongkir' || txType === 'Operasional';
        const isSample = txType === 'Marketing';
        const info = db
          .prepare(`
            INSERT INTO sales_transactions (
              tx_date, customer_name, tx_type, variant, sak_25kg, sak_50kg,
              price_25kg, price_50kg, total_amount, debit, credit, payment_status, pic_name, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            d.tx_date || new Date().toISOString().slice(0, 10),
            d.customer_name || 'Pelanggan WA',
            txType,
            d.variant || 'Grower',
            Number(d.sak_25kg || 0),
            Number(d.sak_50kg || 0),
            270000,
            530000,
            amt,
            isExpense || isSample ? 0 : amt,
            isExpense ? amt : 0,
            isSample ? 'Sampel' : 'Lunas',
            d.pic_name || actorName,
            d.notes || ''
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `${txType}: ${d.customer_name}` });
      } else if (table === 'machine_maintenance') {
        const today = new Date().toISOString().slice(0, 10);
        const info = db
          .prepare(`
            INSERT INTO machine_maintenance (
              machine_code, machine_name, task_name, interval_hours, last_service_hours,
              current_hours, last_service_date, next_due_date, priority, status, performed_by, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            d.machine_code || 'LET180B',
            d.machine_name || 'Mesin Produksi MARTEN',
            d.task_name || 'Pengecekan teknis dari laporan WA',
            Number(d.interval_hours || 40),
            0,
            Number(d.interval_hours || 40),
            today,
            today,
            d.priority || 'Tinggi',
            'Lewat Jadwal',
            d.performed_by || actorName,
            d.notes || ''
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `PM Mesin ${d.machine_code}` });
      } else if (table === 'safety_incidents') {
        const info = db
          .prepare(`
            INSERT INTO safety_incidents (incident_date, severity, area, machine_code, description, action_taken, escalated_to, status, reported_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            d.incident_date || new Date().toISOString().slice(0, 10),
            d.severity || 'Sedang',
            d.area || 'Area Produksi',
            d.machine_code || '',
            d.description || 'Insiden K3 dari laporan WA',
            d.action_taken || 'Tindak lanjut K3 segera.',
            'Theo, Dion, Pak Eng Go',
            'Terbuka',
            d.reported_by || actorName
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `Insiden K3 (${d.severity})` });
      } else if (table === 'tasks_4w1h') {
        const maxNo = db.prepare('SELECT COALESCE(MAX(task_no), 0) AS m FROM tasks_4w1h').get().m;
        const info = db
          .prepare(`
            INSERT INTO tasks_4w1h (task_no, phase, what_task, who_pj, who_executor, when_start, when_end, where_loc, why_reason, how_method, evidence, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            maxNo + 1,
            d.phase || 'C. Listrik & PLN',
            d.what_task || 'Aktivitas lapangan WA',
            d.who_pj || 'Theo',
            d.who_executor || actorName,
            d.when_start || new Date().toISOString().slice(0, 10),
            d.when_end || new Date().toISOString().slice(0, 10),
            d.where_loc || 'Nabire',
            d.why_reason || '',
            d.how_method || '',
            d.evidence || 'Dari WhatsApp',
            d.status || 'Proses'
          );
        results.push({ id: cand.id, target_table: table, ok: true, record_id: info.lastInsertRowid, label: `Tugas 4W1H #${maxNo + 1}` });
      } else {
        results.push({ id: cand.id, target_table: table, ok: false, error: `Modul target tidak dikenal: ${table}` });
      }
    } catch (err) {
      results.push({ id: cand.id, target_table: table, ok: false, error: err.message });
    }
  }

  return {
    committed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
}

const SAMPLE_THEO_WA_CHAT = `[12/3/26, 4:11:01 PM] Theo Timika: Kk benang jahit kita habis
[12/3/26, 4:19:19 PM] Theo Timika: Nabire 03-12-2026

Produksi hari ini
karung 25 ada 6 sak 15 kilo dan giling jagung dapat 7 karung

Total
Karung 25 ada 72 sak
Karung 50 ada 51 sak

Untuk tambahan benang jahit kita sdh habis kk
[12/3/26, 4:25:23 PM] Anda: Bisa bantu beli kah. Di toko Sumber Jaya Teknik atau Jaya Teknik di Oyehe.
Pas kerusuhan kemarin mereka masih tutup
[12/4/26, 12:51:03 PM] Theo Timika: <gambar tidak disertakan> Kk dion sya sdh beli benang jahit kk
[12/4/26, 12:59:04 PM] Anda: Ok nanti sy trf ya
[12/5/26, 4:50:37 PM] Theo Timika: Selamat sore kk, untuk abdet kegiatan hari ini sya sdh 3 kali ke kantor PLN bru berhasil PLN sdh datang untuk perbaikan listrik yg lagi gangguan di tiang listrik depan, sehingga hari ini kami tidak ada aktivitas di pabrik dan sya 2 kali ke bandra dan 2 kali ke kantor PLN lasung sore kk
[12/5/26, 4:58:49 PM] Theo Timika: Tepat di depan jln keluar rumahnya pak marten`;

module.exports = {
  extractTextFromZipBuffer,
  parseWhatsAppMessages,
  parseWhatsAppWithAi,
  commitParsedCandidates,
  SAMPLE_THEO_WA_CHAT,
};
