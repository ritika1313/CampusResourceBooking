import { Link } from 'react-router-dom'
import {
  ClipboardCheck,
  BarChart3,
  SlidersHorizontal,
  CalendarRange,
  Users,
  ArrowRight,
} from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { getAdminDashboard, getBookings } from '../api/bookings'
import { BOOKING_STATUSES, RESOURCE_TYPES, formatDate, formatTimeRange } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import EmptyState from '../components/EmptyState'
import { STATUS_DOT, STATUS_LABEL } from '../components/StatusBadge'

export default function AdminDashboard() {
  const { data, loading, error, reload } = useFetch(async () => {
    const [stats, bookings] = await Promise.all([getAdminDashboard(), getBookings()])
    return { stats, bookings }
  })

  if (loading) return <Loading text="Loading admin dashboard…" />
  if (error) return <ErrorAlert message={error} onRetry={reload} />

  const { stats, bookings } = data

  const statusCounts = {
    PENDING: stats.pending_bookings,
    APPROVED: stats.approved_bookings,
    REJECTED: stats.rejected_bookings,
    CANCELLED: stats.cancelled_bookings,
  }

  const usage = stats.resource_usage || []
  const maxTotal = Math.max(1, ...usage.map((u) => u.total_requests))
  const pendingList = bookings.filter((b) => b.status === 'PENDING').slice(0, 5)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrator Dashboard"
        subtitle="Real-time overview of campus facilities, users, timetable and booking approvals."
        actions={
          <>
            <Link to="/admin/resources" className="btn-secondary">
              <SlidersHorizontal className="h-4 w-4" /> Manage Resources
            </Link>
            <Link to="/admin/approvals" className="btn-primary">
              <ClipboardCheck className="h-4 w-4" /> Review Queue ({stats.pending_bookings})
            </Link>
          </>
        }
      />

      {/* Primary KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="panel px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active Resources</p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">
            {stats.active_resources}{' '}
            <span className="text-sm font-normal text-slate-400">/ {stats.total_resources}</span>
          </p>
        </div>
        <div className="panel px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Bookings</p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">{stats.total_bookings}</p>
        </div>
        <Link to="/admin/approvals" className="panel border-amber-200 bg-amber-50/70 px-5 py-4 transition-colors hover:bg-amber-100/70">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Awaiting Approval</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-900">{stats.pending_bookings}</p>
        </Link>
        <div className="panel px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Users &amp; Schedule</p>
          <p className="mt-1.5 text-2xl font-bold text-navy-900">{stats.total_users}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {stats.student_count} students · {stats.faculty_count} faculty · {stats.active_timetable_entries} classes
          </p>
        </div>
      </div>

      {/* Status distribution */}
      <section className="panel p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Booking Status Breakdown</h2>
        {stats.total_bookings === 0 ? (
          <p className="text-sm text-slate-500">No bookings recorded yet.</p>
        ) : (
          <>
            <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
              {BOOKING_STATUSES.map((s) => (
                <div
                  key={s}
                  className={STATUS_DOT[s]}
                  style={{ width: `${(statusCounts[s] / stats.total_bookings) * 100}%` }}
                  title={`${STATUS_LABEL[s]}: ${statusCounts[s]}`}
                />
              ))}
            </div>
            <div className="mt-3.5 flex flex-wrap gap-x-8 gap-y-2">
              {BOOKING_STATUSES.map((s) => (
                <div key={s} className="flex items-center gap-2 text-sm text-slate-600">
                  <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[s]}`} />
                  <span>{STATUS_LABEL[s]}</span>
                  <span className="font-semibold text-slate-900">{statusCounts[s]}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* ORM Resource Usage table */}
        <section className="panel overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Resource Utilization</h2>
            <Link to="/admin/resources" className="text-xs font-medium text-teal-700 hover:underline">
              Manage resources
            </Link>
          </div>
          {usage.length === 0 ? (
            <EmptyState icon={BarChart3} title="No resources yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-2.5">Resource</th>
                    <th className="px-4 py-2.5">Total Requests</th>
                    <th className="px-4 py-2.5 text-center">Approved</th>
                    <th className="px-4 py-2.5 text-center">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usage.map((u) => (
                    <tr key={u.id} className={u.is_active ? '' : 'bg-slate-50/70 text-slate-400'}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">
                          {u.name}
                          {!u.is_active && (
                            <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              Inactive
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {RESOURCE_TYPES[u.resource_type] || u.resource_type}
                        </p>
                      </td>
                      <td className="w-44 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-teal-600"
                              style={{ width: `${(u.total_requests / maxTotal) * 100}%` }}
                            />
                          </div>
                          <span className="w-6 text-right text-xs font-semibold text-slate-700">
                            {u.total_requests}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-medium text-emerald-700">{u.approved_count}</td>
                      <td className="px-4 py-3 text-center font-medium text-amber-700">{u.pending_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right column: Pending queue & admin tools */}
        <div className="space-y-6 lg:col-span-2">
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Pending Requests</h2>
              <Link to="/admin/approvals" className="text-xs font-medium text-teal-700 hover:underline">
                Review all
              </Link>
            </div>
            {pendingList.length === 0 ? (
              <EmptyState icon={ClipboardCheck} title="All caught up" text="No pending requests waiting for review." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {pendingList.map((b) => (
                  <li key={b.id} className="px-5 py-3">
                    <p className="text-sm font-semibold text-slate-900">{b.subject}</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {b.resource_name} · {b.requested_by_name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatDate(b.date)} · {formatTimeRange(b.start_time, b.end_time)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel overflow-hidden">
            <h2 className="panel-title">Admin Management</h2>
            <ul className="divide-y divide-slate-100">
              <li>
                <Link to="/admin/resources" className="flex items-center gap-3 px-5 py-3 text-sm text-slate-700 hover:bg-slate-50">
                  <SlidersHorizontal className="h-4 w-4 text-navy-600" />
                  <span className="flex-1">Manage Resources &amp; Reactivate</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              </li>
              <li>
                <Link to="/admin/timetable" className="flex items-center gap-3 px-5 py-3 text-sm text-slate-700 hover:bg-slate-50">
                  <CalendarRange className="h-4 w-4 text-navy-600" />
                  <span className="flex-1">Manage Timetable ({stats.active_timetable_entries} active)</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              </li>
              <li>
                <Link to="/admin/groups" className="flex items-center gap-3 px-5 py-3 text-sm text-slate-700 hover:bg-slate-50">
                  <Users className="h-4 w-4 text-navy-600" />
                  <span className="flex-1">Manage Student Groups ({stats.active_student_groups} active)</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
