import { useEffect, useMemo, useState } from 'react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import { useAuth } from '../../context/AuthContext'
import { formatMoney, playerPhoto, unwrapList } from '../../utils/helpers'

const TRADE_SLOTS = 5

function playerName(player) {
  return player.name || `${player.first_name || ''} ${player.last_name || ''}`.trim()
}

function playerSalary(player) {
  const salary = player.salary_this_year ?? player.this_year_salary ?? player.current_salary
  if (salary == null || salary === '') return null
  const amount = Number(salary)
  return Number.isFinite(amount) ? Math.round(amount) : null
}

function teamAbbreviation(team) {
  return team?.abbreviation || team?.abbr || team?.name?.slice(0, 3).toUpperCase() || 'TEAM'
}

function pickLabel(pick) {
  return pick.label || `${pick.year || pick.draft_year || ''} Round ${pick.round || pick.round_number || ''}`.trim()
}

function TeamLogo({ team, className = '' }) {
  return (
    <div className={`trade-team-logo ${className}`}>
      {team?.logo_url ? (
        <img
          src={team.logo_url}
          alt=""
          onError={(event) => {
            event.currentTarget.style.display = 'none'
          }}
        />
      ) : null}
      <span>{teamAbbreviation(team)}</span>
    </div>
  )
}

function PlayerPhoto({ player, className = '' }) {
  const initials = playerName(player)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')

  return (
    <span className={`trade-player-photo ${className}`}>
      <span>{initials || 'P'}</span>
      <img
        src={playerPhoto(player)}
        alt=""
        onError={(event) => {
          event.currentTarget.style.display = 'none'
        }}
      />
    </span>
  )
}

export default function TeamTrade() {
  const { user } = useAuth()
  const [teams, setTeams] = useState([])
  const [partnerTeamIds, setPartnerTeamIds] = useState(['', ''])
  const [rosters, setRosters] = useState({})
  const [draftPicks, setDraftPicks] = useState({})
  const [tradeItems, setTradeItems] = useState({})
  const [modalTeamId, setModalTeamId] = useState(null)
  const [modalPanelIndex, setModalPanelIndex] = useState(null)
  const [modalType, setModalType] = useState('players')
  const [modalLoading, setModalLoading] = useState(false)
  const [salaryRules, setSalaryRules] = useState(null)
  const [loading, setLoading] = useState(true)
  const [rulesLoading, setRulesLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const proposingTeamId = Number(
    user?.team_id ??
    user?.teamId ??
    user?.team?.id ??
    teams.find((team) => team.name === user?.team_name)?.id
  ) || null
  const teamIds = useMemo(
    () => [
      proposingTeamId,
      ...partnerTeamIds.map((id) => Number(id) || null),
    ].filter(Boolean),
    [proposingTeamId, partnerTeamIds]
  )
  const teamById = useMemo(
    () => Object.fromEntries(teams.map((team) => [Number(team.id), team])),
    [teams]
  )
  const allItems = useMemo(
    () => Object.values(tradeItems).flat(),
    [tradeItems]
  )

  useEffect(() => {
    let active = true
    api.get('/teams')
      .then(({ data }) => {
        if (active) setTeams(unwrapList(data))
      })
      .catch(() => {
        if (active) setError('Unable to load teams.')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/trades/rules')
      .then(({ data }) => {
        if (active) setSalaryRules(data)
      })
      .catch(() => {
        if (active) setError('Unable to load trade salary rules.')
      })
      .finally(() => {
        if (active) setRulesLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (teamIds.length < 1) return
    let active = true
    Promise.all(teamIds.map(async (id) => {
      const [rosterResponse, pickResponse] = await Promise.all([
        api.get('/rosters', { params: { team_id: id } }),
        api.get('/draft-picks', { params: { team_id: id } }),
      ])
      return [
        id,
        unwrapList(rosterResponse.data),
        unwrapList(pickResponse.data),
      ]
    }))
      .then((results) => {
        if (!active) return
        setRosters((current) => Object.fromEntries([
          ...Object.entries(current).filter(([id]) => !teamIds.includes(Number(id))),
          ...results.map(([id, roster]) => [id, roster]),
        ]))
        setDraftPicks((current) => Object.fromEntries([
          ...Object.entries(current).filter(([id]) => !teamIds.includes(Number(id))),
          ...results.map(([id, , picks]) => [id, picks]),
        ]))
      })
      .catch(() => {
        if (active) setError('Unable to load the selected teams’ rosters and draft picks.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [teamIds])

  useEffect(() => {
    if (!modalTeamId ||
      (Object.hasOwn(rosters, modalTeamId) && Object.hasOwn(draftPicks, modalTeamId))) {
      return
    }

    let active = true
    Promise.all([
      api.get('/rosters', { params: { team_id: modalTeamId } }),
      api.get('/draft-picks', { params: { team_id: modalTeamId } }),
    ])
      .then(([rosterResponse, pickResponse]) => {
        if (!active) return
        setRosters((current) => ({ ...current, [modalTeamId]: unwrapList(rosterResponse.data) }))
        setDraftPicks((current) => ({ ...current, [modalTeamId]: unwrapList(pickResponse.data) }))
      })
      .catch(() => {
        if (active) setError('Unable to load the selected team roster and draft picks.')
      })
      .finally(() => {
        if (active) setModalLoading(false)
      })

    return () => {
      active = false
    }
  }, [modalTeamId, rosters, draftPicks])

  const outgoingByTeam = useMemo(() => Object.fromEntries(teamIds.map((teamId) => {
    const items = tradeItems[teamId] || []
    return [teamId, {
      salary: items.reduce((total, item) =>
        total + (item.kind === 'player' ? (playerSalary(item.asset) ?? 0) : 0), 0),
      players: items.filter((item) => item.kind === 'player').length,
      count: items.length,
    }]
  })), [teamIds, tradeItems])

  const salaryTotals = useMemo(() => {
    const proposerTotal = outgoingByTeam[proposingTeamId]?.salary || 0
    const partnersTotal = teamIds
      .filter((id) => id !== proposingTeamId)
      .reduce((total, id) => total + (outgoingByTeam[id]?.salary || 0), 0)
    return { proposerTotal, partnersTotal }
  }, [teamIds, proposingTeamId, outgoingByTeam])

  const salaryDifference = Math.abs(salaryTotals.proposerTotal - salaryTotals.partnersTotal)
  const largerSide = Math.max(salaryTotals.proposerTotal, salaryTotals.partnersTotal)
  const matchConfig = salaryRules?.salary_matching
  const allowedDifference = matchConfig
    ? largerSide < Number(matchConfig.match_threshold)
      ? Number(matchConfig.tolerance_hundreds)
      : Number(matchConfig.tolerance_millions)
    : null
  const salaryMatched = teamIds.length > 1 &&
    allowedDifference != null &&
    salaryDifference <= allowedDifference

  const summaryByTeam = useMemo(() => {
    const summary = {}
    teamIds.forEach((teamId) => {
      const roster = rosters[teamId] || []
      const outgoing = tradeItems[teamId] || []
      const outgoingPlayers = outgoing.filter((item) => item.kind === 'player')
      const incomingItems = allItems.filter((item) => item.toTeamId === teamId)
      const incomingPlayers = incomingItems.filter((item) => item.kind === 'player')
      const currentPayroll = roster.reduce((total, player) => total + (playerSalary(player) ?? 0), 0)
      const outgoingSalary = outgoingPlayers.reduce((total, item) => total + (playerSalary(item.asset) ?? 0), 0)
      const incomingSalary = incomingPlayers.reduce((total, item) => total + (playerSalary(item.asset) ?? 0), 0)
      const payrollAfter = currentPayroll - outgoingSalary + incomingSalary
      const rosterAfter = roster.length - outgoingPlayers.length + incomingPlayers.length
      summary[teamId] = {
        currentPayroll,
        payrollAfter,
        salaryCapRoom: Number(salaryRules?.salary_cap) - payrollAfter,
        hardCapRoom: Number(salaryRules?.hard_cap) - payrollAfter,
        netSalary: incomingSalary - outgoingSalary,
        rosterAfter,
        reasons: [],
        warnings: [],
      }
      if (payrollAfter > Number(salaryRules?.hard_cap)) {
        summary[teamId].warnings.push('Exceeds hard cap')
      }
      if (rosterAfter < Number(salaryRules?.roster_min) || rosterAfter > Number(salaryRules?.roster_max)) {
        summary[teamId].warnings.push(`Roster must be ${salaryRules?.roster_min}–${salaryRules?.roster_max} players`)
      }
      if (!(outgoingByTeam[teamId]?.count > 0)) {
        summary[teamId].reasons.push('Add at least one trade item')
      }
    })
    return summary
  }, [teamIds, rosters, tradeItems, allItems, salaryRules, outgoingByTeam])

  const tradeReasons = useMemo(() => {
    const reasons = []
    if (teamIds.length < 2) reasons.push('Select at least one partner team.')
    teamIds.forEach((id) => {
      (summaryByTeam[id]?.reasons || []).forEach((reason) => reasons.push(`${teamById[id]?.name || 'Team'}: ${reason}.`))
    })
    return [...new Set(reasons)]
  }, [teamIds, summaryByTeam, teamById])

  const tradeWarnings = useMemo(() => {
    const warnings = []
    if (teamIds.length > 1 && !salaryMatched) {
      warnings.push(`Salaries not matched: difference is ${formatMoney(salaryDifference)}. Maximum allowed is ${formatMoney(allowedDifference ?? 0)}.`)
    }
    teamIds.forEach((id) => {
      (summaryByTeam[id]?.warnings || []).forEach((warning) => {
        warnings.push(`${teamById[id]?.name || 'Team'}: ${warning}.`)
      })
    })
    return [...new Set(warnings)]
  }, [teamIds, salaryMatched, salaryDifference, allowedDifference, summaryByTeam, teamById])

  const tradeValid = teamIds.length >= 2 &&
    !rulesLoading &&
    Boolean(matchConfig) &&
    tradeReasons.length === 0

  function changePartner(slot, nextValue) {
    const oldTeamId = Number(partnerTeamIds[slot]) || null
    if (oldTeamId === Number(nextValue || 0)) return true
    const affectedItems = oldTeamId
      ? (tradeItems[oldTeamId] || []).length +
        allItems.filter((item) => item.toTeamId === oldTeamId).length
      : 0
    if (affectedItems && !window.confirm('Changing this partner will clear their selected trade items. Continue?')) {
      return false
    }

    setLoading(true)
    setPartnerTeamIds((current) => current.map((id, index) => index === slot ? nextValue : id))
    if (oldTeamId) {
      setTradeItems((current) => {
        const next = { ...current }
        delete next[oldTeamId]
        Object.keys(next).forEach((teamId) => {
          next[teamId] = next[teamId].filter((item) => item.toTeamId !== oldTeamId)
        })
        return next
      })
      setRosters((current) => {
        const next = { ...current }
        delete next[oldTeamId]
        return next
      })
      setDraftPicks((current) => {
        const next = { ...current }
        delete next[oldTeamId]
        return next
      })
    }
    setModalTeamId(null)
    setError('')
    setSuccess('')
    return true
  }

  function openAddModal(teamId, panelIndex) {
    const candidates = panelIndex === 0
      ? [proposingTeamId].filter(Boolean)
      : teams.filter((candidate) =>
        Number(candidate.id) !== proposingTeamId &&
        !partnerTeamIds.some((selected, slot) =>
          slot !== panelIndex - 1 && Number(selected) === Number(candidate.id)
        )
      ).map((candidate) => Number(candidate.id))
    const initialTeamId = teamId || candidates[0] || null
    if (initialTeamId &&
      (!Object.hasOwn(rosters, initialTeamId) || !Object.hasOwn(draftPicks, initialTeamId))) {
      setModalLoading(true)
    }
    setModalTeamId(initialTeamId)
    setModalPanelIndex(panelIndex)
    setModalType('players')
  }

  function closeAddModal() {
    setModalTeamId(null)
    setModalPanelIndex(null)
    setModalLoading(false)
  }

  function navigateModalRoster(direction) {
    const candidates = modalPanelIndex === 0
      ? [proposingTeamId].filter(Boolean)
      : teams.filter((candidate) =>
        Number(candidate.id) !== proposingTeamId &&
        !partnerTeamIds.some((selected, slot) =>
          slot !== modalPanelIndex - 1 && Number(selected) === Number(candidate.id)
        )
      ).map((candidate) => Number(candidate.id))
    const currentIndex = candidates.indexOf(Number(modalTeamId))
    if (currentIndex < 0 || candidates.length < 2) return
    const nextIndex = (currentIndex + direction + candidates.length) % candidates.length
    const nextTeamId = candidates[nextIndex]
    if (!Object.hasOwn(rosters, nextTeamId) || !Object.hasOwn(draftPicks, nextTeamId)) {
      setModalLoading(true)
    }
    setModalTeamId(nextTeamId)
  }

  function addItem(teamId, panelIndex, kind, asset) {
    const exists = allItems.some((item) => item.kind === kind && Number(item.asset.id) === Number(asset.id))
    if (exists) return
    if (panelIndex > 0) {
      const currentTeamId = Number(partnerTeamIds[panelIndex - 1]) || null
      if (currentTeamId !== Number(teamId) &&
        !changePartner(panelIndex - 1, String(teamId))) {
        return
      }
    }
    const participantIds = panelIndex === 0
      ? teamIds
      : [
        proposingTeamId,
        ...partnerTeamIds
          .filter((_, slot) => slot !== panelIndex - 1)
          .map((id) => Number(id) || null),
        Number(teamId),
      ].filter(Boolean)
    const defaultRecipient = participantIds.find((id) => id !== Number(teamId))
    setTradeItems((current) => {
      const items = current[teamId] || []
      if (items.length >= TRADE_SLOTS) return current
      return {
        ...current,
        [teamId]: [...items, {
          kind,
          asset,
          toTeamId: defaultRecipient,
        }],
      }
    })
    closeAddModal()
    setError('')
    setSuccess('')
  }

  function removeItem(teamId, itemKey) {
    setTradeItems((current) => ({
      ...current,
      [teamId]: (current[teamId] || []).filter((item) => itemKeyOf(item) !== itemKey),
    }))
    setSuccess('')
  }

  function itemKeyOf(item) {
    return `${item.kind}:${item.asset.id}`
  }

  function updateRecipient(fromTeamId, key, toTeamId) {
    setTradeItems((current) => ({
      ...current,
      [fromTeamId]: (current[fromTeamId] || []).map((item) =>
        itemKeyOf(item) === key ? { ...item, toTeamId: Number(toTeamId) } : item
      ),
    }))
  }

  function resetTrade() {
    setLoading(Boolean(proposingTeamId))
    setPartnerTeamIds(['', ''])
    setTradeItems({})
    closeAddModal()
    setError('')
    setSuccess('')
  }

  function renderModalAsset(teamId, panelIndex, kind, asset) {
    const alreadySelected = allItems.some((item) =>
      item.kind === kind && Number(item.asset.id) === Number(asset.id)
    )
    const isPlayer = kind === 'player'

    return (
      <button
        type="button"
        className="trade-modal-asset"
        key={`${kind}-${asset.id}`}
        disabled={alreadySelected}
        onClick={() => addItem(teamId, panelIndex, kind, asset)}
      >
        {isPlayer ? (
          <PlayerPhoto player={asset} />
        ) : (
          <span className="trade-pick-placeholder">PICK</span>
        )}
        <span className="trade-modal-asset-info">
          <strong>{isPlayer ? playerName(asset) : pickLabel(asset)}</strong>
          <small>
            {isPlayer
              ? `${asset.position || 'PLAYER'} · OVR ${asset.overall ?? '—'} · Age ${asset.age ?? '—'}`
              : `Round ${asset.round || asset.round_number || '—'} draft pick`}
          </small>
          <small>
            {isPlayer
              ? `Salary ${formatMoney(playerSalary(asset))} · ${asset.contract?.years?.length || 0} contract years`
              : asset.notes || 'Draft pick'}
          </small>
        </span>
        <span className="trade-modal-asset-action">
          {alreadySelected ? 'Already in trade' : isPlayer ? formatMoney(playerSalary(asset)) : 'ADD'}
        </span>
      </button>
    )
  }

  function renderAddModal() {
    if (modalPanelIndex === null) return null
    const sourceTeam = teamById[modalTeamId]
    const assets = !modalTeamId
      ? []
      : modalType === 'players'
      ? rosters[modalTeamId] || []
      : draftPicks[modalTeamId] || []
    const modalTeams = modalPanelIndex === 0
      ? [proposingTeamId].filter(Boolean)
      : teams.filter((candidate) =>
        Number(candidate.id) !== proposingTeamId &&
        !partnerTeamIds.some((selected, slot) =>
          slot !== modalPanelIndex - 1 && Number(selected) === Number(candidate.id)
        )
      ).map((candidate) => Number(candidate.id))
    const currentTeamIndex = modalTeams.indexOf(Number(modalTeamId))

    return (
      <div className="trade-modal-backdrop" onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeAddModal()
      }}>
        <section className="trade-add-modal" role="dialog" aria-modal="true" aria-labelledby="trade-modal-title">
          <header className="trade-add-modal-header">
            <div>
              <span>{sourceTeam ? `${teamAbbreviation(sourceTeam)} ROSTER` : 'SELECT A TEAM'}</span>
              <h2 id="trade-modal-title">Add Trade Item</h2>
            </div>
            <button type="button" aria-label="Close" onClick={closeAddModal}>×</button>
          </header>
          <div className="trade-modal-toolbar">
            <div className="trade-modal-team-navigation">
              <button
                type="button"
                onClick={() => navigateModalRoster(-1)}
                disabled={modalTeams.length < 2 || modalLoading}
              >
                PREVIOUS TEAM
              </button>
              <span>
                {sourceTeam?.name || 'Loading team…'} · Team {Math.max(1, currentTeamIndex + 1)} / {modalTeams.length}
              </span>
              <button
                type="button"
                onClick={() => navigateModalRoster(1)}
                disabled={modalTeams.length < 2 || modalLoading}
              >
                NEXT TEAM
              </button>
            </div>
            {modalTeamId ? (
              <>
                <div className="trade-modal-toggle" role="group" aria-label="Asset type">
                  <button
                    type="button"
                    className={modalType === 'players' ? 'active' : ''}
                    onClick={() => setModalType('players')}
                  >
                    Players
                  </button>
                  <button
                    type="button"
                    className={modalType === 'picks' ? 'active' : ''}
                    onClick={() => setModalType('picks')}
                  >
                    Draft Picks
                  </button>
                </div>
              </>
            ) : null}
          </div>
          <div className="trade-modal-assets">
            {modalLoading ? (
              <div className="trade-roster-empty">Loading roster…</div>
            ) : assets.length ? assets.map((asset) =>
              renderModalAsset(modalTeamId, modalPanelIndex, modalType === 'players' ? 'player' : 'pick', asset)
            ) : (
              <div className="trade-roster-empty">
                No {modalType === 'players' ? 'players' : 'draft picks'} available for this team.
              </div>
            )}
          </div>
        </section>
      </div>
    )
  }

  function renderTeamPanel(teamId, index) {
    const team = teamById[teamId]
    const isProposer = index === 0
    const items = tradeItems[teamId] || []

    return (
      <section className="trade-column" key={`trade-panel-${index}`}>
        <header className="trade-panel-heading">
          <TeamLogo team={team} />
          <div className="trade-panel-team-name">
            <span>{isProposer ? 'YOUR TEAM' : index === 1 ? 'PARTNER TEAM' : 'THIRD TEAM (OPTIONAL)'}</span>
            {isProposer ? (
              <strong>{team?.name || 'Loading team…'}</strong>
            ) : (
              <strong>{team?.name || 'Choose a team when adding an item'}</strong>
            )}
            {team ? <small>{teamAbbreviation(team)}</small> : null}
          </div>
        </header>

        <div className="trade-panel-slots">
          {Array.from({ length: TRADE_SLOTS }, (_, slotIndex) => {
            const item = items[slotIndex]
            if (!item) {
              return (
                <button
                  type="button"
                  className="trade-empty-slot"
                  key={`empty-${slotIndex}`}
                  disabled={teams.length === 0 || (isProposer && !teamId)}
                  onClick={() => openAddModal(teamId, index)}
                >
                  + Add trade item
                </button>
              )
            }
            const isPlayer = item.kind === 'player'
            const key = itemKeyOf(item)
            return (
              <article className="trade-filled-slot" key={key}>
                {isPlayer ? (
                  <PlayerPhoto player={item.asset} />
                ) : (
                  <span className="trade-pick-placeholder">PICK</span>
                )}
                <div className="trade-filled-item-details">
                  <strong>{isPlayer ? playerName(item.asset) : pickLabel(item.asset)}</strong>
                  <small>
                    {isPlayer
                      ? `${item.asset.position || 'PLAYER'} · OVR ${item.asset.overall ?? '—'} · ${'★'.repeat(Math.max(1, Math.ceil((Number(item.asset.overall) || 0) / 20)))}`
                      : 'DRAFT PICK'}
                  </small>
                  <small>{isPlayer ? `Salary ${formatMoney(playerSalary(item.asset))}` : item.asset.notes || 'Future pick'}</small>
                  <label>
                    To
                    <select
                      value={item.toTeamId || ''}
                      onChange={(event) => updateRecipient(teamId, key, event.target.value)}
                      aria-label={`Recipient for ${isPlayer ? playerName(item.asset) : pickLabel(item.asset)}`}
                    >
                      {teamIds.filter((id) => id !== teamId).map((recipientId) => (
                        <option key={recipientId} value={recipientId}>
                          {teamAbbreviation(teamById[recipientId])}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  className="trade-remove-player"
                  aria-label={`Remove ${isPlayer ? playerName(item.asset) : pickLabel(item.asset)}`}
                  onClick={() => removeItem(teamId, key)}
                >
                  ×
                </button>
              </article>
            )
          })}
        </div>

        <footer className="trade-panel-footer">
          <span>Sending</span>
          <strong>{formatMoney(outgoingByTeam[teamId]?.salary || 0)}</strong>
        </footer>
      </section>
    )
  }

  function renderSummary(teamId, index) {
    const team = teamById[teamId]
    const summary = summaryByTeam[teamId]
    const valid = teamIds.length > 1 && tradeReasons.length === 0
    const reason = summary?.reasons?.[0] || 'Add trade items to every team.'

    return (
      <section className="trade-summary-card" key={`summary-${index}`}>
        <div className="trade-summary-data">
          <TeamLogo team={team} />
          <strong className="trade-summary-abbreviation">{teamAbbreviation(team)}</strong>
          <dl>
            <div><dt>Salary cap room</dt><dd className={summary?.salaryCapRoom < 0 ? 'negative' : ''}>{summary ? formatMoney(summary.salaryCapRoom) : '—'}</dd></div>
            <div><dt>Hard cap room</dt><dd className={summary?.hardCapRoom < 0 ? 'negative' : ''}>{summary ? formatMoney(summary.hardCapRoom) : '—'}</dd></div>
            <div><dt>Net salary</dt><dd className={summary?.netSalary < 0 ? 'negative' : ''}>{summary ? formatMoney(summary.netSalary) : formatMoney(0)}</dd></div>
            <div><dt>Players</dt><dd>{summary?.rosterAfter ?? (rosters[teamId]?.length || 0)}</dd></div>
          </dl>
        </div>
        <div className={`trade-validity ${valid ? 'valid' : 'invalid'}`}>
          <strong>{valid ? 'READY TO PROPOSE' : 'INVALID TRADE'}</strong>
          {!valid ? <small>{reason}</small> : null}
          {valid && summary?.warnings?.length ? <small>{summary.warnings.join('. ')}. Admin review required.</small> : null}
        </div>
      </section>
    )
  }

  async function submitTrade() {
    if (!tradeValid || !proposingTeamId) return
    setSubmitting(true)
    setError('')
    setSuccess('')
    try {
      const players = []
      const draft_picks = []
      teamIds.forEach((fromTeamId) => {
        ;(tradeItems[fromTeamId] || []).forEach((item) => {
          if (item.kind === 'player') {
            players.push({ player_id: item.asset.id, to_team_id: item.toTeamId })
          } else {
            draft_picks.push({ draft_pick_id: item.asset.id, to_team_id: item.toTeamId })
          }
        })
      })
      await api.post('/trades', {
        target_team_ids: teamIds.filter((id) => id !== proposingTeamId),
        players,
        draft_picks,
      })
      setSuccess('Trade proposal submitted as pending. All participating teams must accept before admin review.')
      setPartnerTeamIds(['', ''])
      setTradeItems({})
      setModalTeamId(null)
    } catch (submitError) {
      const validationErrors = submitError.response?.data?.errors || {}
      const firstValidationError = Object.values(validationErrors).flat()[0]
      setError(
        firstValidationError ||
        submitError.response?.data?.message ||
        'Trade proposal could not be submitted.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const proposerTeam = teamById[proposingTeamId]
  const partnerSalaryTotal = salaryTotals.partnersTotal
  const adjustment = salaryDifference - (allowedDifference || 0)
  const needsLess = salaryTotals.proposerTotal > partnerSalaryTotal
    ? `${teamAbbreviation(proposerTeam)} needs`
    : 'Partner teams combined need'

  return (
    <div className="trade-builder-page">
      <PageHeader
        title="Propose a Trade"
        subtitle="Your team plus up to two other teams. Add players or draft picks, then review each team’s trade impact."
      />
      {error ? <div className="error-banner">{error}</div> : null}
      {success ? <div className="success-banner">{success}</div> : null}

      {!proposingTeamId ? (
        <div className="panel empty-state">This account is not assigned to a team.</div>
      ) : teams.length === 0 ? (
        <div className="loading">Loading teams…</div>
      ) : (
        <>
          <div className="trade-three-team-board">
            {[proposingTeamId, ...partnerTeamIds.map((id) => Number(id) || null)].map((teamId, index) =>
              renderTeamPanel(teamId, index)
            )}
          </div>

          <section className={`trade-salary-match ${salaryMatched ? 'matched' : 'unmatched'}`}>
            <div className="trade-salary-match-heading">
              <h2>Salary Match</h2>
              <span>{salaryMatched ? '✓ MATCHED' : '⚠ NOT MATCHED'}</span>
            </div>
            <div className="trade-salary-match-values">
              <div><span>{teamAbbreviation(proposerTeam)} gives</span><strong>{formatMoney(salaryTotals.proposerTotal)}</strong></div>
              <span className="trade-salary-versus">VS</span>
              <div><span>Partner teams give</span><strong>{formatMoney(partnerSalaryTotal)}</strong></div>
            </div>
            <p>
              Difference {formatMoney(salaryDifference)} · Allowed {allowedDifference == null ? '—' : formatMoney(allowedDifference)}
            </p>
            {teamIds.length > 1 && !salaryMatched && allowedDifference != null ? (
              <small>{needsLess} {formatMoney(adjustment)} less outgoing salary.</small>
            ) : null}
          </section>

          <div className="trade-three-team-summary">
            {[proposingTeamId, ...partnerTeamIds.map((id) => Number(id) || null)].map((teamId, index) =>
              renderSummary(teamId, index)
            )}
          </div>

          <p className="trade-overall-reason">
            {tradeWarnings.length ? `Admin will review these warnings: ${tradeWarnings.join(' ')}` : tradeValid ? 'Trade is ready to propose.' : tradeReasons[0] || 'Select a partner team and add trade items.'}
          </p>
          <footer className="trade-propose-bar">
            <span>Trade proposals stay pending until every participating team accepts.</span>
            <div>
              <button type="button" className="btn btn-ghost" onClick={resetTrade} disabled={submitting}>
                Reset
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={submitTrade}
                disabled={!tradeValid || submitting || loading || rulesLoading}
              >
                {submitting ? 'Submitting…' : 'PROPOSE TRADE'}
              </button>
            </div>
          </footer>
        </>
      )}
      {renderAddModal()}
    </div>
  )
}
