import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CheckCircle2, XCircle, Loader2, CalendarPlus } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { getActiveResources } from '../api/resources'
import { getFacultyList } from '../api/auth'
import { checkAvailability, getResourceSchedule, getStudentGroups } from '../api/bookings'
import { parseError, todayISO, formatDate, formatTimeRange } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import ScheduleTimeline from '../components/ScheduleTimeline'

export default function Availability() {
  const location = useLocation()
  const { data, loading, error, reload } = useFetch(async () => {
    const [resources, faculty, groups] = await Promise.all([
      getActiveResources(),
      getFacultyList(),
      getStudentGroups(),
    ])
    return { resources, faculty, groups }
  })

  const [form, setForm] = useState({
    resource: location.state?.resource ? String(location.state.resource) : '',
    date: todayISO(),
    start_time: '',
    end_time: '',
    faculty: '',
    student_group: '',
  })
  const [checking, setChecking] = useState(false)
  const [formError, setFormError] = useState('')
  const [result, setResult] = useState(null)

  const [scheduleState, setScheduleState] = useState({
    loading: false,
    error: '',
    resourceName: '',
    schedule: [],
  })

  // Auto-load occupied slots whenever resource and date are selected
  useEffect(() => {
    if (!form.resource || !form.date) {
      setScheduleState({ loading: false, error: '', resourceName: '', schedule: [] })
      return
    }
    let active = true
    setScheduleState((prev) => ({ ...prev, loading: true, error: '' }))
    getResourceSchedule(form.resource, form.date)
      .then((res) => {
        if (!active) return
        setScheduleState({
          loading: false,
          error: '',
          resourceName: res.resource,
          schedule: res.schedule || [],
        })
      })
      .catch((err) => {
        if (!active) return
        setScheduleState({
          loading: false,
          error: parseError(err).message,
          resourceName: '',
          schedule: [],
        })
      })
    return () => {
      active = false
    }
  }, [form.resource, form.date])

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setResult(null)
    setFormError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    setResult(null)

    if (form.end_time <= form.start_time) {
      setFormError('End time must be later than start time.')
      return
    }

    const params = {
      resource: form.resource,
      date: form.date,
      start_time: form.start_time,
      end_time: form.end_time,
    }
    if (form.faculty) params.faculty = form.faculty
    if (form.student_group) params.student_group = form.student_group

    setChecking(true)
    try {
      const res = await checkAvailability(params)
      setResult({ ...res, resourceId: form.resource })
    } catch (err) {
      setFormError(parseError(err).message)
    } finally {
      setChecking(false)
    }
  }

  if (loading) return <Loading text="Loading resources…" />
  if (error) return <ErrorAlert message={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Check Availability"
        subtitle="Inspect occupied slots for a date and verify 3-way availability across resource, faculty and student group."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={handleSubmit} className="panel space-y-4 p-5 lg:col-span-2">
          <div>
            <label className="label" htmlFor="resource">Resource *</label>
            <select id="resource" name="resource" className="input" value={form.resource} onChange={update} required>
              <option value="">Select a resource…</option>
              {data.resources.map((r) => (
                <option key={r.id} value={r.id}>{r.name} — {r.location}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="date">Date *</label>
            <input id="date" name="date" type="date" min={todayISO()} className="input" value={form.date} onChange={update} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="start_time">Start time *</label>
              <input id="start_time" name="start_time" type="time" className="input" value={form.start_time} onChange={update} required />
            </div>
            <div>
              <label className="label" htmlFor="end_time">End time *</label>
              <input id="end_time" name="end_time" type="time" className="input" value={form.end_time} onChange={update} required />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="faculty">Faculty (optional)</label>
            <select id="faculty" name="faculty" className="input" value={form.faculty} onChange={update}>
              <option value="">Any / not specified</option>
              {data.faculty.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.full_name}{f.department ? ` (${f.department})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="student_group">Student group (optional)</label>
            <select id="student_group" name="student_group" className="input" value={form.student_group} onChange={update}>
              <option value="">Any / not specified</option>
              {data.groups.map((g) => (
                <option key={g.id} value={g.id}>{g.code} — {g.name}</option>
              ))}
            </select>
          </div>

          <ErrorAlert message={formError} />

          <button type="submit" className="btn-primary w-full" disabled={checking}>
            {checking && <Loader2 className="h-4 w-4 animate-spin" />}
            {checking ? 'Checking…' : 'Check Availability'}
          </button>
        </form>

        <div className="space-y-5 lg:col-span-3">
          {result && result.available && (
            <div className="panel overflow-hidden border-teal-300">
              <div className="flex items-start gap-3 bg-teal-50 p-5">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-teal-600" />
                <div>
                  <h2 className="font-semibold text-teal-900">This time slot is available</h2>
                  <p className="mt-1 text-sm text-teal-800">
                    {result.resource} is free on {formatDate(result.date)},{' '}
                    {formatTimeRange(result.start_time, result.end_time)}.
                  </p>
                </div>
              </div>
              <div className="p-4">
                <Link
                  to="/bookings/new"
                  state={{
                    resource: result.resourceId,
                    date: form.date,
                    start_time: form.start_time,
                    end_time: form.end_time,
                    faculty: form.faculty,
                    student_group: form.student_group,
                  }}
                  className="btn-primary"
                >
                  <CalendarPlus className="h-4 w-4" />
                  Book This Slot
                </Link>
              </div>
            </div>
          )}

          {result && !result.available && (
            <div className="panel overflow-hidden border-red-300">
              <div className="flex items-start gap-3 bg-red-50 p-5">
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                <div>
                  <h2 className="font-semibold text-red-900">Slot conflict detected</h2>
                  <p className="mt-1 text-sm text-red-800">
                    {result.resource} on {formatDate(result.date)},{' '}
                    {formatTimeRange(result.start_time, result.end_time)}
                  </p>
                </div>
              </div>
              <div className="p-4">
                <p className="mb-2 text-sm font-medium text-slate-700">Conflicts:</p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-red-700">
                  {result.conflicts.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <ScheduleTimeline
            resourceName={scheduleState.resourceName}
            date={form.date}
            schedule={scheduleState.schedule}
            loading={scheduleState.loading}
            error={scheduleState.error}
          />
        </div>
      </div>
    </div>
  )
}
