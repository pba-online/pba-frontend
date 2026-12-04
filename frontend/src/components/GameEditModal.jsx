import { useState } from 'react'
import api from '../api/client'
import { formatTime12, parseScheduleTimes } from '../utils/helpers'

function getGameDate(game) {
  const value = game.game_date || ''
  return value.slice(0, 10)
}

function getGameTime(game) {
  return formatTime12(game.game_time || game.game_date?.slice(11, 16) || '19:00')
}

export default function GameEditModal({ game, teams, onClose, onSaved }) {
  const [form, setForm] = useState({
    home_team_id: String(game.home_team_id),
    away_team_id: String(game.away_team_id),
    date: getGameDate(game),
    time: getGameTime(game),
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (form.home_team_id === form.away_team_id) {
      setError('Choose different home and away teams.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const times = parseScheduleTimes(form.time)
      if (times.length !== 1) throw new Error('Enter exactly one game time.')
      const { data } = await api.put(`/games/${game.id}`, {
        home_team_id: Number(form.home_team_id),
        away_team_id: Number(form.away_team_id),
        game_date: `${form.date} ${times[0]}:00`,
      })
      onSaved(data.game)
    } catch (saveError) {
      setError(saveError.response?.data?.message || 'Unable to update this game.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose()} role="presentation">
      <section
        className="game-edit-modal panel"
        role="dialog"
        aria-modal="true"
        aria-label="Edit scheduled game"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="player-card-close" aria-label="Close" onClick={onClose}>×</button>
        <h2>Edit Scheduled Game</h2>
        {error ? <div className="error-banner">{error}</div> : null}
        <form onSubmit={submit}>
          <label>
            Home team
            <select value={form.home_team_id} onChange={(event) => setForm({ ...form, home_team_id: event.target.value })}>
              {teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
            </select>
          </label>
          <label>
            Away team
            <select value={form.away_team_id} onChange={(event) => setForm({ ...form, away_team_id: event.target.value })}>
              {teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
            </select>
          </label>
          <label>
            Game date
            <input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required />
          </label>
          <label>
            Game time
            <input type="text" placeholder="7:00 PM" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} required />
          </label>
          <p className="muted">The arena is set automatically from the home team.</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save game'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
