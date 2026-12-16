import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Link } from 'react-router-dom'

const LINKS = [
  { to: '/fans', end: true, label: 'Dashboard' },
  { to: '/fans/roster', label: 'Roster / Coach' },
  { to: '/fans/schedule', label: 'Schedule' },
  { to: '/fans/transactions', label: 'Transactions' },
  { to: '/fans/standings', label: 'Standings' },
  { to: '/fans/playoffs', label: 'Playoffs' },
  { to: '/fans/awards', label: 'Awards' },
]

export default function FanLayout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="app-shell">
      <aside className={`side-nav${menuOpen ? ' is-menu-open' : ''}`}>
        <div className="side-nav-brand">
          <img className="logo" src="/pba-logo.png" alt="PBA logo" />
          <div className="sub">Fan Zone</div>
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
        <nav id="app-navigation">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-nav-footer">
          <Link to="/" className="btn btn-ghost" style={{ display: 'block', textAlign: 'center', color: 'white', borderColor: 'rgba(255,255,255,0.3)' }}>
            Home / Login
          </Link>
        </div>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
