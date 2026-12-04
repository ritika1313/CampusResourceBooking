import { useMemo, useState } from 'react'
import { Plus, Pencil, PowerOff, RotateCcw, CalendarRange, Loader2, Search } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { getFacultyList } from '../api/auth'
import { getAllResources } from '../api/resources'
import {
  getAdminTimetable,
  getAdminStudentGroups,
  createTimetableEntry,
  updateTimetableEntry,
  deactivateTimetableEntry,
} from '../api/bookings'
import { formatDate, formatTimeRange, parseError, todayISO } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'

const emptyForm = {
  resource: '',
  faculty: '',
  student_group: '',
  subject: '',
  class_type: 'REGULAR',
  date: todayISO(),
  start_time: '',
  end_time: '',
}

export default function AdminTimetable() {
  const { data, loading, error, reload } = useFetch(async () => {
    const [entries, resources, faculty, groups] = await Promise.all([
      getAdminTimetable(),
      getAllResources(),
      getFacultyList(),
      getAdminStudentGroups(),
    ])
    return { entries, resources, faculty, groups }
  })

  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [pageError, setPageError] = useState('')

  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [conflicts, setConflicts] = useState([])
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.entries || []).filter((e) => {
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && e.is_active) ||
        (statusFilter === 'INACTIVE' && !e.is_active)
      const matchesSearch =
        !q ||
        e.subject.toLowerCase().includes(q) ||
        (e.resource_name || '').toLowerCase().includes(q) ||
        (e.faculty_name || '').toLowerCase().includes(q) ||
        (e.group_code || '').toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [data, statusFilter, search])

  function openAdd() {
    setForm({ ...emptyForm, date: todayISO() })
    setFormError('')
    setConflicts([])
    setFieldErrors({})
    setEditing('new')
  }

  function openEdit(entry) {
    setForm({
      resource: String(entry.resource),
      faculty: String(entry.faculty),
      student_group: String(entry.student_group),
      subject: entry.subject,
      class_type: entry.class_type,
      date: entry.date,
      start_time: entry.start_time.slice(0, 5),
      end_time: entry.end_time.slice(0, 5),
    })
    setFormError('')
    setConflicts([])
    setFieldErrors({})
    setEditing(entry)
  }

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function handleSave(e) {
    e.preventDefault()
    setFormError('')
    setConflicts([])
    setFieldErrors({})

    if (form.end_time <= form.start_time) {
      setFieldErrors({ end_time: 'End time must be later than start time.' })
      return
    }

    setSaving(true)
    const body = {
      resource: Number(form.resource),
      faculty: Number(form.faculty),
      student_group: Number(form.student_group),
      subject: form.subject.trim(),
      class_type: form.class_type,
      date: form.date,
      start_time: form.start_time,
      end_time: form.end_time,
    }
    try {
      if (editing === 'new') {
        await createTimetableEntry(body)
        setMessage('Timetable entry scheduled successfully.')
      } else {
        await updateTimetableEntry(editing.id, body)
        setMessage('Timetable entry updated successfully.')
      }
      setEditing(null)
      await reload()
    } catch (err) {
      const parsed = parseError(err)
      setFormError(parsed.message)
      setConflicts(parsed.conflicts)
      setFieldErrors(parsed.fields)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeactivate(entry) {
    setBusyId(entry.id)
    setMessage('')
    setPageError('')
    try {
      await deactivateTimetableEntry(entry.id)
      setMessage(`“${entry.subject}” timetable entry deactivated.`)
      await reload()
    } catch (err) {
      setPageError(parseError(err).message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleReactivate(entry) {
    setBusyId(entry.id)
    setMessage('')
    setPageError('')
    try {
      await updateTimetableEntry(entry.id, { is_active: true })
      setMessage(`“${entry.subject}” timetable entry reactivated.`)
      await reload()
    } catch (err) {
      const parsed = parseError(err)
      setPageError(parsed.conflicts.length ? `${parsed.message} ${parsed.conflicts.join(' ')}` : parsed.message)
    } finally {
      setBusyId(null)
    }
  }

  const FieldError = ({ name }) =>
    fieldErrors[name] ? <p className="field-error">{fieldErrors[name]}</p> : null

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manage Timetable"
        subtitle="Schedule regular and makeup classes. Active entries automatically block conflicting booking slots."
        actions={
          <button className="btn-primary" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Schedule Class
          </button>
        }
      />

      <SuccessAlert message={message} />
      <ErrorAlert message={pageError} />

      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search subject, room, faculty or batch…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {[
            ['ACTIVE', 'Active'],
            ['INACTIVE', 'Inactive'],
            ['ALL', 'All'],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setStatusFilter(value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                statusFilter === value
                  ? 'border-navy-800 bg-navy-800 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && <Loading text="Loading timetable entries…" />}
      {error && <ErrorAlert message={error} onRetry={reload} />}

      {!loading && !error && (
        <div className="panel overflow-x-auto">
          {visible.length === 0 ? (
            <EmptyState
              icon={CalendarRange}
              title="No timetable entries found"
              text="Schedule a regular or makeup class to block room, faculty and group slots."
              action={
                <button className="btn-primary btn-sm" onClick={openAdd}>
                  Schedule Class
                </button>
              }
            />
          ) : (
            <table className="min-w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Faculty</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((e) => (
                  <tr key={e.id} className={e.is_active ? 'hover:bg-slate-50/50' : 'bg-slate-50/80 text-slate-500'}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{e.subject}</p>
                      <p className="text-xs text-slate-500">
                        {e.class_type === 'MAKEUP' ? 'Makeup class' : 'Regular class'}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <p className="font-medium text-slate-800">{formatDate(e.date)}</p>
                      <p className="text-xs text-slate-500">{formatTimeRange(e.start_time, e.end_time)}</p>
                    </td>
                    <td className="px-4 py-3.5">{e.resource_name}</td>
                    <td className="px-4 py-3.5">{e.faculty_name}</td>
                    <td className="px-4 py-3.5">{e.group_code || e.group_name}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          e.is_active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {e.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button className="btn-secondary btn-sm" onClick={() => openEdit(e)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        {e.is_active ? (
                          <button
                            className="btn-secondary btn-sm text-red-700"
                            onClick={() => handleDeactivate(e)}
                            disabled={busyId === e.id}
                          >
                            <PowerOff className="h-3.5 w-3.5" /> Deactivate
                          </button>
                        ) : (
                          <button
                            className="btn-success btn-sm"
                            onClick={() => handleReactivate(e)}
                            disabled={busyId === e.id}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {editing && (
        <Modal
          title={editing === 'new' ? 'Schedule Timetable Class' : 'Edit Timetable Entry'}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" form="timetable-form" className="btn-primary" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing === 'new' ? 'Schedule Class' : 'Save Changes'}
              </button>
            </>
          }
        >
          <form id="timetable-form" onSubmit={handleSave} className="space-y-4">
            <ErrorAlert message={formError} conflicts={conflicts} />
            <div>
              <label className="label" htmlFor="subject">Subject *</label>
              <input id="subject" name="subject" className="input" maxLength={150} value={form.subject} onChange={update} required />
              <FieldError name="subject" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="resource">Resource *</label>
                <select id="resource" name="resource" className="input" value={form.resource} onChange={update} required>
                  <option value="">Select resource…</option>
                  {data.resources
                    .filter((r) => r.is_active || String(r.id) === form.resource)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}{r.is_active ? '' : ' (inactive)'}
                      </option>
                    ))}
                </select>
                <FieldError name="resource" />
              </div>

              <div>
                <label className="label" htmlFor="class_type">Class Type *</label>
                <select id="class_type" name="class_type" className="input" value={form.class_type} onChange={update}>
                  <option value="REGULAR">Regular Class</option>
                  <option value="MAKEUP">Makeup Class</option>
                </select>
                <FieldError name="class_type" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="faculty">Faculty *</label>
                <select id="faculty" name="faculty" className="input" value={form.faculty} onChange={update} required>
                  <option value="">Select faculty…</option>
                  {data.faculty.map((f) => (
                    <option key={f.id} value={f.id}>{f.full_name}</option>
                  ))}
                </select>
                <FieldError name="faculty" />
              </div>

              <div>
                <label className="label" htmlFor="student_group">Student Group *</label>
                <select id="student_group" name="student_group" className="input" value={form.student_group} onChange={update} required>
                  <option value="">Select group…</option>
                  {data.groups
                    .filter((g) => g.is_active || String(g.id) === form.student_group)
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.code} — {g.name}{g.is_active ? '' : ' (inactive)'}
                      </option>
                    ))}
                </select>
                <FieldError name="student_group" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="date">Date *</label>
                <input id="date" name="date" type="date" className="input" value={form.date} onChange={update} required />
                <FieldError name="date" />
              </div>
              <div>
                <label className="label" htmlFor="start_time">Start time *</label>
                <input id="start_time" name="start_time" type="time" className="input" value={form.start_time} onChange={update} required />
                <FieldError name="start_time" />
              </div>
              <div>
                <label className="label" htmlFor="end_time">End time *</label>
                <input id="end_time" name="end_time" type="time" className="input" value={form.end_time} onChange={update} required />
                <FieldError name="end_time" />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
