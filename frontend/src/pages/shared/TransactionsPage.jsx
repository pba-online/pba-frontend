import { useEffect, useState } from 'react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import ConferenceFilter from '../../components/ConferenceFilter'
import { unwrapList } from '../../utils/helpers'

export default function TransactionsPage({
  title = 'Transactions',
  highlightTeamId = null,
  isAdmin = false,
  teamReviewTeamId = null,
}) {
  const [conferenceId, setConferenceId] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingTrades, setPendingTrades] = useState([])
  const [pendingLoading, setPendingLoading] = useState(isAdmin)
  const [pendingError, setPendingError] = useState('')
  const [reviewingTradeId, setReviewingTradeId] = useState(null)
  const [teamTrades, setTeamTrades] = useState([])
  const [teamTradesLoading, setTeamTradesLoading] = useState(Boolean(teamReviewTeamId))
  const [teamTradesError, setTeamTradesError] = useState('')

  useEffect(() => {
    setLoading(true)
    setError('')
    const params = {}
    if (conferenceId) params.conference_id = conferenceId
    api
      .get('/transactions', { params })
      .then((res) => setRows(unwrapList(res.data)))
      .catch(() => {
        setError('Unable to load transactions')
        setRows([])
      })
      .finally(() => setLoading(false))
  }, [conferenceId])

  useEffect(() => {
    if (!isAdmin) return
    api
      .get('/trades/pending')
      .then((res) => setPendingTrades(unwrapList(res.data)))
      .catch(() => {
        setPendingError('Unable to load pending trade proposals')
        setPendingTrades([])
      })
      .finally(() => setPendingLoading(false))
  }, [isAdmin])

  useEffect(() => {
    if (!teamReviewTeamId) return
    api
      .get('/team/trades')
      .then((res) => setTeamTrades(unwrapList(res.data)))
      .catch(() => {
        setTeamTradesError('Unable to load trade proposals for your team')
        setTeamTrades([])
      })
      .finally(() => setTeamTradesLoading(false))
  }, [teamReviewTeamId])

  async function reviewTrade(trade, decision) {
    setReviewingTradeId(trade.id)
    setPendingError('')
    try {
      await api.post(`/trades/${trade.id}/${decision}`)
      setPendingTrades((current) => current.filter((item) => item.id !== trade.id))
      if (decision === 'approve') {
        const params = conferenceId ? { conference_id: conferenceId } : {}
        try {
          const response = await api.get('/transactions', { params })
          setRows(unwrapList(response.data))
        } catch {
          setError('Trade approved, but the transaction list could not be refreshed.')
        }
      }
    } catch (reviewError) {
      setPendingError(
        reviewError.response?.data?.message ||
          (decision === 'approve'
            ? 'Trade could not be approved. Refresh and try again.'
            : 'Trade could not be declined. Refresh and try again.')
      )
    } finally {
      setReviewingTradeId(null)
    }
  }

  async function reviewTeamTrade(trade, decision) {
    setReviewingTradeId(trade.id)
    setTeamTradesError('')
    try {
      const { data } = await api.post(`/team/trades/${trade.id}/review`, { decision })
      if (decision === 'rejected') {
        setTeamTrades((current) => current.filter((item) => item.id !== trade.id))
      } else {
        setTeamTrades((current) =>
          current.map((item) => (item.id === trade.id ? data.trade : item))
        )
      }
    } catch (reviewError) {
      setTeamTradesError(
        reviewError.response?.data?.message || 'Your team response could not be saved. Refresh and try again.'
      )
    } finally {
      setReviewingTradeId(null)
    }
  }

  function playerNames(tx) {
    if (tx.player_names) return tx.player_names
    if (Array.isArray(tx.players)) {
      return tx.players.map((p) => p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim()).join(', ')
    }
    if (tx.player?.name) return tx.player.name
    if (tx.player_name) return tx.player_name
    return '—'
  }

  return (
    <div>
      <PageHeader title={title} subtitle="League moves with player names." />
      {error ? <div className="error-banner">{error}</div> : null}
      {teamReviewTeamId ? (
        <section className="panel trade-review-panel">
          <div className="trade-review-heading">
            <div>
              <h2>Trade proposals for your team</h2>
              <p>Every participating team must accept before an admin can approve a trade.</p>
            </div>
            {!teamTradesLoading ? (
              <span className="trade-team-count">{teamTrades.length} open</span>
            ) : null}
          </div>
          {teamTradesError ? <div className="error-banner">{teamTradesError}</div> : null}
          {teamTradesLoading ? (
            <div className="loading">Loading team proposals…</div>
          ) : teamTrades.length === 0 ? (
            <div className="empty-state">No open trade proposals involve your team.</div>
          ) : (
            <div className="trade-review-list">
              {teamTrades.map((trade) => {
                const ownReview = (trade.teams || []).find(
                  (team) => Number(team.id) === Number(teamReviewTeamId)
                )
                const acceptedCount = (trade.teams || []).filter(
                  (team) => team.review_status === 'accepted'
                ).length
                const assets = [
                  ...(trade.players || []).map((player) => ({
                    id: `player-${player.id}`,
                    label: player.name || `Player ${player.id}`,
                    type: 'Player',
                    from: player.from_team,
                    to: player.to_team,
                  })),
                  ...(trade.draft_picks || []).map((pick) => ({
                    id: `pick-${pick.id}`,
                    label: pick.label || `Pick ${pick.id}`,
                    type: 'Draft pick',
                    from: pick.from_team,
                    to: pick.to_team,
                  })),
                ]
                const allAccepted = acceptedCount === (trade.teams || []).length
                return (
                  <article className="trade-review-card" key={trade.id}>
                    <div className="trade-review-card-heading">
                      <div>
                        <h3>Proposal #{trade.id}</h3>
                        <p>{(trade.teams || []).map((team) => team.name).filter(Boolean).join(' · ')}</p>
                      </div>
                      <span className={allAccepted ? 'trade-status-accepted' : 'trade-status-pending'}>
                        {allAccepted ? 'Awaiting admin approval' : `${acceptedCount}/${trade.teams.length} accepted`}
                      </span>
                    </div>
                    <div className="trade-team-approval-list">
                      {(trade.teams || []).map((team) => (
                        <span key={team.id} className={`trade-team-approval ${team.review_status}`}>
                          {team.name}: {team.review_status}
                        </span>
                      ))}
                    </div>
                    {trade.description ? <p className="trade-review-description">{trade.description}</p> : null}
                    <div className="trade-review-assets">
                      {assets.map((asset) => (
                        <div className="trade-review-asset" key={asset.id}>
                          <span><small>{asset.type}</small>{asset.label}</span>
                          <span>{asset.from || '—'} <strong>→</strong> {asset.to || '—'}</span>
                        </div>
                      ))}
                    </div>
                    {ownReview?.review_status === 'pending' ? (
                      <div className="trade-review-actions">
                        <span>Review this proposal for your team.</span>
                        <div>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => reviewTeamTrade(trade, 'rejected')}
                            disabled={reviewingTradeId === trade.id}
                          >
                            Reject proposal
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => reviewTeamTrade(trade, 'accepted')}
                            disabled={reviewingTradeId === trade.id}
                          >
                            {reviewingTradeId === trade.id ? 'Saving…' : 'Accept proposal'}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </article>
                )
              })}
            </div>
          )}
        </section>
      ) : null}
      {isAdmin ? (
        <section className="panel trade-review-panel">
          <div className="trade-review-heading">
            <div>
              <h2>Team-approved trade proposals</h2>
              <p>Every participating team accepted. Give final approval or decline the proposal.</p>
            </div>
            {!pendingLoading ? (
              <span className="trade-team-count">{pendingTrades.length} pending</span>
            ) : null}
          </div>
          {pendingError ? <div className="error-banner">{pendingError}</div> : null}
          {pendingLoading ? (
            <div className="loading">Loading trade proposals…</div>
          ) : pendingTrades.length === 0 ? (
            <div className="empty-state">No pending trade proposals.</div>
          ) : (
            <div className="trade-review-list">
              {pendingTrades.map((trade) => {
                const assets = [
                  ...(trade.players || []).map((player) => ({
                    id: `player-${player.id}`,
                    label: player.name || `Player ${player.id}`,
                    type: 'Player',
                    from: player.from_team,
                    to: player.to_team,
                  })),
                  ...(trade.draft_picks || []).map((pick) => ({
                    id: `pick-${pick.id}`,
                    label: pick.label || `Pick ${pick.id}`,
                    type: 'Draft pick',
                    from: pick.from_team,
                    to: pick.to_team,
                  })),
                ]
                const acceptedCount = (trade.teams || []).filter(
                  (team) => team.review_status === 'accepted'
                ).length
                return (
                  <article className="trade-review-card" key={trade.id}>
                    <div className="trade-review-card-heading">
                      <div>
                        <h3>Proposal #{trade.id}</h3>
                        <p>{(trade.teams || []).map((team) => team.name).filter(Boolean).join(' · ')}</p>
                      </div>
                      <span className="trade-status-accepted">
                        All {acceptedCount} teams accepted
                      </span>
                    </div>
                    {trade.description ? <p className="trade-review-description">{trade.description}</p> : null}
                    <div className="trade-review-assets">
                      {assets.map((asset) => (
                        <div className="trade-review-asset" key={asset.id}>
                          <span><small>{asset.type}</small>{asset.label}</span>
                          <span>{asset.from || '—'} <strong>→</strong> {asset.to || '—'}</span>
                        </div>
                      ))}
                    </div>
                    <div className="trade-review-actions">
                      <span>
                        Submitted {trade.created_at ? new Date(trade.created_at).toLocaleDateString() : ''}
                        {trade.created_by ? ` by ${trade.created_by}` : ''}
                      </span>
                      <div>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => reviewTrade(trade, 'decline')}
                          disabled={reviewingTradeId === trade.id}
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => reviewTrade(trade, 'approve')}
                          disabled={reviewingTradeId === trade.id}
                        >
                          {reviewingTradeId === trade.id ? 'Saving…' : 'Approve trade'}
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      ) : null}
      <div className="filters-row">
        <ConferenceFilter value={conferenceId} onChange={setConferenceId} />
      </div>
      <div className="panel">
        {loading ? (
          <div className="loading">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">No data</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Players</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((tx) => {
                  const highlight =
                    highlightTeamId != null &&
                    (tx.from_team_id === highlightTeamId ||
                      tx.to_team_id === highlightTeamId ||
                      tx.from_team?.id === highlightTeamId ||
                      tx.to_team?.id === highlightTeamId)
                  return (
                    <tr key={tx.id} className={highlight ? 'highlight' : ''}>
                      <td>{tx.date || tx.transaction_date || tx.created_at || '—'}</td>
                      <td>{tx.type || tx.transaction_type || '—'}</td>
                      <td>{playerNames(tx)}</td>
                      <td>{tx.from_team?.name || tx.from_team_name || '—'}</td>
                      <td>{tx.to_team?.name || tx.to_team_name || '—'}</td>
                      <td>{tx.notes || tx.description || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
