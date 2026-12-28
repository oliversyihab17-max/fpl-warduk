export async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.headers || {}),
    },
  });

  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();

  let data = null;
  if (contentType.includes('application/json') || (text.trim().startsWith('{') || text.trim().startsWith('['))) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Respons server bukan JSON valid (HTTP ${res.status})`);
    }
  } else {
    if (!res.ok) {
      throw new Error(`Server mengembalikan error HTTP ${res.status}: ${text.slice(0, 120).replace(/<[^>]+>/g, '') || res.statusText}`);
    }
    throw new Error(`Respons tidak terduga dari server (bukan JSON, HTTP ${res.status})`);
  }

  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status} ${res.statusText}`);
  }

  return data;
}
