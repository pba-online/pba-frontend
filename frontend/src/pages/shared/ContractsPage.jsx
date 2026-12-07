import { useEffect, useMemo, useState } from 'react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import { formatMoney, unwrapList } from '../../utils/helpers'

export default function ContractsPage({ fixedTeamId = null, title = 'Contracts' }) {
  const [type, setType] = useState('player')
  const [teamId, setTeamId] = useState(fixedTeamId || '')
  const [teams, setTeams] = useState([])
  const [contracts, setContracts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [draftYears, setDraftYears] = useState([])
  const [draftSignedDate, setDraftSignedDate] = useState('')
  const [draftDuration, setDraftDuration] = useState(1)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    if (fixedTeamId) return
    api
      .get('/teams')
      .then((res) => setTeams(unwrapList(res.data)))
      .catch(() => setTeams([]))
  }, [fixedTeamId])

  useEffect(() => {
    setLoading(true)
    setError('')
    const params = { type }
    if (fixedTeamId) params.team_id = fixedTeamId
    else if (teamId) params.team_id = teamId

    api
      .get('/contracts', { params })
      .then((res) => setContracts(unwrapList(res.data)))
      .catch(() => {
        setError('Unable to load contracts')
        setContracts([])
      })
      .finally(() => setLoading(false))
  }, [type, teamId, fixedTeamId])

  const grouped = useMemo(() => {
    const map = new Map()
    contracts.forEach((c) => {
      const key = c.team_id || c.team?.id || 'unknown'
      const label = c.team?.name || c.team_name || `Team ${key}`
      if (!map.has(key)) map.set(key, { label, items: [] })
      map.get(key).items.push(c)
    })
    return Array.from(map.values())
  }, [contracts])

  function yearsFor(contract) {
    return (
      contract.years ||
      contract.contract_years ||
      contract.salaries ||
      []
    )
  }

  function openEditor(contract) {
    const years = yearsFor(contract)
    const yearsByNumber = new Map(years.map((year, index) => [
      Number(year.year_number || index + 1),
      year,
    ]))
    setEditing(contract)
    setDraftYears(Array.from({ length: 5 }, (_, index) => {
      const yearNumber = index + 1
      const year = yearsByNumber.get(yearNumber)
      return {
        ...year,
        year_number: yearNumber,
        salary: year?.salary ?? year?.amount ?? '',
      }
    }))
    setDraftSignedDate(contract.signed_date || '')
    setDraftDuration(Math.max(1, Math.min(5, years.length || 1)))
    setEditError('')
  }

  async function saveContract(event) {
    event.preventDefault()
    setSaving(true)
    setEditError('')
    try {
      const years = draftYears.slice(0, draftDuration).map((year) => ({
        year_number: year.year_number,
        salary: Number(year.salary),
      }))
      const { data } = await api.put(`/contracts/${editing.id}`, {
        signed_date: draftSignedDate || null,
        years,
      })
      const savedYears = data.contract.years
      setContracts((current) => current.map((contract) => contract.id === editing.id
        ? {
            ...contract,
            years: savedYears,
            contract_years: savedYears,
            years_count: savedYears.length,
            signed_date: data.contract.signed_date,
            total_salary: data.contract.total_salary,
            total: data.contract.total_salary,
            full_contract_salary: data.contract.total_salary,
          }
        : contract))
      setEditing(null)
    } catch (saveError) {
      setEditError(saveError.response?.data?.message || 'Unable to save this contract.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader title={title} subtitle="Year-by-year salaries grouped by team." />
      {error ? <div className="error-banner">{error}</div> : null}

      <div className="toggle-group">
        <button type="button" className={type === 'player' ? 'active' : ''} onClick={() => setType('player')}>
          Players
        </button>
        <button type="button" className={type === 'coach' ? 'active' : ''} onClick={() => setType('coach')}>
          Coaches
        </button>
      </div>

      {!fixedTeamId ? (
        <div className="filters-row">
          <div className="filter-group">
            <label htmlFor="contract-team">Team</label>
            <select
              id="contract-team"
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
      ) : null}

      {loading ? (
        <div className="loading">Loading…</div>
      ) : grouped.length === 0 ? (
        <div className="panel empty-state">No data</div>
      ) : (
        grouped.map((group) => (
          <div className="panel contract-group" key={group.label}>
            <h3>{group.label}</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Signed</th>
                    <th>Years</th>
                    <th>Yearly salaries</th>
                    <th>Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {group.items.map((c) => {
                    const years = yearsFor(c)
                    const name =
                      c.player?.name ||
                      c.coach?.name ||
                      c.name ||
                      c.person_name ||
                      '—'
                    return (
                      <tr key={c.id}>
                        <td>{name}</td>
                        <td>{c.signed_date || '—'}</td>
                        <td>{c.years_count || years.length || c.length || '—'}</td>
                        <td>
                          {years.length === 0
                            ? formatMoney(c.salary || c.annual_salary)
                            : years
                                .map((y, index) => {
                                  const yr = y.year || y.season || y.season_year || `Year ${y.year_number || index + 1}`
                                  const sal = y.salary ?? y.amount
                                  return `${yr}: ${formatMoney(sal)}`
                                })
                                .join(' · ')}
                        </td>
                        <td>{formatMoney(c.total_salary || c.total || c.full_contract_salary)}</td>
                        <td>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEditor(c)}>
                            Edit
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}

      {editing ? (
        <div className="modal-backdrop" onClick={() => !saving && setEditing(null)} role="presentation">
          <section
            className="contract-edit-modal panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Edit ${editing.name} contract`}
            onClick={(event) => event.stopPropagation()}
          >
            <h2>Edit {editing.name} contract</h2>
            {editError ? <div className="error-banner">{editError}</div> : null}
            <form onSubmit={saveContract}>
              <div className="form-field">
                <label htmlFor={`contract-${editing.id}-signed-date`}>Date signed</label>
                <input
                  id={`contract-${editing.id}-signed-date`}
                  type="date"
                  value={draftSignedDate}
                  onChange={(event) => setDraftSignedDate(event.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor={`contract-${editing.id}-duration`}>Contract length</label>
                <select
                  id={`contract-${editing.id}-duration`}
                  value={draftDuration}
                  onChange={(event) => setDraftDuration(Number(event.target.value))}
                >
                  {Array.from({ length: 5 }, (_, index) => index + 1).map((years) => (
                    <option key={years} value={years}>{years} {years === 1 ? 'year' : 'years'}</option>
                  ))}
                </select>
              </div>
              {draftYears.map((year, index) => (
                <div className="form-field" key={year.year_number}>
                  <label htmlFor={`contract-${editing.id}-year-${year.year_number}`}>
                    Year {index + 1} salary
                  </label>
                  <input
                    id={`contract-${editing.id}-year-${year.year_number}`}
                    type="number"
                    min="0"
                    max="2000000000"
                    step="1"
                    value={year.salary}
                    onChange={(event) => setDraftYears((current) => current.map((item) =>
                      item.year_number === year.year_number ? { ...item, salary: event.target.value } : item
                    ))}
                    disabled={index >= draftDuration}
                    required={index < draftDuration}
                  />
                </div>
              ))}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save contract'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  )
}
