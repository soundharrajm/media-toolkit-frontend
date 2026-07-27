import React, { useState, useEffect, useCallback, useRef } from 'react'
import { sdr, dolby, formatBytes, baseName } from '../api.js'

const STRATEGY_LABELS = {
  libplacebo: 'libplacebo',
  zscale_direct: 'zscale',
  dovi_to_hdr10_zscale: 'dovi\u2192hdr10\u2192zscale',
  passthrough_retag: 'passthrough',
}

function Pipeline({ job }) {
  const order = job.strategy_order || []
  const attempts = job.attempts || []
  return (
    <div className="pipeline">
      {order.map((name) => {
        const attempt = attempts.find((a) => a.strategy === name)
        let cls = ''
        if (job.current_strategy === name && job.status === 'running') cls = 'active'
        else if (attempt?.validation_passed) cls = 'ok'
        else if (attempt) cls = 'bad'
        return (
          <span key={name} className={`pipe-step ${cls}`}>
            {STRATEGY_LABELS[name] || name}
          </span>
        )
      })}
    </div>
  )
}

function JobCard({ job, onCancel }) {
  const [showLog, setShowLog] = useState(false)
  const pct = job.progress_pct || 0
  const meta = []
  if (job.pixel_format && job.pixel_format !== 'yuv420p') meta.push(<span key="pf">{job.pixel_format}</span>)
  if (job.current_strategy) meta.push(<b key="s">{STRATEGY_LABELS[job.current_strategy] || job.current_strategy}</b>)
  if (job.speed) meta.push(<span key="sp">speed <b>{job.speed}</b></span>)
  if (job.current_seconds != null && job.total_seconds)
    meta.push(<span key="t">{job.current_seconds.toFixed(0)}s / {job.total_seconds.toFixed(0)}s</span>)
  if (job.output_size_bytes) meta.push(<b key="b">{formatBytes(job.output_size_bytes)}</b>)
  if (job.audio_path) {
    let audioLabel
    if (job.audio_merged === true) {
      const codecUsed = job.audio_codec_used || 'aac'
      const fellBack = job.audio_codec === 'ddp' && codecUsed === 'aac'
      audioLabel = <b>audio merged ({codecUsed.toUpperCase()}{fellBack ? ' — DDP unavailable, fell back' : ''})</b>
    } else if (job.audio_merged === false) {
      audioLabel = 'audio merge failed'
    } else {
      audioLabel = 'merging audio\u2026'
    }
    meta.push(<span key="a">{audioLabel}</span>)
  }

  const failReasons = (job.attempts || []).flatMap((a) => a.reasons || [])
  const cancellable = ['running', 'probing', 'queued', 'merging_audio'].includes(job.status)

  return (
    <div className="job-card">
      <div className="job-head">
        <span className="job-id">{job.job_id.slice(0, 8)} &middot; {baseName(job.input_path)}</span>
        <span className={`status-badge status-${job.status}`}>{job.status.replace('_', ' ')}</span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
      <div className="job-meta">
        {meta.map((m, i) => <React.Fragment key={i}>{i > 0 && ' \u00b7 '}{m}</React.Fragment>)}
      </div>
      <Pipeline job={job} />
      {job.status === 'needs_review' && failReasons.length > 0 && (
        <div className="warn-text">{failReasons.join(' \u00b7 ')}</div>
      )}
      {job.status === 'failed' && job.error && <div className="err-text">{job.error}</div>}
      {job.audio_merge_warning && <div className="warn-text">{job.audio_merge_warning}</div>}
      <div className="job-actions">
        <button className="ghost small" onClick={() => setShowLog((s) => !s)}>Log</button>
        {job.status === 'completed' && (
          <button className="small" onClick={() => { window.location.href = sdr.downloadUrl(job.job_id) }}>
            Download
          </button>
        )}
        {cancellable && (
          <button className="ghost small" onClick={() => onCancel(job.job_id)}>Cancel</button>
        )}
      </div>
      {showLog && <div className="log-box">{(job.log_tail || []).join('\n')}</div>}
    </div>
  )
}

export default function SdrTab() {
  const [inputPath, setInputPath] = useState('')
  const [audioPath, setAudioPath] = useState('')
  const [audioCodec, setAudioCodec] = useState('aac')
  const [audioFormats, setAudioFormats] = useState({})
  const [outputName, setOutputName] = useState('')
  const [crf, setCrf] = useState('19')
  const [preset, setPreset] = useState('faster')
  const [pixelFormat, setPixelFormat] = useState('yuv420p')
  const [pixelFormatOptions, setPixelFormatOptions] = useState([])
  const [probeResult, setProbeResult] = useState(null)
  const [probeError, setProbeError] = useState(null)
  const [jobs, setJobs] = useState([])
// Fallback if /api/sdr/pixel_formats can't be reached -- matches the
// backend's own PIXEL_FORMATS dict exactly (see sdr.py). Used so the
// dropdown still shows every real option even if the fetch fails, instead
// of silently degrading to just the single default -- that's what was
// actually happening before this fix: the fetch was failing, get caught
// and swallowed with no logging at all, leaving pixelFormatOptions empty
// and the dropdown stuck on its one hardcoded fallback option, even though
// the static reference table below it (no fetch involved) kept showing all
// four correctly the whole time.
const FALLBACK_PIXEL_FORMATS = [
  { value: 'yuv420p', bit_depth: 8, codec: 'libx264', label: '8-bit SDR (default)', typical_use: 'TVs, YouTube, most players' },
  { value: 'yuv420p10le', bit_depth: 10, codec: 'libx264', label: '10-bit 4:2:0', typical_use: 'Higher-precision SDR intermediate; reduces banding before further grading' },
  { value: 'yuv422p10le', bit_depth: 10, codec: 'libx265', label: '10-bit 4:2:2 (uses libx265 -- libx264 can\'t encode 4:2:2)', typical_use: 'Professional editing, broadcast' },
  { value: 'yuv444p10le', bit_depth: 10, codec: 'libx264', label: '10-bit 4:4:4 (no chroma subsampling)', typical_use: 'Color grading, mastering' },
]

  const pollRef = useRef(null)

  useEffect(() => {
    sdr.pixelFormats()
      .then((data) => {
        const formats = data.formats && data.formats.length > 0 ? data.formats : FALLBACK_PIXEL_FORMATS
        setPixelFormatOptions(formats)
        if (data.default) setPixelFormat(data.default)
      })
      .catch((err) => {
        console.error('[SdrTab] Failed to load pixel formats from backend, using built-in fallback list:', err)
        setPixelFormatOptions(FALLBACK_PIXEL_FORMATS)
      })
  }, [])

  useEffect(() => {
    dolby.audioFormats()
      .then((data) => setAudioFormats(data || {}))
      .catch((err) => {
        // Falls back to just the two originally-hardcoded options -- AAC
        // (always available, no DEE needed) and DDP (needs DEE_TOOLSET_DIR)
        // -- rather than an empty/broken dropdown if this fetch fails.
        console.error('[SdrTab] Failed to load audio formats from backend, using minimal fallback list:', err)
        setAudioFormats({
          aac: { label: 'AAC', requires_dee: false },
          ddp: { label: 'Dolby Digital Plus', requires_dee: true },
        })
      })
  }, [])

  const refreshJobs = useCallback(async () => {
    try {
      const data = await sdr.jobs()
      if (Array.isArray(data)) setJobs(data)
    } catch {
      // backend unreachable — leave last-known list as is
    }
  }, [])

  useEffect(() => {
    refreshJobs()
    pollRef.current = setInterval(refreshJobs, 2500)
    return () => clearInterval(pollRef.current)
  }, [refreshJobs])

  async function handleProbe() {
    if (!inputPath.trim()) { alert('Enter a file path first'); return }
    setProbeError(null)
    setProbeResult(null)
    try {
      const data = await sdr.probe(inputPath.trim())
      setProbeResult(data)
    } catch (e) {
      setProbeError(e.message)
    }
  }

  async function handleConvert() {
    if (!inputPath.trim()) { alert('Enter a file path first'); return }
    const body = { input_path: inputPath.trim(), crf: parseInt(crf || '19', 10), preset, pixel_format: pixelFormat }
    if (outputName.trim()) body.output_name = outputName.trim()
    if (audioPath.trim()) {
      body.audio_path = audioPath.trim()
      body.audio_codec = audioCodec
    }
    try {
      await sdr.convert(body)
      refreshJobs()
    } catch (e) {
      alert(e.message)
    }
  }

  async function handleCancel(id) {
    await sdr.cancel(id)
    refreshJobs()
  }

  return (
    <section>
      <div className="panel">
        <p className="panel-title">Source</p>
        <label>File path (reachable by the SDR backend)</label>
        <input type="text" value={inputPath} onChange={(e) => setInputPath(e.target.value)} placeholder="E:\2160v2.mp4" />
        <label>Audio file path (optional — merged onto the video after SDR conversion)</label>
        <div style={{ display: 'flex', gap: 12 }}>
          <input style={{ flex: 2 }} type="text" value={audioPath} onChange={(e) => setAudioPath(e.target.value)} placeholder="E:\2160v2_audio.aac" />
          <select style={{ flex: 1 }} value={audioCodec} onChange={(e) => setAudioCodec(e.target.value)} disabled={!audioPath.trim()}>
            <optgroup label="No DEE needed -- always available">
              {Object.entries(audioFormats)
                .filter(([, f]) => !f.requires_dee)
                .map(([key, f]) => <option key={key} value={key}>{f.label || key}</option>)}
            </optgroup>
            <optgroup label="DEE-certified Dolby (requires DEE_TOOLSET_DIR)">
              {Object.entries(audioFormats)
                .filter(([, f]) => f.requires_dee)
                .map(([key, f]) => <option key={key} value={key}>{f.label || key}</option>)}
            </optgroup>
          </select>
        </div>
        <div className="row3">
          <div>
            <label>Output filename (optional)</label>
            <input type="text" value={outputName} onChange={(e) => setOutputName(e.target.value)} placeholder="auto: <name>_SDR.mp4" />
          </div>
          <div>
            <label>CRF (quality)</label>
            <input type="text" value={crf} onChange={(e) => setCrf(e.target.value)} />
          </div>
          <div>
            <label>x264 preset</label>
            <select value={preset} onChange={(e) => setPreset(e.target.value)}>
              <option>ultrafast</option><option>veryfast</option>
              <option>faster</option><option>fast</option>
              <option>medium</option><option>slow</option>
            </select>
          </div>
        </div>
        <label>Output pixel format</label>
        <select value={pixelFormat} onChange={(e) => setPixelFormat(e.target.value)}>
          {pixelFormatOptions.length > 0
            ? pixelFormatOptions.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.value} — {f.label} ({f.bit_depth}-bit, {f.codec})
                </option>
              ))
            : <option value="yuv420p">yuv420p — 8-bit SDR (default)</option>}
        </select>
        {pixelFormatOptions.length > 0 && (
          <div className="job-meta" style={{ marginBottom: 14 }}>
            {pixelFormatOptions.find((f) => f.value === pixelFormat)?.typical_use}
          </div>
        )}
        <div className="format-ref-table">
          <table>
            <thead>
              <tr>
                <th>Pixel Format</th>
                <th>Bit Depth</th>
                <th>HDR/SDR</th>
                <th>Typical Use</th>
              </tr>
            </thead>
            <tbody>
              {[
                { value: 'yuv420p', bitDepth: '8-bit', hdrSdr: 'SDR', use: 'TVs, YouTube, most players' },
                { value: 'yuv420p10le', bitDepth: '10-bit', hdrSdr: 'HDR10, Dolby Vision', use: 'UHD Blu-ray, HDR streaming' },
                { value: 'yuv422p10le', bitDepth: '10-bit', hdrSdr: 'Professional', use: 'Editing, broadcast' },
                { value: 'yuv444p10le', bitDepth: '10-bit', hdrSdr: 'Professional', use: 'Color grading, mastering' },
              ].map((row) => (
                <tr key={row.value} className={pixelFormat === row.value ? 'current-format' : ''}>
                  <td className="mono-cell">{row.value}</td>
                  <td>{row.bitDepth}</td>
                  <td>{row.hdrSdr}</td>
                  <td>{row.use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="ghost" onClick={handleProbe}>Probe source</button>
          <button onClick={handleConvert}>Start conversion</button>
        </div>
        {probeError && <div className="probe-result"><span className="err-text">{probeError}</span></div>}
        {probeResult && (
          <div className="probe-result">
            <div className="kv"><span className="k">has_dovi</span><span className="v">{String(probeResult.has_dovi)}</span></div>
            <div className="kv"><span className="k">dovi_profile</span><span className="v">{probeResult.dovi_profile ?? 'n/a'}</span></div>
            <div className="kv"><span className="k">color_transfer</span><span className="v">{probeResult.color_transfer}</span></div>
            <div className="kv"><span className="k">duration</span><span className="v">{probeResult.duration_seconds ? `${probeResult.duration_seconds.toFixed(1)}s` : 'n/a'}</span></div>
            <div className="kv">
              <span className="k">planned chain</span>
              <span className="v">{(probeResult.suggested_strategy_order || []).map((s) => STRATEGY_LABELS[s] || s).join(' \u2192 ')}</span>
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <p className="panel-title">Jobs</p>
        <div className="jobs-list">
          {jobs.length === 0
            ? <div className="empty">No jobs yet.</div>
            : jobs.map((job) => <JobCard key={job.job_id} job={job} onCancel={handleCancel} />)}
        </div>
      </div>
    </section>
  )
}
