import { useEffect, useState } from 'react'
import { NavLink, Outlet, Navigate, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { unwrapList } from '../utils/helpers'

const LINKS = [
  { to: '/team', end: true, label: 'Dashboard' },
  { to: '/team/roster', label: 'Roster' },
  { to: '/team/coach-staff', label: 'Coach/Staff' },
  { to: '/team/contracts', label: 'Contracts' },
  { to: '/team/trade', label: 'Trade' },
  { to: '/team/free-agent', label: 'Free Agent' },
  { to: '/team/coach-free-agent', label: 'Coach/Staff FA' },
  { to: '/team/transactions', label: 'Transactions' },
  { to: '/team/schedule', label: 'Schedule' },
  { to: '/team/standings', label: 'Standings' },
  { to: '/team/draft-picks', label: 'Draft Picks' },
  { to: '/team/awards', label: 'Awards' },
]

export default function TeamLayout() {
  const { user, logout, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [accountTeamName, setAccountTeamName] = useState('')
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [showNotifications, setShowNotifications] = useState(false)
  const [notificationError, setNotificationError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (user?.team_name || !user?.team_id) return
    let active = true
    api
      .get('/teams')
      .then((response) => {
        const team = unwrapList(response.data).find(
          (item) => Number(item.id) === Number(user.team_id)
        )
        if (active) setAccountTeamName(team?.name || '')
      })
      .catch(() => {
        if (active) setAccountTeamName('')
      })
    return () => {
      active = false
    }
  }, [user?.team_id, user?.team_name])

  useEffect(() => {
    if (!user?.team_id) return
    let active = true
    const loadNotifications = async () => {
      try {
        const { data } = await api.get('/team/notifications')
        if (!active) return
        setNotifications(data.notifications || [])
        setUnreadCount(data.unread_count || 0)
        setNotificationError('')
      } catch {
        if (active) setNotificationError('Unable to load trade notifications.')
      }
    }
    loadNotifications()
    const timer = window.setInterval(loadNotifications, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [user?.team_id])

  async function openNotification(notification) {
    setNotificationError('')
    try {
      await api.post(`/team/notifications/${notification.id}/read`)
      setNotifications((current) => current.map((item) =>
        item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item
      ))
      if (!notification.read_at) setUnreadCount((count) => Math.max(0, count - 1))
      setShowNotifications(false)
      navigate(`/team/transactions?trade=${notification.trade_id}`)
    } catch {
      setNotificationError('Unable to open this notification. Please try again.')
    }
  }

  if (!isAuthenticated) return <Navigate to="/" replace />
  if (user?.role !== 'team') {
    if (user?.role === 'admin') return <Navigate to="/admin" replace />
    return <Navigate to="/" replace />
  }

  return (
    <div className="app-shell">
      <aside className={`side-nav${menuOpen ? ' is-menu-open' : ''}`}>
        <div className="side-nav-brand">
          <img className="logo" src="/pba-logo.png" alt="PBA logo" />
          <div className="sub">Team Front Office</div>
          <div className="team-front-office-name">
            {user?.team_name || accountTeamName || (user?.team_id ? 'Loading team…' : '')}
          </div>
          <button
            type="button"
            className="side-nav-toggle"
            aria-controls="app-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>
        {user?.name ? <div className="side-nav-user">{user.name}</div> : null}
        <nav id="app-navigation">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-nav-footer">
          <button type="button" className="btn btn-danger" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>
      <main className="main-content">
        <div className="team-topbar">
          <div className="team-notifications team-notifications-top">
            <button
              type="button"
              className="team-notification-bell team-notification-bell-icon"
              aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              aria-expanded={showNotifications}
              onClick={() => setShowNotifications((show) => !show)}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21h4" />
              </svg>
              {unreadCount > 0 ? <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
            </button>
            {showNotifications ? (
              <div className="team-notification-panel">
                <strong>Notifications</strong>
                {notificationError ? <div className="notification-error">{notificationError}</div> : null}
                {notifications.length === 0 ? <p>No trade notifications.</p> : (
                  <ul>
                    {notifications.map((notification) => (
                      <li key={notification.id}>
                        <button
                          type="button"
                          className={notification.read_at ? '' : 'unread'}
                          onClick={() => openNotification(notification)}
                        >
                          {notification.title ? <strong>{notification.title}</strong> : null}
                          <span>{notification.message}</span>
                          <small>{new Date(notification.created_at).toLocaleString()}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </div>
        <Outlet />
      </main>
    </div>
  )
}
