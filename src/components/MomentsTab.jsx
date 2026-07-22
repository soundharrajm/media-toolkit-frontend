import React, { useState, useEffect, useCallback, useRef } from 'react'
import { moments, baseName } from '../api.js'

function MomentJobCard({ job }) {
  const [momentList, setMomentList] = useState(null)
  const pct = job.progress || 0

  useEffect(() => {
    if (job.status === 'done' && job.moments_count) {
      moments.jobMoments(job.id).then((data) => setMomentList(data.moments || [])).catch(() => {})
    }
  }, [job.status, job.moments_count, job.id])

  return (
    <div className="job-card">
      <div className="job-head">
        <span className="job-id">{job.id.slice(0, 8)} &middot; {baseName(job.source_url)}</span>
        <span className={`status-badge status-${job.status}`}>{job.status}</span>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
      <div className="job-meta">
        <span>{job.stage || ''}</span>
        {job.moments_count != null && <span> &middot; <b>{job.moments_count}</b> moments</span>}
      </div>
      {job.status === 'failed' && job.error && <div className="err-text">{job.error}</div>}

      {momentList && (
        <div className="moment-list">
          {momentList.map((m, i) => {
            const n = i + 1
            return (
              <div className="moment-item" key={n}>
                <img
                  src={moments.thumbnailUrl(job.id, n)}
                  alt={`moment ${n}`}
                  onError={(e) => { e.target.style.display = 'none' }}
                />
                <div className="mi-meta">
                  <b>#{n}</b> {m.label || m.category || ''} &middot; {m.start != null ? `${m.start.toFixed(1)}s` : ''}
                  <div>
                    <a href={moments.clipUrl(job.id, n)} target="_blank" rel="noreferrer">clip</a>
                    <a href={moments.clip9x16Url(job.id, n)} target="_blank" rel="noreferrer">9:16 clip</a>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {job.has_highlights && (
        <div className="job-actions">
          <a href={moments.highlightsUrl(job.id)} target="_blank" rel="noreferrer">
            <button className="small">Download highlights reel</button>
          </a>
        </div>
      )}
    </div>
  )
}

export default function MomentsTab() {
  const [sourceUrl, setSourceUrl] = useState('')
  const [description, setDescription] = useState('')
  const [submitMsg, setSubmitMsg] = useState(null)
  const [jobs, setJobs] = useState([])
  const pollRef = useRef(null)

  const refreshJobs = useCallback(async () => {
    try {
      const data = await moments.jobs()
      setJobs(data.jobs || [])
    } catch {
      // backend unreachable
    }
  }, [])

  useEffect(() => {
    refreshJobs()
    pollRef.current = setInterval(refreshJobs, 3500)
    return () => clearInterval(pollRef.current)
  }, [refreshJobs])

  async function handleSubmit() {
    if (!sourceUrl.trim() || !description.trim()) { alert('source_url and description are required'); return }
    try {
      const data = await moments.submit({ source_url: sourceUrl.trim(), description: description.trim() })
      setSubmitMsg({ ok: true, text: `Job ${data.job_id} queued.` })
      refreshJobs()
    } catch (e) {
      setSubmitMsg({ ok: false, text: e.message })
    }
  }

  return (
    <section>
      <div className="panel">
        <p className="panel-title">Source</p>
        <label>Source URL / path</label>
        <input type="text" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="gs://bucket/match.mp4" />
        <label>Description (what to find)</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="find all wickets and boundaries" />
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
        <p className="panel-title">Jobs</p>
        <div className="jobs-list">
          {jobs.length === 0
            ? <div className="empty">No jobs yet.</div>
            : jobs.map((job) => <MomentJobCard key={job.id} job={job} />)}
        </div>
      </div>
    </section>
  )
}
