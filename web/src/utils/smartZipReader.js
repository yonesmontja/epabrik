/**
 * Smart Zero-Memory-Spike ZIP Reader for Browser (supports 468 MB – 4 GB+ WhatsApp export .zip files)
 * Uses Blob.slice() to read ONLY the Central Directory and requested entries,
 * plus native DecompressionStream('deflate-raw') so the browser never loads the whole ZIP into RAM
 * and never hits Express (25 MB) or Cloudflare Tunnel (100 MB) single-request limits.
 */

const SIG_EOCD = 0x06054b50;
const SIG_ZIP64_LOC = 0x07064b50;
const SIG_ZIP64_EOCD = 0x06064b50;
const SIG_CD_HEADER = 0x02014b50;
const SIG_LOCAL_HEADER = 0x04034b50;

const PHOTO_EXT_RE = /\.(jpe?g|png|webp|gif|bmp)$/i;
const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|3gp|avi)$/i;
const DOC_EXT_RE = /\.(pdf)$/i;
const CHAT_EXT_RE = /\.(txt|md)$/i;

function readUint64LE(view, offset) {
  const lo = view.getUint32(offset, true);
  const hi = view.getUint32(offset + 4, true);
  return hi * 4294967296 + lo;
}

function decodeUtf8(bytes) {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

async function inflateRaw(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(
      'Browser Anda tidak mendukung dekompresi ZIP otomatis (DecompressionStream). Perbarui Chrome/Safari/Edge atau ekstrak file .txt dari ZIP lalu unggah file .txt-nya.'
    );
  }
  const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Reads ONLY the Central Directory of a File/Blob (works instantly even for 500 MB – 2 GB ZIP files).
 */
export async function listZipEntries(file) {
  const fileSize = file.size;
  if (fileSize < 22) {
    throw new Error('File ZIP terlalu kecil atau rusak.');
  }

  const tailSize = Math.min(fileSize, 65557);
  const tailStart = fileSize - tailSize;
  const tailBuf = await file.slice(tailStart, fileSize).arrayBuffer();
  const tailView = new DataView(tailBuf);

  // Locate EOCD signature scanning backwards
  let eocdPos = -1;
  for (let i = tailSize - 22; i >= 0; i--) {
    if (tailView.getUint32(i, true) === SIG_EOCD) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) {
    throw new Error('Struktur ZIP tidak valid (End of Central Directory tidak ditemukan). Pastikan file .zip tidak terpotong.');
  }

  let cdSize = tailView.getUint32(eocdPos + 12, true);
  let cdOffset = tailView.getUint32(eocdPos + 16, true);

  // Support ZIP64 if standard 32-bit fields are saturated (0xFFFFFFFF)
  if (cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    const locPos = eocdPos - 20;
    if (locPos >= 0 && tailView.getUint32(locPos, true) === SIG_ZIP64_LOC) {
      const zip64EocdOffset = readUint64LE(tailView, locPos + 8);
      const z64Buf = await file.slice(zip64EocdOffset, zip64EocdOffset + 56).arrayBuffer();
      const z64View = new DataView(z64Buf);
      if (z64View.getUint32(0, true) === SIG_ZIP64_EOCD) {
        cdSize = readUint64LE(z64View, 40);
        cdOffset = readUint64LE(z64View, 48);
      }
    }
  }

  if (cdOffset + cdSize > fileSize || cdSize <= 0) {
    throw new Error('Direktori file di dalam ZIP rusak atau tidak lengkap.');
  }

  const cdBuf = await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer();
  const cdBytes = new Uint8Array(cdBuf);
  const cdView = new DataView(cdBuf);

  const entries = [];
  let ptr = 0;
  while (ptr + 46 <= cdBytes.length) {
    if (cdView.getUint32(ptr, true) !== SIG_CD_HEADER) break;
    const method = cdView.getUint16(ptr + 10, true);
    let compSize = cdView.getUint32(ptr + 20, true);
    let uncompSize = cdView.getUint32(ptr + 24, true);
    const nameLen = cdView.getUint16(ptr + 28, true);
    const extraLen = cdView.getUint16(ptr + 30, true);
    const commentLen = cdView.getUint16(ptr + 32, true);
    let localOffset = cdView.getUint32(ptr + 42, true);

    const rawName = cdBytes.subarray(ptr + 46, ptr + 46 + nameLen);
    const filename = decodeUtf8(rawName);

    // Parse ZIP64 Extra Field (0x0001) if needed
    if (compSize === 0xffffffff || uncompSize === 0xffffffff || localOffset === 0xffffffff) {
      let ePtr = ptr + 46 + nameLen;
      const eEnd = ePtr + extraLen;
      while (ePtr + 4 <= eEnd) {
        const hdrId = cdView.getUint16(ePtr, true);
        const dataLen = cdView.getUint16(ePtr + 2, true);
        ePtr += 4;
        if (hdrId === 0x0001) {
          let cursor = ePtr;
          if (uncompSize === 0xffffffff && cursor + 8 <= ePtr + dataLen) {
            uncompSize = readUint64LE(cdView, cursor);
            cursor += 8;
          }
          if (compSize === 0xffffffff && cursor + 8 <= ePtr + dataLen) {
            compSize = readUint64LE(cdView, cursor);
            cursor += 8;
          }
          if (localOffset === 0xffffffff && cursor + 8 <= ePtr + dataLen) {
            localOffset = readUint64LE(cdView, cursor);
          }
          break;
        }
        ePtr += dataLen;
      }
    }

    const baseName = filename.split('/').pop() || filename;
    const isDir = filename.endsWith('/') || !baseName;
    const isMacJunk = filename.startsWith('__MACOSX/') || baseName.startsWith('._');

    if (!isDir && !isMacJunk) {
      entries.push({
        filename,
        baseName,
        method,
        compressedSize: compSize,
        uncompressedSize: uncompSize,
        localOffset,
      });
    }

    ptr += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

/**
 * Extracts ONLY a single entry from the ZIP file using Blob.slice().
 */
export async function extractZipEntryBytes(file, entry) {
  const localHdrBuf = await file.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer();
  const localView = new DataView(localHdrBuf);
  if (localView.getUint32(0, true) !== SIG_LOCAL_HEADER) {
    throw new Error(`Header entri "${entry.baseName}" di dalam ZIP tidak valid.`);
  }
  const nameLen = localView.getUint16(26, true);
  const extraLen = localView.getUint16(28, true);
  const dataStart = entry.localOffset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;

  const compBuf = await file.slice(dataStart, dataEnd).arrayBuffer();
  const compBytes = new Uint8Array(compBuf);

  if (entry.method === 0) {
    return compBytes;
  }
  if (entry.method === 8) {
    return inflateRaw(compBytes);
  }
  throw new Error(`Metode kompresi ZIP (${entry.method}) untuk "${entry.baseName}" belum didukung.`);
}

export function classifyZipEntry(entry) {
  const name = entry.baseName || entry.filename;
  if (CHAT_EXT_RE.test(name)) return 'chat';
  if (PHOTO_EXT_RE.test(name)) return 'photo';
  if (VIDEO_EXT_RE.test(name)) return 'video';
  if (DOC_EXT_RE.test(name)) return 'document';
  return 'other';
}

export function guessMimeType(filename) {
  const low = String(filename || '').toLowerCase();
  if (low.endsWith('.jpg') || low.endsWith('.jpeg')) return 'image/jpeg';
  if (low.endsWith('.png')) return 'image/png';
  if (low.endsWith('.webp')) return 'image/webp';
  if (low.endsWith('.gif')) return 'image/gif';
  if (low.endsWith('.mp4')) return 'video/mp4';
  if (low.endsWith('.mov')) return 'video/quicktime';
  if (low.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}

export function uint8ArrayToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Inspects a WhatsApp export ZIP (of ANY size — 10 MB, 468 MB, or 2 GB) entirely client-side,
 * extracts the chat .txt/.md text immediately, and returns media entries ready for safe selective upload.
 */
export async function inspectWhatsAppZipClientSide(file, onProgress) {
  onProgress?.('Membaca daftar isi arsip ZIP (tanpa memuat seluruh file ke RAM)...');
  const entries = await listZipEntries(file);

  const chatEntries = entries.filter((e) => classifyZipEntry(e) === 'chat');
  const mediaEntries = entries.filter((e) => {
    const kind = classifyZipEntry(e);
    return kind === 'photo' || kind === 'video' || kind === 'document';
  });

  // Choose primary WhatsApp chat log (prefer _chat.txt or "Chat WhatsApp...", otherwise largest .txt)
  chatEntries.sort((a, b) => {
    const score = (x) => {
      const low = x.baseName.toLowerCase();
      if (low === '_chat.txt') return 3;
      if (low.includes('whatsapp') || low.includes('chat')) return 2;
      return 1;
    };
    const diff = score(b) - score(a);
    return diff !== 0 ? diff : b.uncompressedSize - a.uncompressedSize;
  });

  let chatText = '';
  let chatFilename = '';
  if (chatEntries.length > 0) {
    const mainChat = chatEntries[0];
    chatFilename = mainChat.baseName;
    onProgress?.(`Mengekstrak teks chat "${mainChat.baseName}" (${(mainChat.uncompressedSize / 1024).toFixed(0)} KB)...`);
    const bytes = await extractZipEntryBytes(file, mainChat);
    chatText = decodeUtf8(bytes);
  }

  return {
    totalEntries: entries.length,
    chatFilename,
    chatText,
    chatEntries,
    mediaEntries,
    photoCount: mediaEntries.filter((e) => classifyZipEntry(e) === 'photo').length,
    videoCount: mediaEntries.filter((e) => classifyZipEntry(e) === 'video').length,
    docCount: mediaEntries.filter((e) => classifyZipEntry(e) === 'document').length,
  };
}
