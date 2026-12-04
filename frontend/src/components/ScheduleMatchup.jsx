export function ScheduleMatchup({ game }) {
  const home = game.home_team?.name || game.home_team_name || 'Home'
  const away = game.away_team?.name || game.away_team_name || 'Away'

  return (
    <span className="schedule-matchup">
      <span className="schedule-home-team">{home}</span>
      <span className="schedule-matchup-separator">vs</span>
      <span className="schedule-away-team">{away}</span>
    </span>
  )
}

export function ScheduleLegend() {
  return (
    <div className="schedule-legend" aria-label="Schedule color legend">
      <span><i className="schedule-home-swatch" />Blue = Home</span>
      <span><i className="schedule-away-swatch" />Red = Away</span>
    </div>
  )
}
