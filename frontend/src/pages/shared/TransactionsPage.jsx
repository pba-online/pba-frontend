import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import ConferenceFilter from '../../components/ConferenceFilter'
import { unwrapList } from '../../utils/helpers'

const FINAL_STATUSES = ['approved', 'declined', 'rejected_by_admin']
const TRADE_TABS = [
  { id: 'received', label: 'Received proposals' },
  { id: 'sent', label: 'Sent proposals' },
  { id: 'history', label: 'History' },
]

function tradeStatusLabel(status) {
  return {
    pending: 'Awaiting team response',
    pending_admin_approval: 'Pending Admin Approval',
    approved: 'Approved',
    declined: 'Declined',
    rejected_by_admin: 'Rejected by Admin',
  }[status] || status || 'Unknown'
}

function tradeAssets(trade) {
  return [
    ...(trade.players || []).map((player) => ({
      id: `player-${player.id}`,
      label: player.name || `Player ${player.id}`,
      type: 'Player',
      from_team_id: player.from_team_id,
      from_team: player.from_team,
      to_team_id: player.to_team_id,
      to_team: player.to_team,
    })),
    ...(trade.draft_picks || []).map((pick) => ({
      id: `pick-${pick.id}`,
      label: pick.label || `Pick ${pick.id}`,
      type: 'Draft pick',
      from_team_id: pick.from_team_id,
      from_team: pick.from_team,
      to_team_id: pick.to_team_id,
      to_team: pick.to_team,
    })),
  ]
}

function TradeProposalCard({ trade, teamId, canReview, onReview, reviewingTradeId }) {
  const ownReview = (trade.teams || []).find((team) => Number(team.id) === Number(teamId))
  const assets = tradeAssets(trade)
  const offered = assets.filter((asset) => Number(asset.from_team_id) === Number(teamId))
  const received = assets.filter((asset) => Number(asset.to_team_id) === Number(teamId))

  function renderAssets(title, rows) {
    return (
      <div className="trade-proposal-assets">
        <h4>{title}</h4>
        {rows.length ? rows.map((asset) => (
          <div className="trade-review-asset" key={`${title}-${asset.id}`}>
            <span><small>{asset.type}</small>{asset.label}</span>
            <span>{asset.from_team || '—'} <strong>→</strong> {asset.to_team || '—'}</span>
          </div>
        )) : <p className="muted">No assets.</p>}
      </div>
    )
  }

  return (
    <article className="trade-review-card" id={`trade-${trade.id}`}>
      <div className="trade-review-card-heading">
        <div>
          <h3>Proposal #{trade.id}</h3>
          <p>{(trade.teams || []).map((team) => team.name).filter(Boolean).join(' · ')}</p>
        </div>
        <span className={`trade-status-pill ${trade.status}`}>{tradeStatusLabel(trade.status)}</span>
      </div>
      {trade.description ? <p className="trade-review-description">{trade.description}</p> : null}
      <p className="trade-proposal-date">
        Sent {trade.created_at ? new Date(trade.created_at).toLocaleString() : '—'}
        {trade.created_by ? ` by ${trade.created_by}` : ''}
      </p>
      <div className="trade-proposal-exchange">
        {renderAssets('Your team offers', offered)}
        {renderAssets('Your team receives', received)}
      </div>
      <div className="trade-team-approval-list">
        {(trade.teams || []).map((team) => (
          <span key={team.id} className={`trade-team-approval ${team.review_status}`}>
            {team.name}: {team.review_status}
          </span>
        ))}
      </div>
      {trade.admin_reason ? <p className="trade-review-description">Admin reason: {trade.admin_reason}</p> : null}
      {canReview && ownReview?.review_status === 'pending' ? (
        <div className="trade-review-actions">
          <span>Review this trade proposal.</span>
          <div>
            <button type="button" className="btn btn-ghost" onClick={() => onReview(trade, 'rejected')} disabled={reviewingTradeId === trade.id}>Decline</button>
            <button type="button" className="btn btn-danger" onClick={() => onReview(trade, 'accepted')} disabled={reviewingTradeId === trade.id}>{reviewingTradeId === trade.id ? 'Saving…' : 'Accept'}</button>
          </div>
        </div>
      ) : null}
    </article>
  )
}

export default function TransactionsPage({
  title = 'Transactions',
  highlightTeamId = null,
  isAdmin = false,
  teamReviewTeamId = null,
}) {
  const location = useLocation()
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
  const [teamTradeTab, setTeamTradeTab] = useState('received')
  const [approvalWarningOverrides, setApprovalWarningOverrides] = useState({})

  useEffect(() => {
    setLoading(true)
    setError('')
    const params = {}
    if (conferenceId) params.conference_id = conferenceId
    api
      .get('/transactions', { params })
      .then((response) => setRows(unwrapList(response.data)))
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
      .then((response) => setPendingTrades(unwrapList(response.data)))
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
      .then((response) => setTeamTrades(unwrapList(response.data)))
      .catch(() => {
        setTeamTradesError('Unable to load trade proposals for your team')
        setTeamTrades([])
      })
      .finally(() => setTeamTradesLoading(false))
  }, [teamReviewTeamId])

  const teamTradesByTab = useMemo(() => {
    const ownTeamId = Number(teamReviewTeamId)
    return {
      received: teamTrades.filter((trade) =>
        !FINAL_STATUSES.includes(trade.status) &&
        Number(trade.created_by_team_id) !== ownTeamId
      ),
      sent: teamTrades.filter((trade) =>
        !FINAL_STATUSES.includes(trade.status) &&
        Number(trade.created_by_team_id) === ownTeamId
      ),
      history: teamTrades.filter((trade) => FINAL_STATUSES.includes(trade.status)),
    }
  }, [teamTrades, teamReviewTeamId])

  useEffect(() => {
    const tradeId = new URLSearchParams(location.search).get('trade')
    if (!tradeId || teamTradesLoading) return
    const trade = teamTrades.find((item) => String(item.id) === tradeId)
    if (!trade) return
    const ownTeamId = Number(teamReviewTeamId)
    const targetTab = FINAL_STATUSES.includes(trade.status)
      ? 'history'
      : Number(trade.created_by_team_id) === ownTeamId ? 'sent' : 'received'
    if (teamTradeTab !== targetTab) {
      setTeamTradeTab(targetTab)
      return
    }
    window.setTimeout(() => document.getElementById(`trade-${tradeId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0)
  }, [location.search, teamTrades, teamTradesLoading, teamReviewTeamId, teamTradeTab])

  async function reviewTrade(trade, decision) {
    setReviewingTradeId(trade.id)
    setPendingError('')
    try {
      if (decision === 'approve') {
        const warnings = approvalWarningOverrides[trade.id] ?? trade.approval_warnings ?? []
        const override = warnings.length > 0
        if (override && !window.confirm(`${warnings.join('\n')}\n\nOverride these warnings and approve the trade?`)) return
        await api.post(`/trades/${trade.id}/approve`, { override })
      } else {
        if (!window.confirm(`Reject trade proposal #${trade.id}?`)) return
        const reason = window.prompt('Optional reason for rejection:', '')
        if (reason === null) return
        await api.post(`/trades/${trade.id}/decline`, { reason: reason.trim() || null })
      }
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
      const warnings = reviewError.response?.data?.warnings
      if (Array.isArray(warnings)) {
        setApprovalWarningOverrides((current) => ({ ...current, [trade.id]: warnings }))
      }
      setPendingError(
        reviewError.response?.data?.message ||
          (decision === 'approve'
            ? 'Trade could not be approved. Refresh and try again.'
            : 'Trade could not be rejected. Refresh and try again.')
      )
    } finally {
      setReviewingTradeId(null)
    }
  }

  async function reviewTeamTrade(trade, decision) {
    const action = decision === 'accepted' ? 'accept' : 'decline'
    if (!window.confirm(`${action === 'accept' ? 'Accept' : 'Decline'} trade proposal #${trade.id}?`)) return
    setReviewingTradeId(trade.id)
    setTeamTradesError('')
    try {
      const { data } = await api.post(`/team/trades/${trade.id}/review`, { decision })
      setTeamTrades((current) => current.map((item) => item.id === trade.id ? data.trade : item))
      if (decision === 'rejected') setTeamTradeTab('history')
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
      return tx.players.map((player) => player.name || `${player.first_name || ''} ${player.last_name || ''}`.trim()).join(', ')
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
              <h2>Trade proposals</h2>
              <p>Review incoming offers, track your sent proposals, and see completed decisions.</p>
            </div>
          </div>
          <div className="toggle-group trade-tabs" role="tablist" aria-label="Trade proposal sections">
            {TRADE_TABS.map((tab) => (
              <button
                type="button"
                role="tab"
                aria-selected={teamTradeTab === tab.id}
                className={teamTradeTab === tab.id ? 'active' : ''}
                key={tab.id}
                onClick={() => setTeamTradeTab(tab.id)}
              >
                {tab.label} ({teamTradesByTab[tab.id].length})
              </button>
            ))}
          </div>
          {teamTradesError ? <div className="error-banner">{teamTradesError}</div> : null}
          {teamTradesLoading ? <div className="loading">Loading trade proposals…</div> : (
            teamTradesByTab[teamTradeTab].length === 0 ? (
              <div className="empty-state">No {TRADE_TABS.find((tab) => tab.id === teamTradeTab)?.label.toLowerCase()}.</div>
            ) : (
              <div className="trade-review-list">
                {teamTradesByTab[teamTradeTab].map((trade) => (
                  <TradeProposalCard
                    key={trade.id}
                    trade={trade}
                    teamId={teamReviewTeamId}
                    canReview={teamTradeTab === 'received' && trade.status === 'pending'}
                    onReview={reviewTeamTrade}
                    reviewingTradeId={reviewingTradeId}
                  />
                ))}
              </div>
            )
          )}
        </section>
      ) : null}
      {isAdmin ? (
        <section className="panel trade-review-panel">
          <div className="trade-review-heading">
            <div>
              <h2>Trade approvals</h2>
              <p>Every participating team accepted. Review rule warnings before final approval.</p>
            </div>
            {!pendingLoading ? <span className="trade-team-count">{pendingTrades.length} pending</span> : null}
          </div>
          {pendingError ? <div className="error-banner">{pendingError}</div> : null}
          {pendingLoading ? <div className="loading">Loading trade proposals…</div> : pendingTrades.length === 0 ? (
            <div className="empty-state">No trades pending admin approval.</div>
          ) : (
            <div className="trade-review-list">
              {pendingTrades.map((trade) => {
                const warnings = approvalWarningOverrides[trade.id] ?? trade.approval_warnings ?? []
                return (
                  <article className="trade-review-card" key={trade.id}>
                    <div className="trade-review-card-heading">
                      <div>
                        <h3>Proposal #{trade.id}</h3>
                        <p>{(trade.teams || []).map((team) => team.name).filter(Boolean).join(' · ')}</p>
                      </div>
                      <span className="trade-status-pill pending_admin_approval">Pending Admin Approval</span>
                    </div>
                    <p className="trade-proposal-date">Sent {trade.created_at ? new Date(trade.created_at).toLocaleString() : '—'}</p>
                    {trade.description ? <p className="trade-review-description">{trade.description}</p> : null}
                    <div className="trade-team-approval-list">
                      {(trade.teams || []).map((team) => (
                        <span key={team.id} className={`trade-team-approval ${team.review_status}`}>{team.name}: {team.review_status}</span>
                      ))}
                    </div>
                    <div className="trade-review-assets">
                      {tradeAssets(trade).map((asset) => (
                        <div className="trade-review-asset" key={asset.id}>
                          <span><small>{asset.type}</small>{asset.label}</span>
                          <span>{asset.from_team || '—'} <strong>→</strong> {asset.to_team || '—'}</span>
                        </div>
                      ))}
                    </div>
                    {warnings.length ? (
                      <div className="trade-approval-warnings">
                        <strong>Approval warnings</strong>
                        <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
                      </div>
                    ) : <p className="muted">No roster or salary rule warnings.</p>}
                    <div className="trade-review-actions">
                      <span>{trade.created_by ? `Submitted by ${trade.created_by}` : ''}</span>
                      <div>
                        <button type="button" className="btn btn-ghost" onClick={() => reviewTrade(trade, 'decline')} disabled={reviewingTradeId === trade.id}>Reject</button>
                        <button type="button" className="btn btn-danger" onClick={() => reviewTrade(trade, 'approve')} disabled={reviewingTradeId === trade.id}>
                          {reviewingTradeId === trade.id ? 'Saving…' : warnings.length ? 'Override and approve' : 'Approve trade'}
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
        {loading ? <div className="loading">Loading…</div> : rows.length === 0 ? (
          <div className="empty-state">No data</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Type</th><th>Players</th><th>From</th><th>To</th><th>Notes</th></tr></thead>
              <tbody>
                {rows.map((tx) => {
                  const highlight = highlightTeamId != null &&
                    (tx.from_team_id === highlightTeamId || tx.to_team_id === highlightTeamId ||
                      tx.from_team?.id === highlightTeamId || tx.to_team?.id === highlightTeamId)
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
