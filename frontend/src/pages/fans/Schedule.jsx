import { useEffect, useMemo, useState } from 'react'
import api from '../../api/client'
import GameDetailsModal from '../../components/GameDetailsModal'
import PageHeader from '../../components/PageHeader'
import ScheduleCalendar from '../../components/ScheduleCalendar'
import { ScheduleLegend, ScheduleMatchup } from '../../components/ScheduleMatchup'
import { formatTime12, getSeasonCalendarDate, unwrapList } from '../../utils/helpers'

export default function FansSchedule() {
  const [games, setGames] = useState([])
  const [teams, setTeams] = useState([])
  const [currentSeason, setCurrentSeason] = useState(null)
  const [view, setView] = useState('calendar')
  const [teamId, setTeamId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [selectedGame, setSelectedGame] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.get('/games'), api.get('/teams'), api.get('/seasons')])
      .then(([gamesResponse, teamsResponse, seasonsResponse]) => {
        if (!active) return
        setGames(unwrapList(gamesResponse.data))
        setTeams(unwrapList(teamsResponse.data))
        setCurrentSeason(unwrapList(seasonsResponse.data).find((season) => season.status === 'active' || season.is_current) || null)
      })
      .catch(() => {
        if (active) setError('Unable to load the league schedule.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const filteredGames = useMemo(() => games
    .filter((game) => {
      const date = game.date || game.game_date?.slice(0, 10) || ''
      const hasTeam = !teamId ||
        Number(game.home_team_id) === Number(teamId) ||
        Number(game.away_team_id) === Number(teamId)
      return hasTeam && (!startDate || date >= startDate) && (!endDate || date <= endDate)
    })
    .sort((left, right) => String(left.game_date || left.date).localeCompare(String(right.game_date || right.date))),
  [games, teamId, startDate, endDate])

  return (
    <div>
      <PageHeader title="Schedule" subtitle="Confirmed league games, venues, and tip-off times." />
      {error ? <div className="error-banner">{error}</div> : null}
      <div className="schedule-controls panel">
        <label>
          Team
          <select value={teamId} onChange={(event) => setTeamId(event.target.value)}>
            <option value="">All teams</option>
            {teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
          </select>
        </label>
        <label>
          From
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label>
          To
          <input type="date" min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
        <div className="toggle-group" aria-label="Schedule view">
          <button type="button" className={view === 'calendar' ? 'active' : ''} onClick={() => setView('calendar')}>Calendar</button>
          <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}>List</button>
        </div>
      </div>
      {loading ? <div className="loading">Loading schedule…</div> : view === 'calendar' ? (
        <ScheduleCalendar
          games={filteredGames}
          initialDate={getSeasonCalendarDate(currentSeason, filteredGames)}
          onGameClick={setSelectedGame}
        />
      ) : (
        <>
        <ScheduleLegend />
        <div className="panel">
          {filteredGames.length === 0 ? <div className="empty-state">No games match these filters.</div> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Date</th><th>Time</th><th>Matchup</th><th>Arena</th><th>Status</th></tr></thead>
                <tbody>
                  {filteredGames.map((game) => (
                    <tr className="clickable" key={game.id} onClick={() => setSelectedGame(game)}>
                      <td>{game.date || game.game_date?.slice(0, 10) || '—'}</td>
                      <td>{formatTime12(game.game_time || game.game_date?.slice(11, 16) || 'TBD')}</td>
                      <td><ScheduleMatchup game={game} /></td>
                      <td>{game.venue?.name || game.venue_name || 'Arena TBD'}</td>
                      <td>{game.status || 'Scheduled'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </>
      )}
      <GameDetailsModal game={selectedGame} onClose={() => setSelectedGame(null)} />
    </div>
  )
}
