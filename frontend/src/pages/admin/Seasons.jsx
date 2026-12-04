import { useEffect, useState } from 'react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import { unwrapList } from '../../utils/helpers'

const emptyForm = { season_year: '', conference_id: '', is_current: false, start_date: '', end_date: '' }

export default function AdminSeasons() {
  const [seasons, setSeasons] = useState([])
  const [conferences, setConferences] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updatingSeasonId, setUpdatingSeasonId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [editingSeason, setEditingSeason] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [seasonsRes, confRes] = await Promise.all([
        api.get('/seasons'),
        api.get('/conferences'),
      ])
      setSeasons(unwrapList(seasonsRes.data))
      setConferences(unwrapList(confRes.data))
    } catch {
      setError('Unable to load seasons')
      setSeasons([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const conference = conferences.find((item) => item.id === Number(form.conference_id))
      await api.post('/seasons', {
        ...form,
        conference_id: form.conference_id ? Number(form.conference_id) : null,
        conference_season: `${conference?.name || ''} ${form.season_year}`.trim(),
      })
      setForm(emptyForm)
      setSuccess('Season added')
      await load()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add season')
    } finally {
      setSaving(false)
    }
  }

  async function handleCurrentChange(season, isCurrent) {
    setUpdatingSeasonId(season.id)
    setError('')
    setSuccess('')
    try {
      await api.put(`/seasons/${season.id}/current`, { is_current: isCurrent })
      setSeasons((current) => current.map((item) => ({
        ...item,
        is_current: isCurrent ? item.id === season.id : item.id === season.id ? false : item.is_current,
      })))
      setSuccess(isCurrent ? 'Current season updated' : 'Current season cleared')
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update current season')
    } finally {
      setUpdatingSeasonId(null)
    }
  }

  function selectConference(conferenceId, setter, previous) {
    const conference = conferences.find((item) => item.id === Number(conferenceId))
    setter({
      ...previous,
      conference_id: conferenceId,
      start_date: conference?.start_date || '',
      end_date: conference?.end_date || '',
    })
  }

  function openSeasonEditor(season) {
    setEditingSeason(season)
    setEditForm({
      season_year: season.season_year || '',
      conference_id: String(season.conference_id || ''),
      start_date: season.conference?.start_date || '',
      end_date: season.conference?.end_date || '',
    })
    setError('')
  }

  async function handleSeasonUpdate(event) {
    event.preventDefault()
    if (!editingSeason || !editForm) return
    const conference = conferences.find((item) => item.id === Number(editForm.conference_id))
    setSavingEdit(true)
    setError('')
    setSuccess('')
    try {
      await api.put(`/seasons/${editingSeason.id}`, {
        ...editForm,
        conference_id: Number(editForm.conference_id),
        conference_season: `${conference?.name || ''} ${editForm.season_year}`.trim(),
      })
      setEditingSeason(null)
      setEditForm(null)
      setSuccess('Season and conference dates updated.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update season.')
    } finally {
      setSavingEdit(false)
    }
  }

  return (
    <div>
      <PageHeader title="Seasons" subtitle="Manage league seasons and conference type." />
      {error ? <div className="error-banner">{error}</div> : null}
      {success ? <div className="success-banner">{success}</div> : null}

      <div className="panel" style={{ marginBottom: '1.25rem' }}>
        <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: 'var(--blue-dark)' }}>Add Season</h3>
        <form onSubmit={handleSubmit}>
          <div className="filters-row">
            <div className="form-field" style={{ flex: 1, minWidth: 160, marginBottom: 0 }}>
              <label htmlFor="season-year">Season Year</label>
              <input
                id="season-year"
                placeholder="e.g. 2024-2025"
                value={form.season_year}
                onChange={(e) => setForm({ ...form, season_year: e.target.value })}
                required
              />
            </div>
            <div className="form-field" style={{ minWidth: 200, marginBottom: 0 }}>
              <label htmlFor="conference-type">Conference</label>
              <select
                id="conference-type"
                value={form.conference_id}
                onChange={(e) => selectConference(e.target.value, setForm, form)}
                required
              >
                <option value="">Select</option>
                {conferences.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field" style={{ minWidth: 170, marginBottom: 0 }}>
              <label htmlFor="conference-start-date">Conference start</label>
              <input
                id="conference-start-date"
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </div>
            <div className="form-field" style={{ minWidth: 170, marginBottom: 0 }}>
              <label htmlFor="conference-end-date">Conference end</label>
              <input
                id="conference-end-date"
                type="date"
                min={form.start_date || undefined}
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </div>
            <div className="form-field" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <input
                id="is-current"
                type="checkbox"
                checked={form.is_current}
                onChange={(e) => setForm({ ...form, is_current: e.target.checked })}
              />
              <label htmlFor="is-current" style={{ marginBottom: 0 }}>Current season</label>
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Add season'}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        {loading ? (
          <div className="loading">Loading…</div>
        ) : seasons.length === 0 ? (
          <div className="empty-state">No data</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Conference season</th>
                  <th>Season year</th>
                  <th>Conference</th>
                  <th>Start date</th>
                  <th>End date</th>
                  <th>Current</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {seasons.map((s) => (
                  <tr key={s.id}>
                    <td>{s.conference_season}</td>
                    <td>{s.season_year}</td>
                    <td>{conferences.find((conference) => conference.id === s.conference_id)?.name || '—'}</td>
                    <td>{s.conference?.start_date || '—'}</td>
                    <td>{s.conference?.end_date || '—'}</td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Set ${s.conference_season || s.season_year} as current season`}
                        checked={Boolean(s.is_current)}
                        disabled={updatingSeasonId !== null}
                        onChange={(event) => handleCurrentChange(s, event.target.checked)}
                      />
                    </td>
                    <td>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openSeasonEditor(s)}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editingSeason && editForm ? (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !savingEdit) {
              setEditingSeason(null)
              setEditForm(null)
            }
          }}
          role="presentation"
        >
          <section
            className="team-editor-modal panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Edit ${editingSeason.season_year}`}
            onClick={(event) => event.stopPropagation()}
          >
            <h2>Edit Season</h2>
            {error ? <div className="error-banner">{error}</div> : null}
            <form onSubmit={handleSeasonUpdate}>
              <div className="team-editor-grid">
                <label>
                  Season year
                  <input
                    value={editForm.season_year}
                    onChange={(event) => setEditForm({ ...editForm, season_year: event.target.value })}
                    maxLength="20"
                    required
                  />
                </label>
                <label>
                  Conference
                  <select
                    value={editForm.conference_id}
                    onChange={(event) => selectConference(event.target.value, setEditForm, editForm)}
                    required
                  >
                    <option value="">Select</option>
                    {conferences.map((conference) => (
                      <option key={conference.id} value={conference.id}>{conference.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Conference start
                  <input
                    type="date"
                    value={editForm.start_date}
                    onChange={(event) => setEditForm({ ...editForm, start_date: event.target.value })}
                  />
                </label>
                <label>
                  Conference end
                  <input
                    type="date"
                    min={editForm.start_date || undefined}
                    value={editForm.end_date}
                    onChange={(event) => setEditForm({ ...editForm, end_date: event.target.value })}
                  />
                </label>
              </div>
              <p className="muted">Conference dates are shared by every season linked to this conference.</p>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => { setEditingSeason(null); setEditForm(null) }} disabled={savingEdit}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  )
}