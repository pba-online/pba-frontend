import { useEffect, useState } from 'react'
import api, { getApiErrorMessage } from '../../api/client'
import PageHeader from '../../components/PageHeader'
import { unwrapList } from '../../utils/helpers'

const CONFERENCE_NAMES = ['All-Filipino Cup', "Commissioner's Cup"]
const emptyConferenceDates = () => CONFERENCE_NAMES.map(() => ({ start_date: '', end_date: '' }))
const emptyForm = () => ({
  season_name: '',
  season_year: '',
  conferences: emptyConferenceDates(),
})

function Status({ status }) {
  return <span className={`season-status-pill ${status}`}>{status}</span>
}

export default function AdminSeasons() {
  const [seasons, setSeasons] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyAction, setBusyAction] = useState('')
  const [editingConferenceId, setEditingConferenceId] = useState(null)
  const [conferenceDateDraft, setConferenceDateDraft] = useState({ start_date: '', end_date: '' })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function load() {
    setError('')
    try {
      const { data } = await api.get('/seasons')
      setSeasons(unwrapList(data))
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, 'Unable to load seasons'))
      setSeasons([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function updateConferenceDate(index, field, value) {
    setForm((current) => ({
      ...current,
      conferences: current.conferences.map((conference, conferenceIndex) => (
        conferenceIndex === index
          ? { ...conference, [field]: value }
          : conference
      )),
    }))
  }

  function startEditingConferenceDates(conference) {
    setEditingConferenceId(conference.id)
    setConferenceDateDraft({
      start_date: conference.start_date || '',
      end_date: conference.end_date || '',
    })
    setError('')
    setSuccess('')
  }

  async function saveConferenceDates(conference) {
    setBusyAction(`conference-dates-${conference.id}`)
    setError('')
    setSuccess('')
    try {
      await api.put(`/season-conferences/${conference.id}/dates`, {
        start_date: conferenceDateDraft.start_date || null,
        end_date: conferenceDateDraft.end_date || null,
      })
      setEditingConferenceId(null)
      setSuccess(`${conference.name} dates updated.`)
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to update conference dates'))
    } finally {
      setBusyAction('')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await api.post('/seasons', form)
      setForm(emptyForm())
      setSuccess('Season and both conferences added.')
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Failed to add season'))
    } finally {
      setSaving(false)
    }
  }

  async function runAction(key, endpoint, successMessage, confirmMessage = '') {
    if (confirmMessage && !window.confirm(confirmMessage)) return
    setBusyAction(key)
    setError('')
    setSuccess('')
    try {
      await api.post(endpoint)
      setSuccess(successMessage)
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to update season status'))
    } finally {
      setBusyAction('')
    }
  }

  const hasActiveSeason = seasons.some((season) => season.status === 'active')
  const showLoadError = !loading && seasons.length === 0 && Boolean(error)

  return (
    <div>
      <PageHeader title="Seasons" subtitle="Manage league seasons and conference type." />
      {error && !showLoadError ? <div className="error-banner">{error}</div> : null}
      {success ? <div className="success-banner">{success}</div> : null}

      <div className="panel" style={{ marginBottom: '1.25rem' }}>
        <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: 'var(--blue-dark)' }}>Add Season</h3>
        <form onSubmit={handleSubmit}>
          <div className="filters-row" style={{ alignItems: 'flex-end' }}>
            <div className="form-field" style={{ flex: 1, minWidth: 180, marginBottom: 0 }}>
              <label htmlFor="season-name">Season name</label>
              <input
                id="season-name"
                placeholder="e.g. PBA Season"
                value={form.season_name}
                onChange={(event) => setForm({ ...form, season_name: event.target.value })}
                required
              />
            </div>
            <div className="form-field" style={{ flex: 1, minWidth: 180, marginBottom: 0 }}>
              <label htmlFor="season-year">Season year</label>
              <input
                id="season-year"
                placeholder="e.g. 2026-2027"
                value={form.season_year}
                onChange={(event) => setForm({ ...form, season_year: event.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Add season'}
            </button>
          </div>

          <div className="season-date-grid">
            {CONFERENCE_NAMES.map((name, index) => (
              <fieldset className="season-date-fieldset" key={name}>
                <legend>{name}</legend>
                <div className="season-date-inputs">
                  <label>
                    Start date
                    <input
                      type="date"
                      value={form.conferences[index].start_date}
                      onChange={(event) => updateConferenceDate(index, 'start_date', event.target.value)}
                    />
                  </label>
                  <label>
                    End date
                    <input
                      type="date"
                      min={form.conferences[index].start_date || undefined}
                      value={form.conferences[index].end_date}
                      onChange={(event) => updateConferenceDate(index, 'end_date', event.target.value)}
                    />
                  </label>
                </div>
              </fieldset>
            ))}
          </div>
        </form>
      </div>

      {loading ? (
        <div className="panel"><div className="loading">Loading…</div></div>
      ) : showLoadError ? (
        <div className="panel"><div className="error-banner" role="alert">{error}</div></div>
      ) : seasons.length === 0 ? (
        <div className="panel"><div className="empty-state">No seasons found</div></div>
      ) : (
        <div className="season-list">
          {seasons.map((season) => {
            const conferences = [...(season.conferences || [])]
              .sort((a, b) => a.sort_order - b.sort_order)
            const canEndSeason = conferences.length === 2
              && conferences.every((conference) => conference.status === 'ended')

            return (
              <section className="panel season-card" key={season.id}>
                <div className="season-card-heading">
                  <div>
                    <h2>{season.season_name} <span>{season.season_year}</span></h2>
                    <Status status={season.status} />
                  </div>
                  <div className="season-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyAction !== '' || hasActiveSeason || season.status !== 'upcoming' || editingConferenceId !== null}
                      title={
                        season.status === 'active'
                          ? 'This season is already active.'
                          : season.status === 'ended'
                            ? 'Ended seasons cannot be restarted.'
                            : hasActiveSeason
                              ? 'End the active season first.'
                              : undefined
                      }
                      onClick={() => runAction(
                        `season-start-${season.id}`,
                        `/seasons/${season.id}/start`,
                        'Season started.',
                      )}
                    >
                      {busyAction === `season-start-${season.id}` ? 'Starting…' : 'Start season'}
                    </button>
                    {season.status === 'active' ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busyAction !== '' || !canEndSeason || editingConferenceId !== null}
                        title={!canEndSeason ? 'End both conferences first.' : undefined}
                        onClick={() => runAction(
                          `season-end-${season.id}`,
                          `/seasons/${season.id}/end`,
                          'Season ended. The closing rosters and coaches were copied to the next season.',
                          `End ${season.season_name} ${season.season_year}? This copies the second conference rosters and coaches into the first conference of the next season.`,
                        )}
                      >
                        {busyAction === `season-end-${season.id}` ? 'Ending…' : 'End season'}
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="season-conference-list">
                  {conferences.map((conference) => {
                    const firstConference = conferences.find((item) => item.sort_order === 1)
                    const canStart = season.status === 'active'
                      && conference.status === 'upcoming'
                      && (conference.sort_order === 1 || firstConference?.status === 'ended')
                    return (
                      <div className="season-conference-row" key={conference.id}>
                        <div className="season-conference-info">
                          <h3>{conference.name}</h3>
                          <Status status={conference.status} />
                          {editingConferenceId === conference.id ? (
                            <div className="season-date-inputs">
                              <label>
                                Start date
                                <input
                                  type="date"
                                  max={conferenceDateDraft.end_date || undefined}
                                  value={conferenceDateDraft.start_date}
                                  onChange={(event) => setConferenceDateDraft((current) => ({
                                    ...current,
                                    start_date: event.target.value,
                                  }))}
                                />
                              </label>
                              <label>
                                End date
                                <input
                                  type="date"
                                  min={conferenceDateDraft.start_date || undefined}
                                  value={conferenceDateDraft.end_date}
                                  onChange={(event) => setConferenceDateDraft((current) => ({
                                    ...current,
                                    end_date: event.target.value,
                                  }))}
                                />
                              </label>
                            </div>
                          ) : (
                            <dl>
                              <div><dt>Start</dt><dd>{conference.start_date || '—'}</dd></div>
                              <div><dt>End</dt><dd>{conference.end_date || '—'}</dd></div>
                            </dl>
                          )}
                        </div>
                        <div className="season-actions">
                          {editingConferenceId === conference.id ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busyAction !== ''}
                                onClick={() => saveConferenceDates(conference)}
                              >
                                {busyAction === `conference-dates-${conference.id}` ? 'Saving…' : 'Save dates'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                disabled={busyAction !== ''}
                                onClick={() => setEditingConferenceId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={busyAction !== ''}
                              onClick={() => startEditingConferenceDates(conference)}
                            >
                              Edit dates
                            </button>
                          )}
                          {conference.status !== 'ended' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={!canStart || busyAction !== '' || editingConferenceId !== null}
                              title={!canStart ? 'Start the season first, and end any active conference.' : undefined}
                              onClick={() => runAction(
                                `conference-start-${conference.id}`,
                                `/season-conferences/${conference.id}/start`,
                                `${conference.name} started.`,
                              )}
                            >
                              {busyAction === `conference-start-${conference.id}` ? 'Starting…' : 'Start'}
                            </button>
                          ) : null}
                          {conference.status === 'active' ? (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={busyAction !== '' || editingConferenceId !== null}
                              onClick={() => runAction(
                                `conference-end-${conference.id}`,
                                `/season-conferences/${conference.id}/end`,
                                `${conference.name} ended.`,
                                conference.sort_order === 1
                                  ? `End ${conference.name}? Active rosters and coaches will be copied to ${CONFERENCE_NAMES[1]} in this season.`
                                  : `End ${conference.name}? This marks the conference as ended; roster and coach copying happens when the season ends.`,
                              )}
                            >
                              {busyAction === `conference-end-${conference.id}` ? 'Ending…' : 'End'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
