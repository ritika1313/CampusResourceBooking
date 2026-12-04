import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  CalendarClock,
  CalendarPlus,
  ClipboardList,
  CalendarDays,
  ArrowRight,
  MapPin,
  Users,
  Loader2,
} from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'
import { getBookings, cancelBooking } from '../api/bookings'
import { getActiveResources } from '../api/resources'
import {
  BOOKING_STATUSES,
  RESOURCE_TYPES,
  displayUserName,
  formatDate,
  formatTimeRange,
  parseError,
  todayISO,
} from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'
import EmptyState from '../components/EmptyState'
import StatusBadge, { STATUS_DOT, STATUS_LABEL } from '../components/StatusBadge'
import Modal from '../components/Modal'

const quickLinks = [
  { to: '/bookings/new', label: 'New booking request', icon: CalendarPlus },
  { to: '/availability', label: 'Check room availability', icon: CalendarClock },
  { to: '/resources', label: 'Browse all resources', icon: Building2 },
  { to: '/bookings', label: 'Track all my bookings', icon: ClipboardList },
  { to: '/timetable', label: 'View class timetable', icon: CalendarDays },
]

export default function StudentDashboard() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useFetch(async () => {
    const [bookings, resources] = await Promise.all([getBookings(), getActiveResources()])
    return { bookings, resources }
  })

  const [toCancel, setToCancel] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [actionMsg, setActionMsg] = useState('')
  const [actionError, setActionError] = useState('')

  if (loading) return <Loading text="Loading student dashboard…" />
  if (error) return <ErrorAlert message={error} onRetry={reload} />

  const mine = data.bookings.filter((b) => b.requested_by === user.id)
  const countOf = (status) => mine.filter((b) => b.status === status).length

  const today = todayISO()
  const upcoming = mine
    .filter((b) => b.status === 'APPROVED' && b.date >= today)
    .sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))
    .slice(0, 4)

  const recent = mine.slice(0, 5)
  const featuredResources = data.resources.slice(0, 4)

  async function confirmCancel() {
    setCancelling(true)
    setActionError('')
    try {
      await cancelBooking(toCancel.id)
      setToCancel(null)
      setActionMsg('Booking request cancelled.')
      await reload()
    } catch (err) {
      setActionError(parseError(err).message)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${displayUserName(user)}`}
        subtitle={`Student Portal${user?.department ? ` · ${user.department}` : ''}`}
        actions={
          <>
            <Link to="/availability" className="btn-secondary">
              <CalendarClock className="h-4 w-4" /> Check Availability
            </Link>
            <Link to="/bookings/new" className="btn-primary">
              <CalendarPlus className="h-4 w-4" /> Request Booking
            </Link>
          </>
        }
      />

      <SuccessAlert message={actionMsg} />
      {!toCancel && <ErrorAlert message={actionError} />}

      {/* Status summary strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {BOOKING_STATUSES.map((s) => (
          <div key={s} className="panel px-5 py-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span className={`h-2 w-2 rounded-full ${STATUS_DOT[s]}`} />
              {STATUS_LABEL[s]}
            </p>
            <p className="mt-1.5 text-2xl font-bold text-navy-900">{countOf(s)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Upcoming approved */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Upcoming Approved Bookings</h2>
              <Link to="/bookings" className="text-xs font-medium text-teal-700 hover:underline">
                View schedule
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming approved slots"
                text="Approved bookings from today onward will appear here."
                action={
                  <Link to="/bookings/new" className="btn-primary btn-sm">
                    Book a facility
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{b.subject}</p>
                      <p className="text-xs text-slate-500">
                        {b.resource_name || `Resource #${b.resource}`}
                        {b.faculty_name ? ` · Faculty: ${b.faculty_name}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-800">{formatDate(b.date)}</p>
                      <p className="text-xs text-slate-500">{formatTimeRange(b.start_time, b.end_time)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent requests with rejection reason & cancel action */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">My Recent Booking Requests</h2>
              <Link to="/bookings" className="text-xs font-medium text-teal-700 hover:underline">
                View all ({mine.length})
              </Link>
            </div>
            {recent.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No booking requests yet"
                text="Submit a request to reserve a lab, classroom or seminar hall."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{b.subject}</p>
                        <StatusBadge status={b.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {b.resource_name || `Resource #${b.resource}`} · {formatDate(b.date)} ·{' '}
                        {formatTimeRange(b.start_time, b.end_time)}
                      </p>
                      {b.status === 'REJECTED' && b.rejection_reason && (
                        <p className="mt-1.5 rounded bg-red-50 px-2.5 py-1 text-xs text-red-700">
                          Reason: {b.rejection_reason}
                        </p>
                      )}
                    </div>
                    {b.status === 'PENDING' && (
                      <button
                        className="btn-secondary btn-sm text-red-700"
                        onClick={() => {
                          setActionError('')
                          setToCancel(b)
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: Campus resources snapshot & quick links */}
        <aside className="space-y-6">
          <section className="panel overflow-hidden">
            <h2 className="panel-title">Quick Actions</h2>
            <ul className="divide-y divide-slate-100">
              {quickLinks.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <Link to={to} className="flex items-center gap-3 px-5 py-3 text-sm text-slate-700 hover:bg-slate-50">
                    <Icon className="h-4 w-4 text-navy-600" />
                    <span className="flex-1">{label}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Available Facilities</h2>
              <Link to="/resources" className="text-xs font-medium text-teal-700 hover:underline">
                See all ({data.resources.length})
              </Link>
            </div>
            {featuredResources.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No active resources available.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {featuredResources.map((r) => (
                  <li key={r.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">{r.name}</p>
                      <span className="rounded bg-navy-50 px-2 py-0.5 text-[11px] font-medium text-navy-700">
                        {RESOURCE_TYPES[r.resource_type] || r.resource_type}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {r.location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" /> {r.capacity}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {toCancel && (
        <Modal
          title="Cancel booking request?"
          onClose={() => setToCancel(null)}
          footer={
            <>
              <button className="btn-secondary" onClick={() => setToCancel(null)}>
                Keep request
              </button>
              <button className="btn-danger" onClick={confirmCancel} disabled={cancelling}>
                {cancelling && <Loader2 className="h-4 w-4 animate-spin" />}
                Cancel booking
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            “{toCancel.subject}” on {formatDate(toCancel.date)} ({formatTimeRange(toCancel.start_time, toCancel.end_time)})
            will be cancelled.
          </p>
          <div className="mt-3">
            <ErrorAlert message={actionError} />
          </div>
        </Modal>
      )}
    </div>
  )
}
