import { useEffect, useState } from 'react'
import api from '../../api/client'
import GameDetailsModal from '../../components/GameDetailsModal'
import PageHeader from '../../components/PageHeader'
import ScheduleCalendar from '../../components/ScheduleCalendar'
import { useAuth } from '../../context/AuthContext'
import { getSeasonCalendarDate, unwrapList } from '../../utils/helpers'

export default function TeamSchedule() {
  const { user } = useAuth()
  const [games, setGames] = useState([])
  const [currentSeason, setCurrentSeason] = useState(null)
  const [selectedGame, setSelectedGame] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/games', { params: { team_id: user?.team_id } }),
      api.get('/seasons'),
    ])
      .then(([gamesResponse, seasonsResponse]) => {
        if (!active) return
        setGames(unwrapList(gamesResponse.data))
        setCurrentSeason(unwrapList(seasonsResponse.data).find((season) => season.status === 'active' || season.is_current) || null)
      })
      .catch(() => {
        if (active) setError('Unable to load schedule.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [user?.team_id])

  return (
    <div>
      <PageHeader title="Schedule" subtitle="Your team’s games, opponents, tip-off times, and arenas." />
      {error ? <div className="error-banner">{error}</div> : null}
      {loading ? <div className="loading">Loading schedule…</div> : (
        <ScheduleCalendar
          games={games}
          teamId={user?.team_id}
          initialDate={getSeasonCalendarDate(currentSeason, games)}
          onGameClick={setSelectedGame}
        />
      )}
      <GameDetailsModal game={selectedGame} onClose={() => setSelectedGame(null)} />
    </div>
  )
}
