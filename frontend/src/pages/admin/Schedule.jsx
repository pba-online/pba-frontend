import { useEffect, useRef, useState } from 'react'
import api from '../../api/client'
import GameDetailsModal from '../../components/GameDetailsModal'
import GameEditModal from '../../components/GameEditModal'
import PageHeader from '../../components/PageHeader'
import ScheduleCalendar from '../../components/ScheduleCalendar'
import { ScheduleLegend, ScheduleMatchup } from '../../components/ScheduleMatchup'
import {
  formatTime12,
  getSeasonCalendarDate,
  getSeasonDateRange,
  parseScheduleTimes,
  unwrapList,
} from '../../utils/helpers'

const WEEKDAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
]

function dateInputValue(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function parseDateInput(value) {
  const [year, month, day] = String(value || '').split('-').map(Number)
  return year && month && day ? new Date(year, month - 1, day) : null
}

function getDefaultDates(teamCount, startDate = '') {
  const start = parseDateInput(startDate) || new Date()
  if (!startDate) start.setDate(start.getDate() + 7)
  const gamesPerDay = Math.max(1, Math.floor(teamCount / 2))
  const requiredGameDays = Math.max(1, Math.ceil((teamCount * (teamCount - 1)) / gamesPerDay))
  const selectedDays = [1, 3, 5]
  const end = new Date(start)
  let gameDays = 0
  while (gameDays < requiredGameDays) {
    if (selectedDays.includes(end.getDay())) gameDays++
    if (gameDays < requiredGameDays) end.setDate(end.getDate() + 1)
  }
  return { start: dateInputValue(start), end: dateInputValue(end) }
}

function countGameSlots(startDate, endDate, selectedDays, daySettings, excludedDates) {
  const start = parseDateInput(startDate)
  const end = parseDateInput(endDate)
  if (!start || !end) return 0

  let slots = 0
  for (const date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const dateValue = dateInputValue(date)
    if (selectedDays.includes(date.getDay()) && !excludedDates.has(dateValue)) {
      slots += Number(daySettings[date.getDay()]?.games_per_day) || 0
    }
  }
  return slots
}

export default function AdminSchedule() {
  const defaultDates = getDefaultDates(0)
  const [games, setGames] = useState([])
  const [teams, setTeams] = useState([])
  const [currentSeason, setCurrentSeason] = useState(null)
  const [selectedGame, setSelectedGame] = useState(null)
  const [editingGame, setEditingGame] = useState(null)
  const [showSetup, setShowSetup] = useState(false)
  const [startDate, setStartDate] = useState(defaultDates.start)
  const [endDate, setEndDate] = useState(defaultDates.end)
  const [noGameDateInput, setNoGameDateInput] = useState('')
  const [noGameDates, setNoGameDates] = useState([])
  const [selectedDays, setSelectedDays] = useState([1, 3, 5])
  const [daySettings, setDaySettings] = useState({
    1: { games_per_day: 4, times: '7:00 PM, 9:30 PM' },
    3: { games_per_day: 4, times: '7:00 PM, 9:30 PM' },
    5: { games_per_day: 4, times: '7:00 PM, 9:30 PM' },
  })
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deletingGameId, setDeletingGameId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const initializedForTeamCount = useRef(null)
  const expectedGames = teams.length * Math.max(0, teams.length - 1)
  const gamesPerTeam = 2 * Math.max(0, teams.length - 1)

  async function loadSchedule() {
    try {
      const [gamesResponse, teamsResponse, seasonsResponse] = await Promise.all([
        api.get('/games'),
        api.get('/teams'),
        api.get('/seasons'),
      ])
      const loadedTeams = unwrapList(teamsResponse.data)
      const loadedSeason = unwrapList(seasonsResponse.data).find((season) => season.status === 'active' || season.is_current) || null
      setGames(unwrapList(gamesResponse.data))
      setTeams(loadedTeams)
      setCurrentSeason(loadedSeason)
      if (loadedTeams.length >= 2 && initializedForTeamCount.current === null) {
        initializedForTeamCount.current = loadedTeams.length
        const gamesPerDay = Math.floor(loadedTeams.length / 2)
        const seasonRange = getSeasonDateRange(loadedSeason)
        const defaults = getDefaultDates(loadedTeams.length, seasonRange.start)
        const endDate = seasonRange.end && defaults.end > seasonRange.end ? seasonRange.end : defaults.end
        setStartDate(seasonRange.start || defaults.start)
        setDaySettings(Object.fromEntries([1, 3, 5].map((weekday) => [
          weekday,
          { games_per_day: gamesPerDay, times: '7:00 PM, 9:30 PM' },
        ])))
        setEndDate(endDate)
      }
      setError('')
    } catch (loadError) {
      setError(loadError.response?.data?.message || 'Unable to load schedule.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadSchedule() }, [])

  function toggleDay(day) {
    setSelectedDays((current) => current.includes(day)
      ? current.filter((value) => value !== day)
      : [...current, day].sort((a, b) => a - b))
  }

  function addNoGameDate() {
    if (!noGameDateInput) return
    if (noGameDateInput < startDate || noGameDateInput > endDate) {
      setError('Choose a no-game date within the selected schedule range.')
      return
    }
    const excludedDates = new Set([...noGameDates, noGameDateInput])
    setNoGameDates([...excludedDates].sort())
    const expectedGames = teams.length * Math.max(0, teams.length - 1)
    let updatedEnd = parseDateInput(endDate)
    let slots = countGameSlots(startDate, endDate, selectedDays, daySettings, excludedDates)
    const seasonEnd = parseDateInput(getSeasonDateRange(currentSeason).end)

    while (slots < expectedGames && updatedEnd) {
      const nextDate = new Date(updatedEnd)
      nextDate.setDate(nextDate.getDate() + 1)
      if (seasonEnd && nextDate > seasonEnd) break

      const nextDateValue = dateInputValue(nextDate)
      if (selectedDays.includes(nextDate.getDay()) && !excludedDates.has(nextDateValue)) {
        const addedSlots = Number(daySettings[nextDate.getDay()]?.games_per_day) || 0
        if (slots + addedSlots > expectedGames) break
        slots += addedSlots
      }
      updatedEnd = nextDate
    }

    if (updatedEnd && slots === expectedGames) {
      setEndDate(dateInputValue(updatedEnd))
      setError('')
    } else {
      setError(`No-game date added. Adjust the dates or daily game counts to provide exactly ${expectedGames} game slots.`)
    }
    setNoGameDateInput('')
  }

  async function generatePreview(event) {
    event.preventDefault()
    setGenerating(true)
    setError('')
    setSuccess('')
    try {
      const days = selectedDays.map((weekday) => ({
        weekday,
        games_per_day: Number(daySettings[weekday]?.games_per_day),
        times: parseScheduleTimes(daySettings[weekday]?.times),
      }))
      const { data } = await api.post('/games/preview', {
        start_date: startDate,
        end_date: endDate,
        days,
        no_game_dates: noGameDates,
      })
      setPreview(data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to generate a schedule preview.')
    } finally {
      setGenerating(false)
    }
  }

  async function confirmSchedule() {
    if (!preview || !window.confirm(`Confirm ${preview.games.length} games for the current season?`)) return
    setConfirming(true)
    setError('')
    try {
      const gamesToSave = preview.games.map((game) => ({
        home_team_id: game.home_team_id,
        away_team_id: game.away_team_id,
        venue_id: game.venue_id,
        game_date: game.game_date,
      }))
      await api.post('/games/confirm', {
        season_id: preview.season_id,
        season_conference_id: preview.season_conference_id,
        games: gamesToSave,
      })
      setPreview(null)
      setShowSetup(false)
      setSuccess('Schedule confirmed and published.')
      setLoading(true)
      await loadSchedule()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save schedule.')
    } finally {
      setConfirming(false)
    }
  }

  async function deleteGame(game) {
    if (!window.confirm(`Delete the game ${game.home_team?.name || game.home_team_name} vs ${game.away_team?.name || game.away_team_name}?`)) return
    setDeletingGameId(game.id)
    setError('')
    try {
      await api.delete(`/games/${game.id}`)
      setSelectedGame(null)
      setSuccess('Game deleted.')
      setLoading(true)
      await loadSchedule()
    } catch (deleteError) {
      setError(deleteError.response?.data?.message || 'Unable to delete this game.')
    } finally {
      setDeletingGameId(null)
    }
  }

  function saveEditedGame(updatedGame) {
    setGames((current) => current.map((game) => game.id === updatedGame.id ? updatedGame : game))
    setEditingGame(null)
    setSelectedGame(null)
    setSuccess('Game updated.')
    setError('')
  }

  return (
    <div>
      <div className="schedule-page-heading">
        <PageHeader title="Schedule" subtitle="Generate and manage the confirmed league schedule." />
        <button type="button" className="btn btn-primary" onClick={() => { setShowSetup(true); setPreview(null); setError('') }} disabled={loading}>
          Generate Schedule
        </button>
      </div>
      {error ? <div className="error-banner">{error}</div> : null}
      {success ? <div className="success-banner">{success}</div> : null}
      {loading ? <div className="loading">Loading schedule…</div> : (
        <ScheduleCalendar
          games={games}
          initialDate={getSeasonCalendarDate(currentSeason, games)}
          onGameClick={setSelectedGame}
        />
      )}

      {showSetup ? (
        <div className="modal-backdrop" onClick={() => !generating && !confirming && setShowSetup(false)} role="presentation">
          <section className="schedule-setup-modal panel" role="dialog" aria-modal="true" aria-label="Generate schedule" onClick={(event) => event.stopPropagation()}>
            <h2>{preview ? 'Review schedule preview' : 'Set up schedule'}</h2>
            {error ? <div className="error-banner">{error}</div> : null}
            {!preview ? (
              <form onSubmit={generatePreview}>
                <p className="muted">
                  A complete home-and-away round-robin needs {expectedGames} games for {teams.length} teams. Each team plays {gamesPerTeam} games (one home and one away against every other team) and can play at most once per selected date.
                </p>
                <div className="schedule-setup-dates">
                  <label>Start date<input type="date" min={getSeasonDateRange(currentSeason).start || undefined} max={getSeasonDateRange(currentSeason).end || undefined} value={startDate} onChange={(event) => setStartDate(event.target.value)} required /></label>
                  <label>End date<input type="date" min={startDate || getSeasonDateRange(currentSeason).start || undefined} max={getSeasonDateRange(currentSeason).end || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} required /></label>
                </div>
                <fieldset className="schedule-day-settings schedule-no-game-dates">
                  <legend>No-game dates (optional)</legend>
                  <p className="muted">Skip selected dates. They won’t count as game days or use game slots; the end date extends when needed and allowed.</p>
                  <div className="schedule-no-game-date-entry">
                    <label>
                      Date
                      <input
                        type="date"
                        min={startDate || undefined}
                        max={endDate || undefined}
                        value={noGameDateInput}
                        onChange={(event) => setNoGameDateInput(event.target.value)}
                      />
                    </label>
                    <button type="button" className="btn btn-ghost" onClick={addNoGameDate} disabled={!noGameDateInput}>
                      Add date
                    </button>
                  </div>
                  {noGameDates.length > 0 ? (
                    <ul className="schedule-no-game-date-list">
                      {noGameDates.map((date) => (
                        <li key={date}>
                          <span>{date}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setNoGameDates((current) => current.filter((item) => item !== date))}
                            aria-label={`Remove ${date} from no-game dates`}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </fieldset>
                <fieldset className="schedule-day-settings">
                  <legend>Game days and daily setup</legend>
                  {WEEKDAYS.map(({ value, label }) => (
                    <div className="schedule-day-setting" key={value}>
                      <label className="schedule-day-check">
                        <input type="checkbox" checked={selectedDays.includes(value)} onChange={() => toggleDay(value)} />
                        {label}
                      </label>
                      {selectedDays.includes(value) ? (
                        <>
                          <label>Games<input type="number" min="1" max={Math.floor(teams.length / 2)} value={daySettings[value]?.games_per_day ?? Math.floor(teams.length / 2)} onChange={(event) => setDaySettings((current) => ({ ...current, [value]: { ...current[value], games_per_day: event.target.value } }))} required /></label>
                          <label>Tip-off times<input type="text" placeholder="7:00 PM, 9:30 PM" value={daySettings[value]?.times ?? ''} onChange={(event) => setDaySettings((current) => ({ ...current, [value]: { ...current[value], times: event.target.value } }))} required /></label>
                        </>
                      ) : null}
                    </div>
                  ))}
                </fieldset>
                <p className="muted">Set the game count and tip-off times for each selected weekday. Opponents are scheduled twice, with each team hosting once and visiting once.</p>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setShowSetup(false)} disabled={generating}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={generating || selectedDays.length === 0}>{generating ? 'Generating…' : 'Generate preview'}</button>
                </div>
              </form>
            ) : (
              <>
                <p>{preview.games.length} games generated for a full double round-robin. Each team will play {preview.games_per_team} games. This preview has not been published.</p>
                {noGameDates.length > 0 ? <p className="muted">No games scheduled on: {noGameDates.join(', ')}</p> : null}
                <ScheduleLegend />
                <div className="schedule-preview-table table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Date</th><th>Time</th><th>Matchup</th><th>Arena</th></tr></thead>
                    <tbody>
                      {preview.games.map((game, index) => (
                        <tr key={`${game.game_date}-${index}`}>
                          <td>{game.game_date.slice(0, 10)}</td>
                          <td>{formatTime12(game.game_date.slice(11, 16))}</td>
                          <td><ScheduleMatchup game={game} /></td>
                          <td>{game.venue_name || 'Arena TBD'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setShowSetup(false)} disabled={confirming}>Cancel</button>
                  <button type="button" className="btn btn-ghost" onClick={generatePreview} disabled={generating || confirming}>Regenerate</button>
                  <button type="button" className="btn btn-primary" onClick={confirmSchedule} disabled={confirming || generating}>{confirming ? 'Saving…' : 'Confirm schedule'}</button>
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}
      <GameDetailsModal
        game={selectedGame}
        adminActions
        busy={deletingGameId === selectedGame?.id}
        onClose={() => setSelectedGame(null)}
        onEdit={(game) => {
          setSelectedGame(null)
          setEditingGame(game)
        }}
        onDelete={deleteGame}
      />
      {editingGame ? (
        <GameEditModal
          game={editingGame}
          teams={teams}
          onClose={() => setEditingGame(null)}
          onSaved={saveEditedGame}
        />
      ) : null}
    </div>
  )
}
