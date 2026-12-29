export function formatMoney(value) {
  if (value == null || value === '') return '—'
  const num = Number(value)
  if (Number.isNaN(num)) return String(value)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(num)
}

export function playerPhoto(player) {
  return player?.photo_url || '/players/default.png'
}

export function unwrapList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.data)) return data.data
  return []
}

export function getSeasonDateRange(season) {
  const years = String(season?.season_year || '').match(/\d{4}/g) || []
  const firstYear = years[0]
  const lastYear = years[1] || firstYear
  const conference = season?.conferences?.find((item) => item.status === 'active' && item.is_current)
    || season?.conferences?.find((item) => item.sort_order === 1)
    || season?.conference
  return {
    start: conference?.start_date || (firstYear ? `${firstYear}-01-01` : ''),
    end: conference?.end_date || (lastYear ? `${lastYear}-12-31` : ''),
  }
}

export function getSeasonCalendarDate(season, games = []) {
  const range = getSeasonDateRange(season)
  if (range.start) return range.start
  const gameDates = games
    .map((game) => game.date || game.game_date?.slice(0, 10))
    .filter(Boolean)
    .sort()
  return gameDates[0] || ''
}

export function formatTime12(value) {
  const text = String(value || '').trim()
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(text)
  if (!match) return text

  const hour = Number(match[1])
  const minute = match[2]
  if (hour < 0 || hour > 23) return text
  const period = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12
  return `${displayHour}:${minute} ${period}`
}

export function parseScheduleTimes(value) {
  const entries = String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
  if (entries.length === 0) throw new Error('Enter at least one tip-off time, such as 7:00 PM.')

  return entries.map((entry) => {
    const twelveHour = /^(\d{1,2})(?::([0-5]\d))?\s*(AM|PM)$/i.exec(entry)
    if (twelveHour) {
      const hour = Number(twelveHour[1])
      if (hour < 1 || hour > 12) throw new Error(`Invalid time "${entry}". Use 12-hour time, such as 7:00 PM.`)
      const minute = twelveHour[2] || '00'
      const suffix = twelveHour[3].toUpperCase()
      const hour24 = (hour % 12) + (suffix === 'PM' ? 12 : 0)
      return `${String(hour24).padStart(2, '0')}:${minute}`
    }

    const twentyFourHour = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(entry)
    if (twentyFourHour) {
      return `${twentyFourHour[1].padStart(2, '0')}:${twentyFourHour[2]}`
    }

    throw new Error(`Invalid time "${entry}". Use 12-hour time, such as 7:00 PM.`)
  })
}

export const RATING_KEYS = [
  { key: 'overall', label: 'Overall' },
  { key: 'inside_scoring', label: 'Inside Scoring' },
  { key: 'mid_range', label: 'Mid-Range' },
  { key: 'three_point', label: '3PT' },
  { key: 'free_throw', label: 'FT' },
  { key: 'finishing', label: 'Finishing' },
  { key: 'dunking', label: 'Dunking' },
  { key: 'passing', label: 'Passing' },
  { key: 'ball_handling', label: 'Ball Handling' },
  { key: 'perimeter_defense', label: 'Perimeter Defense' },
  { key: 'interior_defense', label: 'Interior Defense' },
  { key: 'stealing', label: 'Stealing' },
  { key: 'blocking', label: 'Blocking' },
  { key: 'offensive_rebound', label: 'Offensive Rebound' },
  { key: 'defensive_rebound', label: 'Defensive Rebound' },
  { key: 'speed', label: 'Speed' },
  { key: 'acceleration', label: 'Accel' },
  { key: 'strength', label: 'Strength' },
  { key: 'stamina', label: 'Stamina' },
  { key: 'vertical', label: 'Vertical' },
  { key: 'consistency', label: 'Consistency' },
]

export const PLAYER_TYPES = [
  '3PT', 'Mid Range', 'Handoff', 'Cutter', 'Guard Post Up', 'Post Up High',
  'Post Up Low', 'P&R Roll Man', 'P&R Wing', 'P&R Point', 'P&R Ball Handler',
  'Isolation', 'Isolation Point', 'Isolation Wing', 'Playmaker', 'Finisher',
  'Slasher', 'Catch & Shoot', 'Interior Scorer', 'Rim Protector',
  'Perimeter Defender', 'Post Defense', 'Pick & Roll Defense', 'Help Defense',
  'Rebounder', 'Rebound Offense', 'Rebound Defense', 'Two-Way Player',
  '3&D Player', 'Stretch Big', 'Driving Dunk', 'Standing Dunk', 'Lob Threat',
  'Put Back',
]

const PLAYER_TYPE_ATTRIBUTE_BOOSTS = {
  '3PT': { three_point: 16 },
  'Mid Range': { mid_range: 16 },
  Handoff: { passing: 8, ball_handling: 6 },
  Cutter: { speed: 10, finishing: 10 },
  'Guard Post Up': { inside_scoring: 10, strength: 8 },
  'Post Up High': { inside_scoring: 12, passing: 6 },
  'Post Up Low': { inside_scoring: 14, strength: 8 },
  'P&R Roll Man': { finishing: 12, dunking: 12, interior_defense: 5 },
  'P&R Wing': { passing: 8, mid_range: 6, speed: 5 },
  'P&R Point': { passing: 12, ball_handling: 10 },
  'P&R Ball Handler': { passing: 12, ball_handling: 12 },
  Isolation: { ball_handling: 10, mid_range: 8 },
  'Isolation Point': { ball_handling: 12, passing: 6 },
  'Isolation Wing': { ball_handling: 8, three_point: 6, finishing: 6 },
  Playmaker: { passing: 14, ball_handling: 10, consistency: 5 },
  Finisher: { finishing: 14, dunking: 8 },
  Slasher: { speed: 10, finishing: 10, dunking: 8 },
  'Catch & Shoot': { three_point: 12, mid_range: 8 },
  'Interior Scorer': { inside_scoring: 14, finishing: 8 },
  'Rim Protector': { blocking: 14, interior_defense: 12 },
  'Perimeter Defender': { perimeter_defense: 14, stealing: 8, speed: 5 },
  'Post Defense': { interior_defense: 12, strength: 8 },
  'Pick & Roll Defense': { perimeter_defense: 8, interior_defense: 8 },
  'Help Defense': { interior_defense: 10, blocking: 6, consistency: 5 },
  Rebounder: { defensive_rebound: 12, offensive_rebound: 8 },
  'Rebound Offense': { offensive_rebound: 14, strength: 6 },
  'Rebound Defense': { defensive_rebound: 14, strength: 6 },
  'Two-Way Player': { perimeter_defense: 6, interior_defense: 6, consistency: 6 },
  '3&D Player': { three_point: 10, perimeter_defense: 10 },
  'Stretch Big': { three_point: 10, mid_range: 8, strength: 5 },
  'Driving Dunk': { dunking: 14, speed: 8, vertical: 8 },
  'Standing Dunk': { dunking: 14, strength: 8, vertical: 5 },
  'Lob Threat': { dunking: 12, vertical: 10, speed: 5 },
  'Put Back': { offensive_rebound: 10, finishing: 8, strength: 5 },
}

export function generateAutoAttributes(position, playerTypes, targetOverall) {
  const attributes = RATING_KEYS.filter(({ key }) => key !== 'overall').map(({ key }) => key)
  const profile = Object.fromEntries(attributes.map((key) => [key, 50]))
  const primaryPosition = String(position || '').split('/')[0].trim().toUpperCase()
  const boosts = {
    PG: { passing: 10, ball_handling: 12, speed: 8, three_point: 5, perimeter_defense: 4 },
    SG: { three_point: 9, mid_range: 6, speed: 7, ball_handling: 5, perimeter_defense: 4 },
    SF: { three_point: 5, speed: 5, finishing: 5, perimeter_defense: 5, defensive_rebound: 3 },
    PF: { inside_scoring: 8, strength: 8, offensive_rebound: 7, defensive_rebound: 7, interior_defense: 6 },
    C: { inside_scoring: 10, strength: 10, offensive_rebound: 8, defensive_rebound: 8, interior_defense: 8, blocking: 8 },
  }[primaryPosition] || {}

  Object.entries(boosts).forEach(([key, value]) => { profile[key] += value })
  ;(playerTypes || []).forEach((type) => {
    Object.entries(PLAYER_TYPE_ATTRIBUTE_BOOSTS[type] || {}).forEach(([key, value]) => {
      profile[key] += value
    })
  })

  const profileAverage = attributes.reduce((sum, key) => sum + profile[key], 0) / attributes.length
  const target = Math.max(0, Math.min(95, Math.round(Number(targetOverall) || 0)))
  const values = Object.fromEntries(attributes.map((key) => [
    key,
    Math.max(0, Math.min(95, Math.round(target + profile[key] - profileAverage))),
  ]))
  let remainder = target * attributes.length -
    attributes.reduce((sum, key) => sum + values[key], 0)
  while (remainder !== 0) {
    for (const key of attributes) {
      if (remainder === 0) break
      if (remainder > 0 && values[key] < 95) {
        values[key]++
        remainder--
      } else if (remainder < 0 && values[key] > 0) {
        values[key]--
        remainder++
      }
    }
  }

  const overall = Math.round(
    attributes.reduce((sum, key) => sum + values[key], 0) / attributes.length
  )
  return { ...values, overall }
}

export function getRatingValue(player, key) {
  const ratings = player?.ratings || player?.player_ratings || player
  const val = ratings?.[key]
  return val == null ? 0 : Number(val)
}
