import { useMemo, useState } from 'react'
import { ClipboardCheck, Check, X, Loader2, Search } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { getBookings, reviewBooking } from '../api/bookings'
import { BOOKING_STATUSES, formatDate, formatTimeRange, parseError, todayISO } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'
import EmptyState from '../components/EmptyState'
import StatusBadge, { STATUS_LABEL } from '../components/StatusBadge'
import Modal from '../components/Modal'

export default function AdminApprovals() {
  const { data: bookings, loading, error, reload } = useFetch(getBookings)

  const [statusFilter, setStatusFilter] = useState('PENDING')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState({ message: '', conflicts: [] })
  const [busyId, setBusyId] = useState(null)

  const [toReject, setToReject] = useState(null)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [rejecting, setRejecting] = useState(false)

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (bookings || []).filter((b) => {
      const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter
      const matchesSearch =
        !q ||
        b.subject.toLowerCase().includes(q) ||
        (b.resource_name || '').toLowerCase().includes(q) ||
        (b.requested_by_name || '').toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [bookings, statusFilter, search])

  if (loading) return <Loading text="Loading booking requests…" />
  if (error) return <ErrorAlert message={error} onRetry={reload} />

  const countOf = (status) => bookings.filter((b) => b.status === status).length

  async function handleApprove(booking) {
    setMessage('')
    setActionError({ message: '', conflicts: [] })
    setBusyId(booking.id)
    try {
      await reviewBooking(booking.id, 'APPROVE')
      setMessage(`“${booking.subject}” was approved.`)
      await reload()
    } catch (err) {
      const parsed = parseError(err)
      setActionError({ message: parsed.message, conflicts: parsed.conflicts })
    } finally {
      setBusyId(null)
    }
  }

  function openReject(booking) {
    setToReject(booking)
    setReason('')
    setReasonError('')
  }

  async function handleReject() {
    if (!reason.trim()) {
      setReasonError('Please enter a reason for rejecting this request.')
      return
    }
    setRejecting(true)
    setReasonError('')
    try {
      await reviewBooking(toReject.id, 'REJECT', reason.trim())
      setMessage(
        toReject.status === 'APPROVED'
          ? `Approval of “${toReject.subject}” was revoked.`
          : `“${toReject.subject}” was rejected.`
      )
      setToReject(null)
      await reload()
    } catch (err) {
      setReasonError(parseError(err).message)
    } finally {
      setRejecting(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Booking Approvals"
        subtitle="Review booking requests from students and faculty. Conflicts are re-checked before approval. Approved bookings can be revoked with a reason."
      />

      <SuccessAlert message={message} />
      <ErrorAlert message={actionError.message} conflicts={actionError.conflicts} />

      <div className="panel space-y-3 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by subject, resource or requester name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {['PENDING', ...BOOKING_STATUSES.filter((s) => s !== 'PENDING'), 'ALL'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                statusFilter === s
                  ? 'border-navy-800 bg-navy-800 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {s === 'ALL' ? 'All' : STATUS_LABEL[s]}{' '}
              <span className="opacity-75">({s === 'ALL' ? bookings.length : countOf(s)})</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={ClipboardCheck}
            title={statusFilter === 'PENDING' ? 'No pending requests' : 'Nothing to show'}
            text={
              statusFilter === 'PENDING'
                ? 'All pending booking requests have been reviewed.'
                : 'No bookings match your filters.'
            }
          />
        </div>
      ) : (
        <div className="panel divide-y divide-slate-100">
          {visible.map((b) => (
            <div key={b.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-navy-900">{b.subject}</h3>
                  <StatusBadge status={b.status} />
                </div>

                <p className="text-sm font-medium text-slate-700">
                  {b.resource_name || `Resource #${b.resource}`}
                  {b.resource_location ? ` (${b.resource_location})` : ''} · {formatDate(b.date)} ·{' '}
                  {formatTimeRange(b.start_time, b.end_time)}
                </p>

                <p className="text-sm text-slate-500">{b.purpose}</p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                  <span>
                    Requested by <strong className="text-slate-700">{b.requested_by_name}</strong> ({b.requested_by_role})
                  </span>
                  {b.faculty_name && (
                    <span>
                      Faculty: <strong className="text-slate-700">{b.faculty_name}</strong>
                    </span>
                  )}
                  {b.student_group_code && (
                    <span>
                      Group: <strong className="text-slate-700">{b.student_group_code}</strong>
                    </span>
                  )}
                </div>

                {b.status === 'REJECTED' && b.rejection_reason && (
                  <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                    <strong>Rejection reason:</strong> {b.rejection_reason}
                  </p>
                )}

                {b.reviewed_by_name && (
                  <p className="text-[11px] text-slate-400">Reviewed by {b.reviewed_by_name}</p>
                )}
              </div>

              {b.status === 'APPROVED' && b.date >= todayISO() && (
                <div className="flex gap-2">
                  <button className="btn-secondary btn-sm text-red-700" onClick={() => openReject(b)}>
                    <X className="h-3.5 w-3.5" /> Revoke
                  </button>
                </div>
              )}

              {b.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button
                    className="btn-success btn-sm"
                    onClick={() => handleApprove(b)}
                    disabled={busyId === b.id}
                  >
                    {busyId === b.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Approve
                  </button>
                  <button
                    className="btn-secondary btn-sm text-red-700"
                    onClick={() => openReject(b)}
                    disabled={busyId === b.id}
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {toReject && (
        <Modal
          title={toReject.status === 'APPROVED' ? 'Revoke approved booking' : 'Reject booking request'}
          onClose={() => setToReject(null)}
          footer={
            <>
              <button className="btn-secondary" onClick={() => setToReject(null)}>
                Cancel
              </button>
              <button className="btn-danger" onClick={handleReject} disabled={rejecting}>
                {rejecting && <Loader2 className="h-4 w-4 animate-spin" />}
                {toReject.status === 'APPROVED' ? 'Confirm Revoke' : 'Confirm Rejection'}
              </button>
            </>
          }
        >
          <p className="mb-3 text-sm text-slate-600">
            “{toReject.subject}” — {toReject.resource_name}, {formatDate(toReject.date)}
          </p>
          <label className="label" htmlFor="reason">
            {toReject.status === 'APPROVED' ? 'Reason for revoking *' : 'Reason for rejection *'}
          </label>
          <textarea
            id="reason"
            rows={3}
            className="input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain your decision. The requester will see this…"
          />
          {reasonError && <p className="field-error">{reasonError}</p>}
        </Modal>
      )}
    </div>
  )
}
