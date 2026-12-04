import { useMemo, useState } from 'react'
import { ScheduleLegend, ScheduleMatchup } from './ScheduleMatchup'
import { formatTime12 } from '../utils/helpers'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function monthForDate(dateValue) {
  const [year, month] = String(dateValue || '').slice(0, 10).split('-').map(Number)
  return year && month ? new Date(year, month - 1, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1)
}

export default function ScheduleCalendar({ games, onGameClick, teamId = null, emptyLabel = 'No games scheduled.', initialDate = '' }) {
  const [monthOverride, setMonthOverride] = useState(null)
  const month = monthOverride || monthForDate(initialDate)

  const { cells, gamesByDate } = useMemo(() => {
    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    const items = Array(firstDay).fill(null)
    for (let day = 1; day <= daysInMonth; day++) items.push(day)
    const grouped = {}
    games.forEach((game) => {
      const date = game.date || game.game_date?.slice(0, 10)
      if (!date) return
      if (!grouped[date]) grouped[date] = []
      grouped[date].push(game)
    })
    return { cells: items, gamesByDate: grouped }
  }, [games, month])

  function moveMonth(amount) {
    setMonthOverride((current) => {
      const base = current || monthForDate(initialDate)
      return new Date(base.getFullYear(), base.getMonth() + amount, 1)
    })
  }

  return (
    <section className="schedule-calendar" aria-label="Game calendar">
      <div className="schedule-calendar-toolbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveMonth(-1)} aria-label="Previous month">‹</button>
        <h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveMonth(1)} aria-label="Next month">›</button>
      </div>
      <ScheduleLegend />
      <div className="schedule-calendar-grid">
        {WEEKDAYS.map((day) => <div className="schedule-weekday" key={day}>{day}</div>)}
        {cells.map((day, index) => {
          if (!day) return <div className="schedule-day-cell is-empty" key={`empty-${index}`} />
          const date = [
            month.getFullYear(),
            String(month.getMonth() + 1).padStart(2, '0'),
            String(day).padStart(2, '0'),
          ].join('-')
          const dayGames = gamesByDate[date] || []
          return (
            <div className="schedule-day-cell" key={date}>
              <span className="schedule-day-number">{day}</span>
              <div className="schedule-day-games">
                {dayGames.map((game) => {
                  const isTeamGame = teamId !== null && teamId !== ''
                  const isHomeGame = Number(game.home_team_id) === Number(teamId)
                  const gameClass = isTeamGame ? (isHomeGame ? 'is-home' : 'is-away') : ''
                  return (
                    <button
                      type="button"
                      className={`schedule-calendar-game ${gameClass}`}
                      key={game.id || `${game.game_date}-${game.home_team_id}-${game.away_team_id}`}
                      onClick={() => onGameClick?.(game)}
                    >
                      <strong>{formatTime12(game.game_time || game.game_date?.slice(11, 16) || 'Time TBD')}</strong>
                      <ScheduleMatchup game={game} />
                      <small>{game.venue?.name || game.venue_name || 'Arena TBD'}</small>
                    </button>
                  )
                })}
                {dayGames.length === 0 ? <span className="schedule-day-empty">—</span> : null}
              </div>
            </div>
          )
        })}
      </div>
      {games.length === 0 ? <div className="empty-state">{emptyLabel}</div> : null}
    </section>
  )
}
