const API_BASE = '/api';

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem('marten_kpg_auth');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuth(auth) {
  if (!auth) {
    localStorage.removeItem('marten_kpg_auth');
  } else {
    localStorage.setItem('marten_kpg_auth', JSON.stringify(auth));
  }
}

export async function apiRequest(path, { method = 'GET', body = null } = {}) {
  const auth = getStoredAuth();
  const headers = { 'Content-Type': 'application/json' };
  if (auth?.token) {
    headers.Authorization = `Bearer ${auth.token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 413) {
      throw new Error(
        data.error ||
          'Ukuran kiriman melebihi batas maksimum server/jaringan (HTTP 413). Untuk arsip .zip besar (mis. 468 MB), gunakan tombol "Unggah .ZIP" agar diekstrak otomatis di browser tanpa mengirim seluruh file sekaligus.'
      );
    }
    throw new Error(data.error || `Gagal memuat data (HTTP ${res.status})`);
  }
  return data;
}

export function formatRp(val) {
  const num = Number(val || 0);
  return `Rp ${Math.round(num).toLocaleString('id-ID')}`;
}

export function formatNum(val, decimals = 1) {
  const num = Number(val || 0);
  return num.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function buildAuthUrl(urlPath) {
  const auth = getStoredAuth();
  if (!auth?.token) return urlPath;
  const sep = urlPath.includes('?') ? '&' : '?';
  return `${urlPath}${sep}token=${encodeURIComponent(auth.token)}`;
}

