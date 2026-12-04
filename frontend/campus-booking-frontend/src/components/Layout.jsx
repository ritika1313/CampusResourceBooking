import { useState } from 'react'
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  CalendarClock,
  CalendarPlus,
  ClipboardList,
  CalendarDays,
  ClipboardCheck,
  SlidersHorizontal,
  CalendarRange,
  Users,
  UserCircle,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ROLE_LABELS, displayUserName } from '../utils/format'

const mainLinks = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/resources', label: 'Resources', icon: Building2 },
  { to: '/availability', label: 'Check Availability', icon: CalendarClock },
  { to: '/bookings/new', label: 'New Booking', icon: CalendarPlus },
  { to: '/bookings', label: 'Bookings', icon: ClipboardList, end: true },
  { to: '/timetable', label: 'Timetable', icon: CalendarDays },
  { to: '/profile', label: 'My Profile', icon: UserCircle },
]

// Administrators get their own menu. They manage bookings; they do not make them.
const adminLinks = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/approvals', label: 'Booking Approvals', icon: ClipboardCheck },
  { to: '/admin/resources', label: 'Manage Resources', icon: SlidersHorizontal },
  { to: '/admin/timetable', label: 'Manage Timetable', icon: CalendarRange },
  { to: '/admin/groups', label: 'Student Groups', icon: Users },
  { to: '/profile', label: 'My Profile', icon: UserCircle },
]

function SidebarLink({ link, onClick }) {
  const Icon = link.icon
  return (
    <NavLink
      to={link.to}
      end={link.end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
          isActive
            ? 'bg-white/10 text-white shadow-[inset_3px_0_0_0_#2dd4bf]'
            : 'text-navy-200 hover:bg-white/5 hover:text-white'
        }`
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{link.label}</span>
    </NavLink>
  )
}

export default function Layout() {
  const { user, logout, isAdmin, isFaculty } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    await logout()
    navigate('/login')
  }

  const displayName = displayUserName(user)
  const roleLabel = isAdmin ? 'Administrator' : ROLE_LABELS[user?.role] || user?.role || 'User'
  const roleBadgeClass = isAdmin
    ? 'bg-teal-50 text-teal-800 border-teal-200'
    : isFaculty
      ? 'bg-navy-50 text-navy-800 border-navy-200'
      : 'bg-slate-100 text-slate-700 border-slate-200'

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500/20 text-teal-400">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight">
            {isAdmin ? 'Admin Console' : 'Campus Booking'}
          </p>
          <p className="text-xs text-navy-300">
            {isAdmin ? 'Campus Booking System' : 'Labs & Facilities'}
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-navy-400">
          {isAdmin ? 'Administration' : 'Workspace'}
        </p>
        {(isAdmin ? adminLinks : mainLinks).map((link) => (
          <SidebarLink key={link.to} link={link} onClick={() => setMenuOpen(false)} />
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <Link
          to="/profile"
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/5"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-semibold text-white">
            {(displayName[0] || 'U').toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{displayName}</p>
            <p className="truncate text-[11px] text-navy-300">{roleLabel}</p>
          </div>
        </Link>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-navy-900/60 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-64 shadow-xl">
            {sidebar}
            <button
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-navy-200 hover:bg-white/10 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="hidden text-sm font-medium text-slate-500 sm:block">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/profile" className="hidden items-center gap-2.5 text-right sm:flex">
              <div>
                <p className="text-sm font-semibold text-slate-900">{displayName}</p>
                <p className="text-xs text-slate-500">
                  {user?.department || 'Campus Member'}
                </p>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${roleBadgeClass}`}>
                {roleLabel}
              </span>
            </Link>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="btn-secondary btn-sm"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
