// Thin fetch wrappers around the Flask backend.
//
// API_BASE points at the actual backend -- empty string (same-origin) only
// works when Flask serves the frontend itself, or Vite's dev server proxies
// to a locally-running Flask backend. Neither holds when the frontend is
// deployed separately (e.g. to Vercel) from the backend (e.g. running on a
// machine reachable only via an ngrok tunnel) -- in that case EVERY relative
// /api/... call resolves against the frontend's own static-hosting domain,
// which has no backend at all, and every request 404s.
//
// Set VITE_API_BASE in the deployment's environment variables to the
// backend's actual reachable URL (e.g. an ngrok tunnel address) to fix this.
// Vite bakes this in at BUILD time, not runtime -- changing it requires a
// rebuild/redeploy, not just an env var update taking effect live.
const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')

// ngrok's free tier shows a "visit site" HTML interstitial to browser
// requests by default -- without this header, every fetch would get that
// warning page back instead of real JSON, once API_BASE is correctly
// pointing at an ngrok tunnel. Harmless no-op against a non-ngrok backend.
async function apiFetch(url, options = {}) {
  return fetch(url, {
    ...options,
    headers: { 'ngrok-skip-browser-warning': '1', ...(options.headers || {}) },
  })
}

async function asJson(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `request failed (${res.status})`)
  return data
}

// ---------------- SDR ----------------
export const sdr = {
  probe: (input_path) =>
    apiFetch(`${API_BASE}/api/sdr/probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input_path }),
    }).then(asJson),

  convert: (payload) =>
    apiFetch(`${API_BASE}/api/sdr/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  jobs: () => apiFetch(`${API_BASE}/api/sdr/jobs`).then(asJson),

  job: (id) => apiFetch(`${API_BASE}/api/sdr/jobs/${id}`).then(asJson),

  pixelFormats: () => apiFetch(`${API_BASE}/api/sdr/pixel_formats`).then(asJson),

  cancel: (id) => apiFetch(`${API_BASE}/api/sdr/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  downloadUrl: (id) => `${API_BASE}/api/sdr/jobs/${id}/download`,
}

// ---------------- Thumbnails ----------------
export const thumbnails = {
  submit: (payload) =>
    apiFetch(`${API_BASE}/api/thumbnails/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  submitBatch: (formData) =>
    apiFetch(`${API_BASE}/api/thumbnails/batch`, { method: 'POST', body: formData }).then(asJson),

  jobs: () => apiFetch(`${API_BASE}/api/thumbnails/jobs`).then(asJson),

  remove: (id) => apiFetch(`${API_BASE}/api/thumbnails/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  thumbnailUrl: (jobId, ratio) => `${API_BASE}/api/thumbnails/jobs/${jobId}/thumbnail/${ratio}`,

  aspectRatios: () => apiFetch(`${API_BASE}/api/thumbnails/aspect_ratios`).then(asJson),

  addAspectRatio: (payload) =>
    apiFetch(`${API_BASE}/api/thumbnails/aspect_ratios`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),

  removeAspectRatio: (name) =>
    apiFetch(`${API_BASE}/api/thumbnails/aspect_ratios/${encodeURIComponent(name)}`, { method: 'DELETE' }).then(asJson),
}

// ---------------- Moments ----------------
export const moments = {
  submit: (payload) =>
    apiFetch(`${API_BASE}/api/moments/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  jobs: () => apiFetch(`${API_BASE}/api/moments/jobs`).then(asJson),

  jobMoments: (jobId) => apiFetch(`${API_BASE}/api/moments/jobs/${jobId}/moments`).then(asJson),

  thumbnailUrl: (jobId, n) => `${API_BASE}/api/moments/jobs/${jobId}/thumbnail/${n}`,
  clipUrl: (jobId, n) => `${API_BASE}/api/moments/jobs/${jobId}/clip/${n}`,
  clip9x16Url: (jobId, n) => `${API_BASE}/api/moments/jobs/${jobId}/clip_9x16/${n}`,
  highlightsUrl: (jobId) => `${API_BASE}/api/moments/jobs/${jobId}/highlights`,
}

// ---------------- Dolby tools (audio encode / loudness / DV authoring) ----------------
export const dolby = {
  health: () => apiFetch(`${API_BASE}/api/dolby/health`).then(asJson),

  audioSubmit: (payload) =>
    apiFetch(`${API_BASE}/api/dolby/audio/jobs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  audioJobs: () => apiFetch(`${API_BASE}/api/dolby/audio/jobs`).then(asJson),
  audioFormats: () => apiFetch(`${API_BASE}/api/dolby/audio/formats`).then(asJson),
  toolReference: () => apiFetch(`${API_BASE}/api/dolby/tool_reference`).then(asJson),
  audioDownloadUrl: (id) => `${API_BASE}/api/dolby/audio/jobs/${id}/download`,
  audioDelete: (id) => apiFetch(`${API_BASE}/api/dolby/audio/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  loudnessSubmit: (payload) =>
    apiFetch(`${API_BASE}/api/dolby/loudness/jobs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  loudnessJobs: () => apiFetch(`${API_BASE}/api/dolby/loudness/jobs`).then(asJson),
  loudnessManifest: (id) => apiFetch(`${API_BASE}/api/dolby/loudness/jobs/${id}/manifest`).then(asJson),
  loudnessDownloadUrl: (id) => `${API_BASE}/api/dolby/loudness/jobs/${id}/download`,
  loudnessDelete: (id) => apiFetch(`${API_BASE}/api/dolby/loudness/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  dvSubmit: (payload) =>
    apiFetch(`${API_BASE}/api/dolby/dv/jobs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  dvJobs: () => apiFetch(`${API_BASE}/api/dolby/dv/jobs`).then(asJson),
  dvDownloadUrl: (id) => `${API_BASE}/api/dolby/dv/jobs/${id}/download`,
  dvDownloadElUrl: (id) => `${API_BASE}/api/dolby/dv/jobs/${id}/download_el`,
  dvDelete: (id) => apiFetch(`${API_BASE}/api/dolby/dv/jobs/${id}`, { method: 'DELETE' }).then(asJson),
}

export function formatBytes(n) {
  if (!n) return ''
  const mb = n / 1024 / 1024
  return mb > 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`
}

export function baseName(path) {
  if (!path) return ''
  return path.split(/[\\/]/).pop()
}
