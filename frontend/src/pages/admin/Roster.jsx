import { useEffect, useState } from 'react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import PlayerCardModal from '../../components/PlayerCardModal'
import GradeBadge from '../../components/GradeBadge'
import { formatMoney, getRatingValue, unwrapList } from '../../utils/helpers'

const COACH_GRADE_FIELDS = [
  ['offense_grade', 'Offense'],
  ['defense_grade', 'Defense'],
  ['player_development_grade', 'Player development'],
  ['leadership_grade', 'Leadership'],
  ['overall_grade', 'Overall'],
]
const COACH_GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-']

export default function AdminRoster() {
  const [mode, setMode] = useState('players')
  const [teams, setTeams] = useState([])
  const [teamId, setTeamId] = useState('')
  const [assignmentContext, setAssignmentContext] = useState(null)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [availablePeople, setAvailablePeople] = useState([])
  const [assignment, setAssignment] = useState({
    person_id: '',
    team_id: '',
    jersey_number: '',
    role: '',
  })
  const [savingAssignment, setSavingAssignment] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [editingCoachId, setEditingCoachId] = useState(null)
  const [coachGradeDraft, setCoachGradeDraft] = useState(null)
  const [savingCoachGrades, setSavingCoachGrades] = useState(false)
  const seasonId = assignmentContext?.season?.id || ''

  useEffect(() => {
    async function loadContext() {
      try {
        const [contextResponse, teamsResponse] = await Promise.all([
          api.get('/rosters/assignment-context'),
          api.get('/teams'),
        ])
        setAssignmentContext(contextResponse.data)
        setTeams(unwrapList(teamsResponse.data))
        if (!contextResponse.data?.season_conference) {
          setError('No conference is current. Start a conference before assigning a player or coach.')
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load current season and conference')
      }
    }

    loadContext()
  }, [])

  useEffect(() => {
    async function load() {
      if (!assignmentContext?.season_conference?.id) {
        setRows([])
        return
      }

      setLoading(true)
      setError('')
      try {
        if (mode === 'players') {
          const params = {}
          if (teamId) params.team_id = teamId
          const res = await api.get('/rosters', { params })
          setRows(unwrapList(res.data))
        } else {
          const params = {}
          if (teamId) params.team_id = teamId
          const res = await api.get('/coaches/staff', { params })
          setRows(unwrapList(res.data))
        }
      } catch {
        setError('Unable to load roster')
        setRows([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [mode, teamId, assignmentContext, refreshKey])

  useEffect(() => {
    async function loadAvailablePeople() {
      if (!assignmentContext?.season_conference?.id) {
        setAvailablePeople([])
        return
      }
      try {
        const response = await api.get(
          mode === 'players' ? '/free-agents/players' : '/free-agents/coaches'
        )
        setAvailablePeople(unwrapList(response.data))
      } catch (err) {
        setAvailablePeople([])
        setError(err.response?.data?.message || 'Unable to load available players or coaches')
      }
    }

    loadAvailablePeople()
  }, [mode, assignmentContext, refreshKey])

  function changeMode(nextMode) {
    setMode(nextMode)
    setAssignment({ person_id: '', team_id: '', jersey_number: '', role: '' })
  }

  async function assignToTeam(event) {
    event.preventDefault()
    if (!assignmentContext?.season_conference?.id) {
      setError('No conference is current. Start a conference before assigning a player or coach.')
      return
    }

    setSavingAssignment(true)
    setError('')
    setSuccess('')
    try {
      const isPlayer = mode === 'players'
      const payload = {
        team_id: Number(assignment.team_id),
        [isPlayer ? 'player_id' : 'coach_id']: Number(assignment.person_id),
      }
      if (isPlayer && assignment.jersey_number !== '') {
        payload.jersey_number = Number(assignment.jersey_number)
      }
      if (!isPlayer && assignment.role.trim()) {
        payload.role = assignment.role.trim()
      }

      await api.post(isPlayer ? '/rosters/players' : '/coaches/staff', payload)
      setSuccess(`${isPlayer ? 'Player' : 'Coach'} assigned to team.`)
      setAssignment({ person_id: '', team_id: '', jersey_number: '', role: '' })
      setRefreshKey((current) => current + 1)
    } catch (err) {
      setError(
        Object.values(err.response?.data?.errors || {})[0]?.[0]
        || err.response?.data?.message
        || 'Unable to assign player or coach'
      )
    } finally {
      setSavingAssignment(false)
    }
  }

  function editCoachGrades(coach) {
    if (editingCoachId === coach.id) {
      setEditingCoachId(null)
      setCoachGradeDraft(null)
      return
    }

    setEditingCoachId(coach.id)
    setCoachGradeDraft(Object.fromEntries(
      COACH_GRADE_FIELDS.map(([field]) => [field, coach[field] || ''])
    ))
  }

  async function saveCoachGrades() {
    setSavingCoachGrades(true)
    setError('')
    try {
      const { data } = await api.put(`/coaches/${editingCoachId}/ratings`, coachGradeDraft)
      setRows((current) => current.map((coach) =>
        coach.id === editingCoachId ? { ...coach, ...data.ratings } : coach
      ))
      setEditingCoachId(null)
      setCoachGradeDraft(null)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save coach grades')
    } finally {
      setSavingCoachGrades(false)
    }
  }

  function updatePlayerRatings(ratings, savedSeasonId) {
    if (Number(savedSeasonId) !== Number(seasonId)) return

    setRows((current) => current.map((row) =>
      row.id === selected?.id ? { ...row, overall: ratings.overall, ratings } : row
    ))
  }

  function updatePlayerDetails(player) {
    setRows((current) => current.map((row) => row.id === player.id ? { ...row, ...player } : row))
    setSelected((current) => current?.id === player.id ? { ...current, ...player } : current)
  }

  return (
    <div>
      <PageHeader title="Roster" subtitle="Players and coaches with age, contracts, and ratings." />
      {error ? <div className="error-banner">{error}</div> : null}
      {success ? <div className="success-banner">{success}</div> : null}

      <div className="toggle-group">
        <button type="button" className={mode === 'players' ? 'active' : ''} onClick={() => changeMode('players')}>
          Players
        </button>
        <button type="button" className={mode === 'coaches' ? 'active' : ''} onClick={() => changeMode('coaches')}>
          Coaches
        </button>
      </div>

      <div className="panel" style={{ marginBottom: '1.25rem' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', color: 'var(--blue-dark)' }}>
          Assign {mode === 'players' ? 'player' : 'coach'} to a team
        </h3>
        <p style={{ margin: '0 0 1rem', color: '#64748b' }}>
          Current association: {assignmentContext?.season
            ? `${assignmentContext.season.name} ${assignmentContext.season.year} · ${assignmentContext.season_conference?.name}`
            : 'No current season-conference'}
        </p>
        <form className="filters-row" onSubmit={assignToTeam}>
          <div className="form-field" style={{ flex: 1, minWidth: 200, marginBottom: 0 }}>
            <label htmlFor="assignment-person">{mode === 'players' ? 'Available player' : 'Available coach'}</label>
            <select
              id="assignment-person"
              value={assignment.person_id}
              onChange={(event) => setAssignment({ ...assignment, person_id: event.target.value })}
              required
              disabled={!assignmentContext?.season_conference?.id}
            >
              <option value="">Select</option>
              {availablePeople.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name || `${person.first_name || ''} ${person.last_name || ''}`.trim()}
                  {mode === 'players' && person.position ? ` · ${person.position}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field" style={{ flex: 1, minWidth: 200, marginBottom: 0 }}>
            <label htmlFor="assignment-team">Team</label>
            <select
              id="assignment-team"
              value={assignment.team_id}
              onChange={(event) => setAssignment({ ...assignment, team_id: event.target.value })}
              required
              disabled={!assignmentContext?.season_conference?.id}
            >
              <option value="">Select</option>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </div>
          {mode === 'players' ? (
            <div className="form-field" style={{ width: 140, marginBottom: 0 }}>
              <label htmlFor="assignment-jersey">Jersey number</label>
              <input
                id="assignment-jersey"
                type="number"
                min="0"
                max="99"
                value={assignment.jersey_number}
                onChange={(event) => setAssignment({ ...assignment, jersey_number: event.target.value })}
                disabled={!assignmentContext?.season_conference?.id}
              />
            </div>
          ) : (
            <div className="form-field" style={{ flex: 1, minWidth: 160, marginBottom: 0 }}>
              <label htmlFor="assignment-role">Role</label>
              <input
                id="assignment-role"
                value={assignment.role}
                onChange={(event) => setAssignment({ ...assignment, role: event.target.value })}
                placeholder="Use coach's default role"
                disabled={!assignmentContext?.season_conference?.id}
              />
            </div>
          )}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={savingAssignment || !assignmentContext?.season_conference?.id || !availablePeople.length}
          >
            {savingAssignment ? 'Saving…' : 'Assign'}
          </button>
        </form>
        {assignmentContext?.season_conference?.id && !availablePeople.length ? (
          <div className="empty-state">No available {mode === 'players' ? 'players' : 'coaches'} to assign.</div>
        ) : null}
      </div>

      <div className="filters-row">
        <div className="filter-group">
          <label htmlFor="roster-team">Team</label>
          <select
            id="roster-team"
            className="filter-select"
            value={teamId}
            onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">All teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="panel">
        {loading ? (
          <div className="loading">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">No data</div>
        ) : mode === 'players' ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Position</th>
                  <th>Height</th>
                  <th>Team</th>
                  <th>Age</th>
                  <th>Overall</th>
                  <th>This year</th>
                  <th>Contract</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const name = p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim()
                  return (
                    <tr key={p.id} className="clickable" onClick={() => setSelected(p)}>
                      <td>{name}</td>
                      <td>{p.position || '—'}</td>
                      <td>{p.height || '—'}</td>
                      <td>{p.team?.name || p.team_name || '—'}</td>
                      <td>{p.age ?? '—'}</td>
                      <td>{getRatingValue(p, 'overall') || p.overall || '—'}</td>
                      <td>
                        {formatMoney(
                          p.this_year_salary ?? p.current_salary ?? p.contract?.this_year_salary
                        )}
                      </td>
                      <td>
                        {formatMoney(
                          p.full_contract_salary ?? p.total_salary ?? p.contract?.total_salary
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Team</th>
                  <th>Offense</th>
                  <th>Defense</th>
                  <th>Dev</th>
                  <th>Leadership</th>
                  <th>Overall</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <>
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{c.role || c.position || '—'}</td>
                      <td>{c.team?.name || c.team_name || '—'}</td>
                      <td><GradeBadge grade={c.offense_grade || c.offense} /></td>
                      <td><GradeBadge grade={c.defense_grade || c.defense} /></td>
                      <td><GradeBadge grade={c.player_development_grade || c.player_development} /></td>
                      <td><GradeBadge grade={c.leadership_grade || c.leadership} /></td>
                      <td><GradeBadge grade={c.overall_grade || c.overall} /></td>
                      <td>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => editCoachGrades(c)}>
                          {editingCoachId === c.id ? 'Cancel' : 'Edit grades'}
                        </button>
                      </td>
                    </tr>
                    {editingCoachId === c.id ? (
                      <tr key={`${c.id}-grades`}>
                        <td colSpan={9}>
                          <form
                            className="filters-row"
                            onSubmit={(event) => {
                              event.preventDefault()
                              saveCoachGrades()
                            }}
                          >
                            {COACH_GRADE_FIELDS.map(([field, label]) => (
                              <div className="form-field" key={field} style={{ minWidth: 130, marginBottom: 0 }}>
                                <label htmlFor={`coach-${c.id}-${field}`}>{label}</label>
                                <select
                                  id={`coach-${c.id}-${field}`}
                                  value={coachGradeDraft[field]}
                                  onChange={(event) => setCoachGradeDraft({ ...coachGradeDraft, [field]: event.target.value })}
                                  required
                                >
                                  <option value="">Select grade</option>
                                  {COACH_GRADES.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                                </select>
                              </div>
                            ))}
                            <button type="submit" className="btn btn-primary btn-sm" disabled={savingCoachGrades}>
                              {savingCoachGrades ? 'Saving…' : 'Save grades'}
                            </button>
                          </form>
                        </td>
                      </tr>
                    ) : null}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PlayerCardModal
        key={`${selected?.id || 'none'}-${seasonId || 'none'}`}
        player={selected}
        seasonId={seasonId}
        editable
        detailsEditable
        onClose={() => setSelected(null)}
        onSaved={updatePlayerRatings}
        onPlayerSaved={updatePlayerDetails}
      />
    </div>
  )
}
