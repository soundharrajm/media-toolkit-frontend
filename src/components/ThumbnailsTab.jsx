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
  const [ratios, setRatios] = useState('')
  const [submitMsg, setSubmitMsg] = useState(null)
  const [batchFile, setBatchFile] = useState(null)
  const [batchRatios, setBatchRatios] = useState('')
  const [batchMsg, setBatchMsg] = useState(null)
  const [jobs, setJobs] = useState([])
  const pollRef = useRef(null)

  const refreshJobs = useCallback(async () => {
    try {
      const data = await thumbnails.jobs()
      setJobs(data.jobs || [])
    } catch {
      // backend unreachable
    }
  }, [])

  useEffect(() => {
    refreshJobs()
    pollRef.current = setInterval(refreshJobs, 2500)
    return () => clearInterval(pollRef.current)
  }, [refreshJobs])

  async function handleSubmit() {
    if (!contentId.trim() || !sourceUrl.trim()) { alert('content_id and source_url are required'); return }
    const body = { content_id: contentId.trim(), source_url: sourceUrl.trim() }
    const parsedRatios = ratios.trim() ? ratios.split(',').map((s) => s.trim()).filter(Boolean) : null
    if (parsedRatios) body.aspect_ratios = parsedRatios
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
    if (batchRatios.trim()) fd.append('aspect_ratios', batchRatios.trim())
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
        <label>Aspect ratios (comma separated &mdash; named preset or name=WxH)</label>
        <input type="text" value={ratios} onChange={(e) => setRatios(e.target.value)} placeholder="16x9, 9x16=1080x1920" />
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
        <label>Aspect ratios (comma separated, optional)</label>
        <input type="text" value={batchRatios} onChange={(e) => setBatchRatios(e.target.value)} placeholder="16x9,2x3" />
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
