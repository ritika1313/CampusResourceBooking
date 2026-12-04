import { Link } from 'react-router-dom'
import {
  CalendarPlus,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  BookOpen,
  UserCheck,
  ArrowRight,
} from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'
import { getBookings, getTimetable } from '../api/bookings'
import { displayUserName, formatDate, formatTimeRange, todayISO } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import EmptyState from '../components/EmptyState'
import StatusBadge from '../components/StatusBadge'

export default function FacultyDashboard() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useFetch(async () => {
    const [bookings, timetable] = await Promise.all([
      getBookings(),
      getTimetable({ faculty: user.id }),
    ])
    return { bookings, timetable }
  }, [user.id])

  if (loading) return <Loading text="Loading faculty dashboard…" />
  if (error) return <ErrorAlert message={error} onRetry={reload} />

  const today = todayISO()
  const myOwnBookings = data.bookings.filter((b) => b.requested_by === user.id)
  const assignedStudentBookings = data.bookings.filter(
    (b) => b.faculty === user.id && b.requested_by !== user.id
  )
  const pendingCount = data.bookings.filter((b) => b.status === 'PENDING').length
  const upcomingAll = data.timetable.filter((t) => t.date >= today)
  const upcomingClasses = upcomingAll.slice(0, 5)

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${displayUserName(user)}`}
        subtitle={`Faculty Portal${user?.department ? ` · ${user.department}` : ''}`}
        actions={
          <>
            <Link to="/timetable" className="btn-secondary">
              <CalendarDays className="h-4 w-4" /> Full Timetable
            </Link>
            <Link to="/bookings/new" className="btn-primary">
              <CalendarPlus className="h-4 w-4" /> Book Classroom / Lab
            </Link>
          </>
        }
      />

      {/* Faculty KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="panel px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">My Bookings</p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">{myOwnBookings.length}</p>
        </div>
        <div className="panel px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Assigned Student Requests</p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">{assignedStudentBookings.length}</p>
        </div>
        <div className="panel px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pending Approval</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700">{pendingCount}</p>
        </div>
        <div className="panel px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Upcoming Classes</p>
          <p className="mt-1.5 text-2xl font-bold text-teal-700">{upcomingAll.length}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Assigned student bookings */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-teal-600" />
                <h2 className="text-sm font-semibold text-slate-900">Student Bookings Assigned to You</h2>
              </div>
              <Link to="/bookings" className="text-xs font-medium text-teal-700 hover:underline">
                View all
              </Link>
            </div>
            {assignedStudentBookings.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title="No assigned student requests"
                text="When a student selects you as faculty supervisor on a booking, it will appear here."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {assignedStudentBookings.slice(0, 5).map((b) => (
                  <li key={b.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{b.subject}</p>
                        <StatusBadge status={b.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Requested by <span className="font-medium text-slate-700">{b.requested_by_name}</span>
                        {' · '}
                        {b.resource_name}
                        {b.student_group_code ? ` · ${b.student_group_code}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDate(b.date)} · {formatTimeRange(b.start_time, b.end_time)}
                      </p>
                      {b.status === 'REJECTED' && b.rejection_reason && (
                        <p className="mt-1.5 rounded bg-red-50 px-2.5 py-1 text-xs text-red-700">
                          Reason: {b.rejection_reason}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Personal bookings */}
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-navy-600" />
                <h2 className="text-sm font-semibold text-slate-900">My Personal Booking Requests</h2>
              </div>
              <Link to="/bookings" className="text-xs font-medium text-teal-700 hover:underline">
                Manage bookings
              </Link>
            </div>
            {myOwnBookings.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No personal bookings yet"
                text="Book extra lecture halls, labs or equipment for makeup sessions and events."
                action={
                  <Link to="/bookings/new" className="btn-primary btn-sm">
                    Create booking
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {myOwnBookings.slice(0, 5).map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{b.subject}</p>
                      <p className="text-xs text-slate-500">
                        {b.resource_name} · {formatDate(b.date)} · {formatTimeRange(b.start_time, b.end_time)}
                      </p>
                      {b.status === 'REJECTED' && b.rejection_reason && (
                        <p className="mt-1 text-xs text-red-700">Reason: {b.rejection_reason}</p>
                      )}
                    </div>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: Faculty timetable + quick links */}
        <aside className="space-y-6">
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-navy-600" />
                <h2 className="text-sm font-semibold text-slate-900">Your Scheduled Classes</h2>
              </div>
              <Link to="/timetable" className="text-xs font-medium text-teal-700 hover:underline">
                All
              </Link>
            </div>
            {upcomingClasses.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No upcoming timetable classes assigned to your account.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingClasses.map((t) => (
                  <li key={t.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{t.subject}</p>
                      <span className="rounded bg-navy-50 px-2 py-0.5 text-[11px] font-medium text-navy-700">
                        {t.class_type === 'MAKEUP' ? 'Makeup' : 'Regular'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {t.resource_name} · {t.group_code || t.group_name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatDate(t.date)} · {formatTimeRange(t.start_time, t.end_time)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel overflow-hidden">
            <h2 className="panel-title">Faculty Shortcuts</h2>
            <ul className="divide-y divide-slate-100">
              <li>
                <Link to="/availability" className="flex items-center gap-3 px-5 py-3 text-sm text-slate-700 hover:bg-slate-50">
                  <CalendarClock className="h-4 w-4 text-navy-600" />
                  <span className="flex-1">Check room availability</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              </li>
              <li>
                <Link to="/bookings/new" className="flex items-center gap-3 px-5 py-3 text-sm text-slate-700 hover:bg-slate-50">
                  <CalendarPlus className="h-4 w-4 text-navy-600" />
                  <span className="flex-1">Request makeup class room</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
