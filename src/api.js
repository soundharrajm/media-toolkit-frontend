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

async function asJson(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `request failed (${res.status})`)
  return data
}

// ---------------- SDR ----------------
export const sdr = {
  probe: (input_path) =>
    fetch(`${API_BASE}/api/sdr/probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input_path }),
    }).then(asJson),

  convert: (payload) =>
    fetch(`${API_BASE}/api/sdr/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  jobs: () => fetch(`${API_BASE}/api/sdr/jobs`).then(asJson),

  job: (id) => fetch(`${API_BASE}/api/sdr/jobs/${id}`).then(asJson),

  pixelFormats: () => fetch(`${API_BASE}/api/sdr/pixel_formats`).then(asJson),

  cancel: (id) => fetch(`${API_BASE}/api/sdr/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  downloadUrl: (id) => `${API_BASE}/api/sdr/jobs/${id}/download`,
}

// ---------------- Thumbnails ----------------
export const thumbnails = {
  submit: (payload) =>
    fetch(`${API_BASE}/api/thumbnails/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  submitBatch: (formData) =>
    fetch(`${API_BASE}/api/thumbnails/batch`, { method: 'POST', body: formData }).then(asJson),

  jobs: () => fetch(`${API_BASE}/api/thumbnails/jobs`).then(asJson),

  remove: (id) => fetch(`${API_BASE}/api/thumbnails/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  thumbnailUrl: (jobId, ratio) => `${API_BASE}/api/thumbnails/jobs/${jobId}/thumbnail/${ratio}`,
}

// ---------------- Moments ----------------
export const moments = {
  submit: (payload) =>
    fetch(`${API_BASE}/api/moments/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  jobs: () => fetch(`${API_BASE}/api/moments/jobs`).then(asJson),

  jobMoments: (jobId) => fetch(`${API_BASE}/api/moments/jobs/${jobId}/moments`).then(asJson),

  thumbnailUrl: (jobId, n) => `${API_BASE}/api/moments/jobs/${jobId}/thumbnail/${n}`,
  clipUrl: (jobId, n) => `${API_BASE}/api/moments/jobs/${jobId}/clip/${n}`,
  clip9x16Url: (jobId, n) => `${API_BASE}/api/moments/jobs/${jobId}/clip_9x16/${n}`,
  highlightsUrl: (jobId) => `${API_BASE}/api/moments/jobs/${jobId}/highlights`,
}

// ---------------- Dolby tools (audio encode / loudness / DV authoring) ----------------
export const dolby = {
  health: () => fetch(`${API_BASE}/api/dolby/health`).then(asJson),

  audioSubmit: (payload) =>
    fetch(`${API_BASE}/api/dolby/audio/jobs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  audioJobs: () => fetch(`${API_BASE}/api/dolby/audio/jobs`).then(asJson),
  audioFormats: () => fetch(`${API_BASE}/api/dolby/audio/formats`).then(asJson),
  audioDownloadUrl: (id) => `${API_BASE}/api/dolby/audio/jobs/${id}/download`,
  audioDelete: (id) => fetch(`${API_BASE}/api/dolby/audio/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  loudnessSubmit: (payload) =>
    fetch(`${API_BASE}/api/dolby/loudness/jobs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  loudnessJobs: () => fetch(`${API_BASE}/api/dolby/loudness/jobs`).then(asJson),
  loudnessManifest: (id) => fetch(`${API_BASE}/api/dolby/loudness/jobs/${id}/manifest`).then(asJson),
  loudnessDownloadUrl: (id) => `${API_BASE}/api/dolby/loudness/jobs/${id}/download`,
  loudnessDelete: (id) => fetch(`${API_BASE}/api/dolby/loudness/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  dvSubmit: (payload) =>
    fetch(`${API_BASE}/api/dolby/dv/jobs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  dvJobs: () => fetch(`${API_BASE}/api/dolby/dv/jobs`).then(asJson),
  dvDownloadUrl: (id) => `${API_BASE}/api/dolby/dv/jobs/${id}/download`,
  dvDownloadElUrl: (id) => `${API_BASE}/api/dolby/dv/jobs/${id}/download_el`,
  dvDelete: (id) => fetch(`${API_BASE}/api/dolby/dv/jobs/${id}`, { method: 'DELETE' }).then(asJson),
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
