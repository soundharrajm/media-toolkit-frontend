import React, { useState, useEffect, useCallback, useRef } from 'react'
import { thumbnails } from '../api.js'

function ThumbJobCard({ job, onRemove }) {
  const pct = job.progress || 0
  const failReasons = job.review_reasons || []

  return (
    <div className="job-card">
      <div className="job-head">
        <span className="job-id">{job.id.slice(0, 8)} &middot; {job.content_id}</span>
        <span className={`status-badge status-${job.status}`}>
          {job.status}{job.needs_review ? ' \u00b7 review' : ''}
        </span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
      <div className="job-meta"><span>{job.stage || ''}</span></div>
      {job.needs_review && failReasons.length > 0 && <div className="warn-text">{failReasons.join(' \u00b7 ')}</div>}
      {job.status === 'failed' && job.error && <div className="err-text">{job.error}</div>}
      {job.status === 'done' && job.thumbnails && (
        <div className="thumb-grid">
          {Object.keys(job.thumbnails).map((ratio) => (
            <img key={ratio} src={thumbnails.thumbnailUrl(job.id, ratio)} title={ratio} alt={`${ratio} thumbnail`} />
          ))}
        </div>
      )}
      <div className="job-actions">
        <button className="ghost small" onClick={() => onRemove(job.id)}>Remove</button>
      </div>
    </div>
  )
}

export default function ThumbnailsTab() {
  const [contentId, setContentId] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [selectedRatios, setSelectedRatios] = useState([])
  const [submitMsg, setSubmitMsg] = useState(null)
  const [batchFile, setBatchFile] = useState(null)
  const [selectedBatchRatios, setSelectedBatchRatios] = useState([])
  const [batchMsg, setBatchMsg] = useState(null)
  const [jobs, setJobs] = useState([])
  const [availableRatios, setAvailableRatios] = useState({})
  const [newRatioName, setNewRatioName] = useState('')
  const [newRatioWidth, setNewRatioWidth] = useState('')
  const [newRatioHeight, setNewRatioHeight] = useState('')
  const [addRatioMsg, setAddRatioMsg] = useState(null)
  const pollRef = useRef(null)

  const refreshRatios = useCallback(async () => {
    try {
      const data = await thumbnails.aspectRatios()
      setAvailableRatios(data || {})
    } catch (err) {
      console.error('[ThumbnailsTab] Failed to load aspect ratios:', err)
    }
  }, [])

  const refreshJobs = useCallback(async () => {
    try {
      const data = await thumbnails.jobs()
      setJobs(data.jobs || [])
    } catch {
      // backend unreachable
    }
  }, [])

  useEffect(() => {
    refreshRatios()
    refreshJobs()
    pollRef.current = setInterval(refreshJobs, 2500)
    return () => clearInterval(pollRef.current)
  }, [refreshJobs, refreshRatios])

  function toggleRatio(name, list, setList) {
    setList(list.includes(name) ? list.filter((r) => r !== name) : [...list, name])
  }

  async function handleAddRatio() {
    if (!newRatioName.trim() || !newRatioWidth || !newRatioHeight) {
      setAddRatioMsg({ ok: false, text: 'Name, width, and height are all required' })
      return
    }
    try {
      await thumbnails.addAspectRatio({
        name: newRatioName.trim(),
        width: parseInt(newRatioWidth, 10),
        height: parseInt(newRatioHeight, 10),
      })
      setAddRatioMsg({ ok: true, text: `Added ${newRatioName.trim()}` })
      setNewRatioName(''); setNewRatioWidth(''); setNewRatioHeight('')
      refreshRatios()
    } catch (e) {
      setAddRatioMsg({ ok: false, text: e.message })
    }
  }

  async function handleRemoveRatio(name) {
    try {
      await thumbnails.removeAspectRatio(name)
      setSelectedRatios((prev) => prev.filter((r) => r !== name))
      setSelectedBatchRatios((prev) => prev.filter((r) => r !== name))
      refreshRatios()
    } catch (err) {
      console.error('[ThumbnailsTab] Failed to remove ratio:', err)
    }
  }

  async function handleSubmit() {
    if (!contentId.trim() || !sourceUrl.trim()) { alert('content_id and source_url are required'); return }
    const body = { content_id: contentId.trim(), source_url: sourceUrl.trim() }
    if (selectedRatios.length > 0) body.aspect_ratios = selectedRatios
    try {
      const data = await thumbnails.submit(body)
      setSubmitMsg({ ok: true, text: `Job ${data.job_id} queued.` })
      refreshJobs()
    } catch (e) {
      setSubmitMsg({ ok: false, text: e.message })
    }
  }

  async function handleBatchSubmit() {
    if (!batchFile) { alert('Choose a CSV file first'); return }
    const fd = new FormData()
    fd.append('file', batchFile)
    if (selectedBatchRatios.length > 0) fd.append('aspect_ratios', selectedBatchRatios.join(','))
    try {
      const data = await thumbnails.submitBatch(fd)
      setBatchMsg({ ok: true, text: `Submitted ${data.submitted}, skipped ${data.skipped}.` })
      refreshJobs()
    } catch (e) {
      setBatchMsg({ ok: false, text: e.message })
    }
  }

  async function handleRemove(id) {
    await thumbnails.remove(id)
    refreshJobs()
  }

  const ratioNames = Object.keys(availableRatios)

  function RatioCheckboxes({ selected, setSelected }) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '8px 0 14px' }}>
        {ratioNames.length === 0 && <span className="job-meta">No aspect ratios configured yet -- add one below.</span>}
        {ratioNames.map((name) => {
          const dims = availableRatios[name]
          return (
            <label key={name} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={selected.includes(name)}
                onChange={() => toggleRatio(name, selected, setSelected)}
              />
              {name} <span className="job-meta">({dims.width}&times;{dims.height})</span>
              <button
                className="ghost small"
                style={{ padding: '1px 6px', fontSize: 11 }}
                onClick={(e) => { e.preventDefault(); handleRemoveRatio(name) }}
                title={`Remove ${name} preset entirely`}
              >&times;</button>
            </label>
          )
        })}
      </div>
    )
  }

  return (
    <section>
      <div className="panel">
        <p className="panel-title">Single job</p>
        <div className="row">
          <div>
            <label>Content ID</label>
            <input type="text" value={contentId} onChange={(e) => setContentId(e.target.value)} placeholder="A915DB94" />
          </div>
          <div>
            <label>Source URL / path</label>
            <input type="text" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="gs://bucket/video.mp4" />
          </div>
        </div>
        <label>Aspect ratios (leave all unchecked to use every configured ratio)</label>
        <RatioCheckboxes selected={selectedRatios} setSelected={setSelectedRatios} />
        <button onClick={handleSubmit}>Submit job</button>
        {submitMsg && (
          <div className="probe-result">
            <span className={submitMsg.ok ? '' : 'err-text'} style={submitMsg.ok ? { color: 'var(--accent)' } : {}}>
              {submitMsg.text}
            </span>
          </div>
        )}
      </div>

      <div className="panel">
        <p className="panel-title">Batch (CSV upload)</p>
        <label>CSV file (columns: content_id, source_url)</label>
        <input type="file" accept=".csv" onChange={(e) => setBatchFile(e.target.files?.[0] || null)} />
        <label>Aspect ratios (leave all unchecked to use every configured ratio)</label>
        <RatioCheckboxes selected={selectedBatchRatios} setSelected={setSelectedBatchRatios} />
        <button className="ghost" onClick={handleBatchSubmit}>Submit batch</button>
        {batchMsg && (
          <div className="probe-result">
            <span className={batchMsg.ok ? '' : 'err-text'} style={batchMsg.ok ? { color: 'var(--accent)' } : {}}>
              {batchMsg.text}
            </span>
          </div>
        )}
      </div>

      <div className="panel">
        <p className="panel-title">Add a new aspect ratio</p>
        <div className="row">
          <div>
            <label>Name</label>
            <input type="text" value={newRatioName} onChange={(e) => setNewRatioName(e.target.value)} placeholder="9x16" />
          </div>
          <div>
            <label>Width (px)</label>
            <input type="number" value={newRatioWidth} onChange={(e) => setNewRatioWidth(e.target.value)} placeholder="1080" />
          </div>
          <div>
            <label>Height (px)</label>
            <input type="number" value={newRatioHeight} onChange={(e) => setNewRatioHeight(e.target.value)} placeholder="1920" />
          </div>
        </div>
        <button className="ghost" onClick={handleAddRatio}>Add ratio</button>
        {addRatioMsg && (
          <div className="probe-result">
            <span className={addRatioMsg.ok ? '' : 'err-text'} style={addRatioMsg.ok ? { color: 'var(--accent)' } : {}}>
              {addRatioMsg.text}
            </span>
          </div>
        )}
      </div>

      <div className="panel">
        <p className="panel-title">Jobs</p>
        <div className="jobs-list">
          {jobs.length === 0
            ? <div className="empty">No jobs yet.</div>
            : jobs.map((job) => <ThumbJobCard key={job.id} job={job} onRemove={handleRemove} />)}
        </div>
      </div>
    </section>
  )
}
