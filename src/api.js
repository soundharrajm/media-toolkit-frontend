// Thin fetch wrappers around the Flask backend. Every route is same-origin
// relative (works both via Vite's dev proxy and the production build served
// directly by Flask), so nothing here needs a base URL or CORS handling.

async function asJson(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `request failed (${res.status})`)
  return data
}

// ---------------- SDR ----------------
export const sdr = {
  probe: (input_path) =>
    fetch('/api/sdr/probe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input_path }),
    }).then(asJson),

  convert: (payload) =>
    fetch('/api/sdr/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  jobs: () => fetch('/api/sdr/jobs').then(asJson),

  job: (id) => fetch(`/api/sdr/jobs/${id}`).then(asJson),

  cancel: (id) => fetch(`/api/sdr/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  downloadUrl: (id) => `/api/sdr/jobs/${id}/download`,
}

// ---------------- Thumbnails ----------------
export const thumbnails = {
  submit: (payload) =>
    fetch('/api/thumbnails/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  submitBatch: (formData) =>
    fetch('/api/thumbnails/batch', { method: 'POST', body: formData }).then(asJson),

  jobs: () => fetch('/api/thumbnails/jobs').then(asJson),

  remove: (id) => fetch(`/api/thumbnails/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  thumbnailUrl: (jobId, ratio) => `/api/thumbnails/jobs/${jobId}/thumbnail/${ratio}`,
}

// ---------------- Moments ----------------
export const moments = {
  submit: (payload) =>
    fetch('/api/moments/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(asJson),

  jobs: () => fetch('/api/moments/jobs').then(asJson),

  jobMoments: (jobId) => fetch(`/api/moments/jobs/${jobId}/moments`).then(asJson),

  thumbnailUrl: (jobId, n) => `/api/moments/jobs/${jobId}/thumbnail/${n}`,
  clipUrl: (jobId, n) => `/api/moments/jobs/${jobId}/clip/${n}`,
  clip9x16Url: (jobId, n) => `/api/moments/jobs/${jobId}/clip_9x16/${n}`,
  highlightsUrl: (jobId) => `/api/moments/jobs/${jobId}/highlights`,
}

// ---------------- Dolby tools (audio encode / loudness / DV authoring) ----------------
export const dolby = {
  health: () => fetch('/api/dolby/health').then(asJson),

  audioSubmit: (payload) =>
    fetch('/api/dolby/audio/jobs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  audioJobs: () => fetch('/api/dolby/audio/jobs').then(asJson),
  audioDownloadUrl: (id) => `/api/dolby/audio/jobs/${id}/download`,
  audioDelete: (id) => fetch(`/api/dolby/audio/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  loudnessSubmit: (payload) =>
    fetch('/api/dolby/loudness/jobs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  loudnessJobs: () => fetch('/api/dolby/loudness/jobs').then(asJson),
  loudnessManifest: (id) => fetch(`/api/dolby/loudness/jobs/${id}/manifest`).then(asJson),
  loudnessDownloadUrl: (id) => `/api/dolby/loudness/jobs/${id}/download`,
  loudnessDelete: (id) => fetch(`/api/dolby/loudness/jobs/${id}`, { method: 'DELETE' }).then(asJson),

  dvSubmit: (payload) =>
    fetch('/api/dolby/dv/jobs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(asJson),
  dvJobs: () => fetch('/api/dolby/dv/jobs').then(asJson),
  dvDownloadUrl: (id) => `/api/dolby/dv/jobs/${id}/download`,
  dvDownloadElUrl: (id) => `/api/dolby/dv/jobs/${id}/download_el`,
  dvDelete: (id) => fetch(`/api/dolby/dv/jobs/${id}`, { method: 'DELETE' }).then(asJson),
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
