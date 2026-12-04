import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ClipboardList, CalendarPlus, Loader2, Search } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'
import { getBookings, cancelBooking } from '../api/bookings'
import { BOOKING_STATUSES, formatDate, formatTimeRange, parseError } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'
import EmptyState from '../components/EmptyState'
import StatusBadge, { STATUS_LABEL } from '../components/StatusBadge'
import Modal from '../components/Modal'

export default function MyBookings() {
  const { user, isFaculty } = useAuth()
  const location = useLocation()
  const { data: bookings, loading, error, reload } = useFetch(getBookings)

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [scopeFilter, setScopeFilter] = useState('ALL') // ALL | MINE | ASSIGNED (for Faculty)
  const [search, setSearch] = useState('')
  const [toCancel, setToCancel] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [message, setMessage] = useState(
    location.state?.created ? 'Booking request submitted. It is now pending review.' : ''
  )
  const [actionError, setActionError] = useState('')

  // Non-admins receive own bookings (plus assigned student bookings for faculty).
  // For admins visiting /bookings, keep only their own requests (all requests are on /admin/approvals).
  const baseBookings = useMemo(() => {
    if (!bookings) return []
    if (isFaculty) {
      if (scopeFilter === 'MINE') return bookings.filter((b) => b.requested_by === user.id)
      if (scopeFilter === 'ASSIGNED') {
        return bookings.filter((b) => b.faculty === user.id && b.requested_by !== user.id)
      }
      return bookings
    }
    return bookings.filter((b) => b.requested_by === user.id)
  }, [bookings, isFaculty, scopeFilter, user.id])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return baseBookings.filter((b) => {
      const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter
      const matchesSearch =
        !q ||
        b.subject.toLowerCase().includes(q) ||
        (b.resource_name || '').toLowerCase().includes(q) ||
        (b.requested_by_name || '').toLowerCase().includes(q) ||
        (b.faculty_name || '').toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [baseBookings, statusFilter, search])

  if (loading) return <Loading text="Loading bookings…" />
  if (error) return <ErrorAlert message={error} onRetry={reload} />

  const countOf = (status) => baseBookings.filter((b) => b.status === status).length

  async function confirmCancel() {
    setCancelling(true)
    setActionError('')
    try {
      await cancelBooking(toCancel.id)
      setToCancel(null)
      setMessage('Booking request cancelled.')
      await reload()
    } catch (err) {
      setActionError(parseError(err).message)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={isFaculty ? 'My & Assigned Bookings' : 'My Bookings'}
        subtitle={
          isFaculty
            ? 'Track your personal booking requests and student requests assigned to you.'
            : 'Track your submitted requests, review decisions and cancel pending requests.'
        }
        actions={
          <Link to="/bookings/new" className="btn-primary">
            <CalendarPlus className="h-4 w-4" /> New Booking
          </Link>
        }
      />

      <SuccessAlert message={message} />
      {!toCancel && <ErrorAlert message={actionError} />}

      {/* Filter bar */}
      <div className="panel space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Search subject, resource or faculty…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {isFaculty && (
            <div className="flex gap-1.5">
              {[
                ['ALL', 'All Related'],
                ['MINE', 'My Requests'],
                ['ASSIGNED', 'Assigned to Me'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setScopeFilter(key)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    scopeFilter === key
                      ? 'border-teal-700 bg-teal-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {['ALL', ...BOOKING_STATUSES].map((s) => {
            const active = statusFilter === s
            const count = s === 'ALL' ? baseBookings.length : countOf(s)
            return (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-navy-800 bg-navy-800 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s === 'ALL' ? 'All' : STATUS_LABEL[s]} <span className="opacity-75">({count})</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Empty state */}
      {visible.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={ClipboardList}
            title={baseBookings.length === 0 ? 'No bookings yet' : 'No matching bookings'}
            text={
              baseBookings.length === 0
                ? 'Submit a booking request to see it tracked here.'
                : 'Try switching status tabs or clearing your search.'
            }
            action={
              baseBookings.length === 0 && (
                <Link to="/bookings/new" className="btn-primary btn-sm">
                  Make a booking request
                </Link>
              )
            }
          />
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="panel hidden overflow-x-auto md:block">
            <table className="min-w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3">Subject &amp; Details</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((b) => {
                  const isOwner = b.requested_by === user.id
                  return (
                    <tr key={b.id} className="align-top hover:bg-slate-50/50">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{b.subject}</p>
                        <p className="mt-0.5 max-w-sm text-xs text-slate-500">{b.purpose}</p>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                          {!isOwner && b.requested_by_name && (
                            <span>Requester: {b.requested_by_name}</span>
                          )}
                          {b.faculty_name && <span>Faculty: {b.faculty_name}</span>}
                          {b.student_group_code && <span>Group: {b.student_group_code}</span>}
                        </div>
                        {b.status === 'REJECTED' && b.rejection_reason && (
                          <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                            <span className="font-semibold">Rejection reason:</span> {b.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800">{b.resource_name || `Resource #${b.resource}`}</p>
                        {b.resource_location && (
                          <p className="text-xs text-slate-500">{b.resource_location}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        <p className="font-medium">{formatDate(b.date)}</p>
                        <p className="text-xs text-slate-500">{formatTimeRange(b.start_time, b.end_time)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={b.status} />
                        {b.reviewed_by_name && (
                          <p className="mt-1 text-[11px] text-slate-400">By {b.reviewed_by_name}</p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isOwner && b.status === 'PENDING' ? (
                          <button
                            className="btn-secondary btn-sm text-red-700"
                            onClick={() => {
                              setActionError('')
                              setToCancel(b)
                            }}
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {visible.map((b) => {
              const isOwner = b.requested_by === user.id
              return (
                <div key={b.id} className="panel space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{b.subject}</h3>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {b.resource_name} · {formatDate(b.date)} · {formatTimeRange(b.start_time, b.end_time)}
                  </p>
                  <p className="text-xs text-slate-500">{b.purpose}</p>
                  {b.status === 'REJECTED' && b.rejection_reason && (
                    <p className="rounded bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                      Reason: {b.rejection_reason}
                    </p>
                  )}
                  {isOwner && b.status === 'PENDING' && (
                    <div className="pt-1">
                      <button
                        className="btn-secondary btn-sm w-full text-red-700"
                        onClick={() => {
                          setActionError('')
                          setToCancel(b)
                        }}
                      >
                        Cancel request
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      {toCancel && (
        <Modal
          title="Cancel this booking?"
          onClose={() => setToCancel(null)}
          footer={
            <>
              <button className="btn-secondary" onClick={() => setToCancel(null)}>
                Keep booking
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
            will be cancelled. Only pending bookings can be cancelled.
          </p>
          <div className="mt-3">
            <ErrorAlert message={actionError} />
          </div>
        </Modal>
      )}
    </div>
  )
}
