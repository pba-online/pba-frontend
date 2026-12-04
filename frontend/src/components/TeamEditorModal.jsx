import { useEffect, useState } from 'react'
import api from '../api/client'
import { unwrapList } from '../utils/helpers'

function getInitialForm(team) {
  return {
    name: team.name || team.team_name || '',
    abbreviation: team.abbreviation || '',
    city: team.city || '',
    division_id: team.division_id || '',
    owner_name: team.owner_name || '',
    company: team.company || '',
    arena: team.arena || team.homecourt || '',
    capacity: team.capacity ?? '',
  }
}

export default function TeamEditorModal({ team, onClose, onSaved }) {
  const [form, setForm] = useState(() => getInitialForm(team))
  const [divisions, setDivisions] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/divisions')
      .then(({ data }) => setDivisions(unwrapList(data)))
      .catch(() => setError('Unable to load divisions.'))
  }, [])

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data } = await api.put(`/teams/${team.id}`, {
        ...form,
        division_id: form.division_id ? Number(form.division_id) : null,
        capacity: form.capacity === '' ? null : Number(form.capacity),
      })
      onSaved(data.team)
    } catch (saveError) {
      setError(saveError.response?.data?.message || 'Unable to save team information.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      role="presentation"
    >
      <section
        className="team-editor-modal panel"
        role="dialog"
        aria-modal="true"
        aria-label={`Edit ${form.name}`}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="player-card-close" aria-label="Close" onClick={onClose}>×</button>
        <h2>Edit Team Information</h2>
        {error ? <div className="error-banner">{error}</div> : null}
        <form onSubmit={submit}>
          <div className="team-editor-grid">
            <label>Team name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength="255" required /></label>
            <label>Team company<input value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} maxLength="255" /></label>
            <label>Team owner<input value={form.owner_name} onChange={(event) => setForm({ ...form, owner_name: event.target.value })} maxLength="255" /></label>
            <label>Division
              <select value={form.division_id} onChange={(event) => setForm({ ...form, division_id: event.target.value })}>
                <option value="">Unassigned</option>
                {divisions.map((division) => <option value={division.id} key={division.id}>{division.name}</option>)}
              </select>
            </label>
            <label>Arena<input value={form.arena} onChange={(event) => setForm({ ...form, arena: event.target.value })} maxLength="255" /></label>
            <label>Capacity<input type="number" min="0" max="100000" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} /></label>
            <label>City<input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} maxLength="255" /></label>
            <label>Abbreviation<input value={form.abbreviation} onChange={(event) => setForm({ ...form, abbreviation: event.target.value })} maxLength="10" /></label>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
