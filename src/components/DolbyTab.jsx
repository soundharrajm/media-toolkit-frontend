import React, { useState, useEffect, useCallback, useRef } from 'react'
import { dolby, formatBytes, baseName } from '../api.js'

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{status.replace('_', ' ')}</span>
}

function LogToggle({ job }) {
  const [show, setShow] = useState(false)
  return (
    <>
      <button className="ghost small" onClick={() => setShow((s) => !s)}>Log</button>
      {show && <div className="log-box">{(job.log_tail || []).join('\n')}</div>}
    </>
  )
}

/* ================= AUDIO ENCODE ================= */
function AudioEncodeSection() {
  const [inputPath, setInputPath] = useState('')
  const [format, setFormat] = useState('ddp')
  const [dataRate, setDataRate] = useState('')
  const [channelLayout, setChannelLayout] = useState('')
  const [msg, setMsg] = useState(null)
  const [jobs, setJobs] = useState([])
  const [formatNotes, setFormatNotes] = useState({})
  const pollRef = useRef(null)

  useEffect(() => {
    fetch('/api/dolby/audio/formats').then((r) => r.json()).then(setFormatNotes)
      .catch(() => { /* backend offline -- table just won't render */ })
  }, [])

  const refresh = useCallback(async () => {
    try { setJobs(await dolby.audioJobs()) } catch { /* backend offline */ }
  }, [])

  useEffect(() => {
    refresh()
    pollRef.current = setInterval(refresh, 2500)
    return () => clearInterval(pollRef.current)
  }, [refresh])

  async function submit() {
    if (!inputPath.trim()) { alert('Enter an input file path first'); return }
    const body = { input_path: inputPath.trim(), format }
    if (dataRate.trim()) body.data_rate = dataRate.trim()
    if (channelLayout.trim()) body.channel_layout = channelLayout.trim()
    try {
      const data = await dolby.audioSubmit(body)
      setMsg({ ok: true, text: `Job ${data.job_id} queued.` })
      refresh()
    } catch (e) {
      setMsg({ ok: false, text: e.message })
    }
  }

  async function remove(id) { await dolby.audioDelete(id); refresh() }

  return (
    <div className="panel">
      <p className="panel-title">Audio encode</p>
      <label>Input audio file path</label>
      <input type="text" value={inputPath} onChange={(e) => setInputPath(e.target.value)} placeholder="E:\audio.wav" />
      <div className="row3">
        <div>
          <label>Format</label>
          <select value={format} onChange={(e) => setFormat(e.target.value)}>
            <optgroup label="No DEE needed -- always available">
              <option value="aac">AAC</option>
              <option value="mp3">MP3</option>
              <option value="opus">Opus</option>
              <option value="vorbis">Vorbis (Ogg)</option>
              <option value="ac3">AC-3 / Dolby Digital (ffmpeg-native, not certified)</option>
              <option value="eac3">E-AC-3 / DDP (ffmpeg-native, not certified)</option>
              <option value="flac">FLAC (lossless)</option>
              <option value="alac">ALAC (lossless, Apple)</option>
              <option value="wav">WAV / PCM (lossless)</option>
            </optgroup>
            <optgroup label="DEE-certified Dolby (requires DEE_TOOLSET_DIR)">
              <option value="ddp">Dolby Digital Plus (ddp)</option>
              <option value="ac4ims">AC-4 Immersive Stereo (ac4ims)</option>
              <option value="ac4ajoc">AC-4 with Atmos objects (ac4ajoc)</option>
              <option value="ddpjoc">DDP with Atmos (ddpjoc)</option>
              <option value="dthd">Dolby TrueHD (dthd)</option>
            </optgroup>
          </select>
        </div>
        <div>
          <label>Data rate (optional)</label>
          <input type="text" value={dataRate} onChange={(e) => setDataRate(e.target.value)} placeholder="auto" />
        </div>
        <div>
          <label>Channel layout (ddp only)</label>
          <input type="text" value={channelLayout} onChange={(e) => setChannelLayout(e.target.value)} placeholder="auto" />
        </div>
      </div>
      <button onClick={submit}>Submit</button>
      {msg && (
        <div className="probe-result">
          <span style={msg.ok ? { color: 'var(--accent)' } : {}} className={msg.ok ? '' : 'err-text'}>{msg.text}</span>
        </div>
      )}

      {Object.keys(formatNotes).length > 0 && (
        <div className="format-ref-table">
          <table>
            <thead>
              <tr>
                <th>Format</th><th>Type</th><th>Needs DEE</th>
                <th>Converting TO this format</th><th>Converting FROM this format</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(formatNotes).map(([key, note]) => (
                <tr key={key} className={format === key ? 'current-format' : ''}>
                  <td className="mono-cell">{key}</td>
                  <td>{note.lossy ? 'Lossy' : 'Lossless'}</td>
                  <td>{note.requires_dee ? 'Yes' : 'No'}</td>
                  <td>{note.convert_to_notes}</td>
                  <td>{note.convert_from_notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="jobs-list" style={{ marginTop: 16 }}>
        {jobs.length === 0 ? <div className="empty">No audio encode jobs yet.</div> : jobs.map((job) => (
          <div className="job-card" key={job.job_id}>
            <div className="job-head">
              <span className="job-id">{job.job_id.slice(0, 8)} &middot; {baseName(job.input_path)} &middot; {job.format}</span>
              <StatusBadge status={job.status} />
            </div>
            <div className="job-meta">
              {job.output_size_bytes && <b>{formatBytes(job.output_size_bytes)}</b>}
            </div>
            {job.status === 'failed' && job.error && <div className="err-text">{job.error}</div>}
            <div className="job-actions">
              <LogToggle job={job} />
              {job.status === 'completed' && (
                <button className="small" onClick={() => { window.location.href = dolby.audioDownloadUrl(job.job_id) }}>Download</button>
              )}
              <button className="ghost small" onClick={() => remove(job.job_id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ================= LOUDNESS ================= */
function LoudnessSection() {
  const [inputPath, setInputPath] = useState('')
  const [mode, setMode] = useState('measure')
  const [msg, setMsg] = useState(null)
  const [jobs, setJobs] = useState([])
  const [manifests, setManifests] = useState({})
  const pollRef = useRef(null)

  const refresh = useCallback(async () => {
    try { setJobs(await dolby.loudnessJobs()) } catch { /* backend offline */ }
  }, [])

  useEffect(() => {
    refresh()
    pollRef.current = setInterval(refresh, 2500)
    return () => clearInterval(pollRef.current)
  }, [refresh])

  async function submit() {
    if (!inputPath.trim()) { alert('Enter an input file path first'); return }
    try {
      const data = await dolby.loudnessSubmit({ input_path: inputPath.trim(), mode })
      setMsg({ ok: true, text: `Job ${data.job_id} queued.` })
      refresh()
    } catch (e) {
      setMsg({ ok: false, text: e.message })
    }
  }

  async function viewManifest(id) {
    try {
      const data = await dolby.loudnessManifest(id)
      setManifests((m) => ({ ...m, [id]: data }))
    } catch (e) {
      setManifests((m) => ({ ...m, [id]: { error: e.message } }))
    }
  }

  async function remove(id) { await dolby.loudnessDelete(id); refresh() }

  return (
    <div className="panel">
      <p className="panel-title">Loudness</p>
      <label>Input audio file path</label>
      <input type="text" value={inputPath} onChange={(e) => setInputPath(e.target.value)} placeholder="E:\audio.wav" />
      <div className="row">
        <div>
          <label>Mode</label>
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="measure">Measure only</option>
            <option value="correct">Measure &amp; correct</option>
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button onClick={submit}>Submit</button>
        </div>
      </div>
      {msg && (
        <div className="probe-result">
          <span style={msg.ok ? { color: 'var(--accent)' } : {}} className={msg.ok ? '' : 'err-text'}>{msg.text}</span>
        </div>
      )}

      <div className="jobs-list" style={{ marginTop: 16 }}>
        {jobs.length === 0 ? <div className="empty">No loudness jobs yet.</div> : jobs.map((job) => (
          <div className="job-card" key={job.job_id}>
            <div className="job-head">
              <span className="job-id">{job.job_id.slice(0, 8)} &middot; {baseName(job.input_path)} &middot; {job.mode}</span>
              <StatusBadge status={job.status} />
            </div>
            {job.status === 'failed' && job.error && <div className="err-text">{job.error}</div>}
            {manifests[job.job_id] && (
              <pre className="log-box" style={{ maxHeight: 160 }}>{JSON.stringify(manifests[job.job_id], null, 2)}</pre>
            )}
            <div className="job-actions">
              <LogToggle job={job} />
              {job.status === 'completed' && (
                <button className="ghost small" onClick={() => viewManifest(job.job_id)}>View manifest</button>
              )}
              {job.status === 'completed' && job.mode === 'correct' && (
                <button className="small" onClick={() => { window.location.href = dolby.loudnessDownloadUrl(job.job_id) }}>Download corrected audio</button>
              )}
              <button className="ghost small" onClick={() => remove(job.job_id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ================= DV AUTHORING ================= */
function DvAuthoringSection() {
  const [inputPath, setInputPath] = useState('')
  const [profile, setProfile] = useState('dv5')
  const [inputFormat, setInputFormat] = useState('prores_mov')
  const [target, setTarget] = useState('')
  const [resolution, setResolution] = useState('')
  const [dataRate, setDataRate] = useState('')
  const [encoder, setEncoder] = useState('')
  const [msg, setMsg] = useState(null)
  const [jobs, setJobs] = useState([])
  const pollRef = useRef(null)

  const refresh = useCallback(async () => {
    try { setJobs(await dolby.dvJobs()) } catch { /* backend offline */ }
  }, [])

  useEffect(() => {
    refresh()
    pollRef.current = setInterval(refresh, 3000)
    return () => clearInterval(pollRef.current)
  }, [refresh])

  async function submit() {
    if (!inputPath.trim()) { alert('Enter an input mezzanine file/directory path first'); return }
    const body = { input_path: inputPath.trim(), profile, input_format: inputFormat }
    if (target.trim()) body.target = target.trim()
    if (resolution.trim()) body.resolution = resolution.trim()
    if (dataRate.trim()) body.data_rate = dataRate.trim()
    if (encoder.trim()) body.encoder = encoder.trim()
    try {
      const data = await dolby.dvSubmit(body)
      setMsg({ ok: true, text: `Job ${data.job_id} queued.` })
      refresh()
    } catch (e) {
      setMsg({ ok: false, text: e.message })
    }
  }

  async function remove(id) { await dolby.dvDelete(id); refresh() }

  return (
    <div className="panel">
      <p className="panel-title">Dolby Vision mezzanine authoring</p>
      <label>Input mezzanine file or directory</label>
      <input type="text" value={inputPath} onChange={(e) => setInputPath(e.target.value)} placeholder="E:\mezz\master.mov" />
      <div className="row3">
        <div>
          <label>Target profile</label>
          <select value={profile} onChange={(e) => setProfile(e.target.value)}>
            <option value="dv5">Profile 5 (single-layer, no fallback)</option>
            <option value="dv7">Profile 7 (dual-layer, disc mastering)</option>
            <option value="dv8">Profile 8 (single-layer + HDR10 base)</option>
            <option value="legacy">Legacy</option>
          </select>
        </div>
        <div>
          <label>Input format</label>
          <select value={inputFormat} onChange={(e) => setInputFormat(e.target.value)}>
            <option value="prores_mov">ProRes (.mov)</option>
            <option value="prores_list">ProRes (image list)</option>
            <option value="jpeg2000_mxf">JPEG2000 (.mxf)</option>
            <option value="jpeg2000_list">JPEG2000 (image list)</option>
            <option value="tiff_list">TIFF (image list)</option>
          </select>
        </div>
        <div>
          <label>Target (dv8/legacy only)</label>
          <input type="text" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="hdr10" />
        </div>
      </div>
      <div className="row3">
        <div>
          <label>Resolution (optional)</label>
          <input type="text" value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="1920x1080" />
        </div>
        <div>
          <label>Data rate kbps (optional)</label>
          <input type="text" value={dataRate} onChange={(e) => setDataRate(e.target.value)} placeholder="auto" />
        </div>
        <div>
          <label>Encoder (optional)</label>
          <input type="text" value={encoder} onChange={(e) => setEncoder(e.target.value)} placeholder="x265" />
        </div>
      </div>
      <button onClick={submit}>Submit</button>
      {msg && (
        <div className="probe-result">
          <span style={msg.ok ? { color: 'var(--accent)' } : {}} className={msg.ok ? '' : 'err-text'}>{msg.text}</span>
        </div>
      )}

      <div className="jobs-list" style={{ marginTop: 16 }}>
        {jobs.length === 0 ? <div className="empty">No DV authoring jobs yet.</div> : jobs.map((job) => (
          <div className="job-card" key={job.job_id}>
            <div className="job-head">
              <span className="job-id">{job.job_id.slice(0, 8)} &middot; {baseName(job.input_path)} &middot; {job.profile}</span>
              <StatusBadge status={job.status} />
            </div>
            {job.status === 'failed' && job.error && <div className="err-text">{job.error}</div>}
            <div className="job-actions">
              <LogToggle job={job} />
              {job.status === 'completed' && (
                <button className="small" onClick={() => { window.location.href = dolby.dvDownloadUrl(job.job_id) }}>
                  Download {job.profile === 'dv7' ? '(base layer)' : ''}
                </button>
              )}
              {job.status === 'completed' && job.profile === 'dv7' && (
                <button className="small" onClick={() => { window.location.href = dolby.dvDownloadElUrl(job.job_id) }}>
                  Download (enhancement layer)
                </button>
              )}
              <button className="ghost small" onClick={() => remove(job.job_id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ================= TOP-LEVEL TAB ================= */
export default function DolbyTab() {
  const [dee, setDee] = useState(null)

  useEffect(() => {
    dolby.health().then(setDee).catch(() => setDee({ dee_configured: false }))
  }, [])

  return (
    <section>
      {dee && !dee.dee_configured && (
        <div className="panel" style={{ borderColor: 'var(--warn)' }}>
          <span className="warn-text">
            DEE_TOOLSET_DIR is not configured on this server — jobs submitted below will fail with a
            clear error until it's set (see README). This is expected in this environment; set the
            environment variable and restart the app on a machine with Dolby Encoding Engine installed.
          </span>
        </div>
      )}
      <AudioEncodeSection />
      <LoudnessSection />
      <DvAuthoringSection />
    </section>
  )
}
