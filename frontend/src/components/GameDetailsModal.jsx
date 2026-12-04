import { ScheduleMatchup } from './ScheduleMatchup'

export default function GameDetailsModal({ game, onClose, adminActions = false, busy = false, onEdit, onDelete }) {
  if (!game) return null

  const date = game.game_date || game.date || ''
  const venue = game.venue?.name || game.venue_name || 'Arena TBD'

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <section
        className="game-details-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Game details"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="player-card-close" aria-label="Close" onClick={onClose}>×</button>
        <h2><ScheduleMatchup game={game} /></h2>
        <dl>
          <div><dt>Date and time</dt><dd>{date ? new Date(date.replace(' ', 'T')).toLocaleString(undefined, { hour12: true }) : 'TBD'}</dd></div>
          <div><dt>Arena</dt><dd>{venue}</dd></div>
          <div><dt>Status</dt><dd>{game.status || 'Scheduled'}</dd></div>
          {game.result ? <div><dt>Result</dt><dd>{game.result}</dd></div> : null}
        </dl>
        <div className="game-details-actions">
          {adminActions && game.status === 'scheduled' ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => onEdit?.(game)} disabled={busy}>Edit game</button>
              <button type="button" className="btn btn-danger" onClick={() => onDelete?.(game)} disabled={busy}>{busy ? 'Deleting…' : 'Delete game'}</button>
            </>
          ) : null}
          <button type="button" className="btn btn-primary" onClick={onClose}>Close</button>
        </div>
      </section>
    </div>
  )
}
