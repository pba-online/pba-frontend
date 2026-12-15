import { useEffect, useState } from 'react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import SearchableSelect from '../../components/SearchableSelect'
import SeasonFilter from '../../components/SeasonFilter'
import { unwrapList } from '../../utils/helpers'

const PLAYER_AWARDS = [
  ['season_mvp', 'Season MVP'],
  ['rookie_of_the_year', 'Rookie of the Year'],
  ['defensive_player_of_the_year', 'Defensive Player of the Year'],
  ['coach_of_the_year', 'Coach of the Year'],
  ['sixth_man_of_the_year', 'Sixth Man of the Year'],
  ['most_improved_player', 'Most Improved Player'],
]

const ALL_PBA_TEAMS = [
  ['first', 'All-PBA 1st Team'],
  ['second', 'All-PBA 2nd Team'],
  ['third', 'All-PBA 3rd Team'],
]

function emptyForm() {
  return {
    season_mvp: '',
    rookie_of_the_year: '',
    defensive_player_of_the_year: '',
    coach_of_the_year: '',
    sixth_man_of_the_year: '',
    most_improved_player: '',
    all_pba: {
      first: ['', '', '', '', ''],
      second: ['', '', '', '', ''],
      third: ['', '', '', '', ''],
    },
  }
}

function formFromAwards(rows) {
  const form = emptyForm()
  const teamSlots = Object.fromEntries(ALL_PBA_TEAMS.map(([key, name]) => [name, key]))

  rows.forEach((award) => {
    if (award.name === 'Coach of the Year') {
      form.coach_of_the_year = award.coach?.id ? String(award.coach.id) : ''
      return
    }

    const teamKey = teamSlots[award.name]
    if (teamKey) {
      const emptySlot = form.all_pba[teamKey].findIndex((playerId) => !playerId)
      if (emptySlot >= 0 && award.player?.id) {
        form.all_pba[teamKey][emptySlot] = String(award.player.id)
      }
      return
    }

    const category = PLAYER_AWARDS.find(([, name]) => name === award.name)
    if (category && award.player?.id) {
      form[category[0]] = String(award.player.id)
    }
  })

  return form
}

function getErrorMessage(error, fallback) {
  const validationErrors = error.response?.data?.errors
  if (validationErrors) {
    return Object.values(validationErrors).flat().join(' ')
  }
  return error.response?.data?.message || fallback
}

export default function AwardsPage({ title = 'Awards', editable = false }) {
  const [seasonId, setSeasonId] = useState('')
  const [rows, setRows] = useState([])
  const [players, setPlayers] = useState([])
  const [coaches, setCoaches] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    const params = seasonId ? { season_id: seasonId } : {}

    async function loadAwards() {
      setLoading(true)
      setError('')
      setSuccess('')
      try {
        const requests = [api.get('/awards', { params })]
        if (editable && seasonId) {
          requests.push(
            api.get('/rosters', { params }),
            api.get('/coaches/staff', { params })
          )
        }

        const responses = await Promise.all(requests)
        if (!active) return

        const awardRows = unwrapList(responses[0].data)
        setRows(awardRows)
        if (editable) {
          setForm(formFromAwards(awardRows))
          setPlayers(responses[1] ? unwrapList(responses[1].data) : [])
          setCoaches(responses[2] ? unwrapList(responses[2].data) : [])
        }
      } catch (loadError) {
        if (!active) return
        setError(getErrorMessage(loadError, 'Unable to load awards'))
        setRows([])
        if (editable) {
          setPlayers([])
          setCoaches([])
          setForm(emptyForm())
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadAwards()
    return () => {
      active = false
    }
  }, [seasonId, editable])

  function updateAllPbaPlayer(teamKey, slotIndex, playerId) {
    setForm((current) => ({
      ...current,
      all_pba: {
        ...current.all_pba,
        [teamKey]: current.all_pba[teamKey].map((id, index) =>
          index === slotIndex ? playerId : id
        ),
      },
    }))
  }

  async function saveAwards(event) {
    event.preventDefault()
    if (!seasonId) return

    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await api.put('/awards', {
        season_id: Number(seasonId),
        winners: {
          season_mvp: form.season_mvp ? Number(form.season_mvp) : null,
          rookie_of_the_year: form.rookie_of_the_year ? Number(form.rookie_of_the_year) : null,
          defensive_player_of_the_year: form.defensive_player_of_the_year
            ? Number(form.defensive_player_of_the_year)
            : null,
          coach_of_the_year: form.coach_of_the_year ? Number(form.coach_of_the_year) : null,
          sixth_man_of_the_year: form.sixth_man_of_the_year
            ? Number(form.sixth_man_of_the_year)
            : null,
          most_improved_player: form.most_improved_player
            ? Number(form.most_improved_player)
            : null,
          all_pba: {
            first: form.all_pba.first.map(Number),
            second: form.all_pba.second.map(Number),
            third: form.all_pba.third.map(Number),
          },
        },
      })
      setSuccess('Season awards saved.')

      try {
        const { data } = await api.get('/awards', { params: { season_id: seasonId } })
        const awardRows = unwrapList(data)
        setRows(awardRows)
        setForm(formFromAwards(awardRows))
      } catch {
        setError('Awards were saved, but the list could not be refreshed. Reload the page to verify the current list.')
      }
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Unable to save awards'))
    } finally {
      setSaving(false)
    }
  }

  const playerOptions = players.map((player) => ({
    value: String(player.id),
    label: `${player.name}${player.team_name ? ` — ${player.team_name}` : ''}`,
  }))

  return (
    <div>
      <PageHeader title={title} subtitle="Season awards and honorees." />
      {error ? <div className="error-banner">{error}</div> : null}
      {success ? <div className="success-banner">{success}</div> : null}
      <div className="filters-row">
        <SeasonFilter value={seasonId} onChange={setSeasonId} />
      </div>

      {editable ? (
        <form className="panel awards-editor" onSubmit={saveAwards}>
          <div className="awards-editor-heading">
            <div>
              <h2>Assign award recipients</h2>
              <p>Select the winners for the chosen season. Each All-PBA team must have five different players.</p>
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving || loading || !seasonId}>
              {saving ? 'Saving…' : 'Save Awards'}
            </button>
          </div>

          {!seasonId ? (
            <div className="empty-state">Select a season to assign awards.</div>
          ) : loading ? (
            <div className="loading">Loading season roster…</div>
          ) : (
            <>
              <div className="awards-recipient-grid">
                {PLAYER_AWARDS.map(([key, label]) => (
                  <div className="form-field" key={key}>
                    <label htmlFor={`award-${key}`}>{label}</label>
                    {key === 'coach_of_the_year' ? (
                      <select
                        id={`award-${key}`}
                        value={form[key]}
                        onChange={(event) => setForm((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }))}
                      >
                        <option value="">No recipient selected</option>
                        {coaches.map((coach) => (
                          <option key={coach.id} value={coach.id}>
                            {coach.name}{coach.team_name ? ` — ${coach.team_name}` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <SearchableSelect
                        id={`award-${key}`}
                        value={form[key]}
                        options={playerOptions}
                        onChange={(playerId) => setForm((current) => ({
                          ...current,
                          [key]: playerId,
                        }))}
                      />
                    )}
                  </div>
                ))}
              </div>

              <div className="awards-all-pba">
                <h3>All-PBA Teams</h3>
                <p>Each team must include five unique players. A player can only appear on one All-PBA team.</p>
                <div className="awards-team-grid">
                  {ALL_PBA_TEAMS.map(([teamKey, label]) => (
                    <section className="awards-team-card" key={teamKey}>
                      <h4>{label}</h4>
                      {form.all_pba[teamKey].map((playerId, slotIndex) => {
                        const unavailableIds = new Set(
                          ALL_PBA_TEAMS.flatMap(([otherTeamKey]) =>
                            form.all_pba[otherTeamKey].filter((id, otherIndex) =>
                              id && (otherTeamKey !== teamKey || otherIndex !== slotIndex)
                            )
                          )
                        )
                        const inputId = `all-pba-${teamKey}-${slotIndex}`

                        return (
                          <div className="form-field" key={inputId}>
                            <label htmlFor={inputId}>Player {slotIndex + 1}</label>
                            <SearchableSelect
                              id={inputId}
                              value={playerId}
                              required
                              options={playerOptions}
                              unavailableValues={unavailableIds}
                              onChange={(selectedPlayerId) => updateAllPbaPlayer(teamKey, slotIndex, selectedPlayerId)}
                            />
                          </div>
                        )
                      })}
                    </section>
                  ))}
                </div>
              </div>
            </>
          )}
        </form>
      ) : null}

      <div className="panel">
        {loading ? (
          <div className="loading">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">No awards recorded for this season.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Award</th>
                  <th>Winner</th>
                  <th>Team</th>
                  <th>Season</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((award) => (
                  <tr key={award.id}>
                    <td>{award.name || award.award_name || award.title || '—'}</td>
                    <td>{award.winner?.name || award.player?.name || award.recipient_name || award.winner_name || '—'}</td>
                    <td>{award.team?.name || award.team_name || '—'}</td>
                    <td>{award.season?.name || award.season_name || award.year || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
