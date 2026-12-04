import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, Loader2 } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'
import { getActiveResources } from '../api/resources'
import { getFacultyList } from '../api/auth'
import {
  checkAvailability,
  createBooking,
  getResourceSchedule,
  getStudentGroups,
} from '../api/bookings'
import { displayUserName, parseError, todayISO } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'
import ScheduleTimeline from '../components/ScheduleTimeline'

const loadFormOptions = async () => {
  const [resources, groups, faculty] = await Promise.all([
    getActiveResources(),
    getStudentGroups(),
    getFacultyList(),
  ])
  return { resources, groups, faculty }
}

export default function NewBooking() {
  const { user, isFaculty } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { data, loading, error, reload } = useFetch(loadFormOptions)

  const preset = location.state || {}
  const [form, setForm] = useState({
    resource: preset.resource ? String(preset.resource) : '',
    faculty: preset.faculty ? String(preset.faculty) : isFaculty ? String(user.id) : '',
    student_group: preset.student_group ? String(preset.student_group) : '',
    subject: '',
    purpose: '',
    date: preset.date || todayISO(),
    start_time: preset.start_time || '',
    end_time: preset.end_time || '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [checking, setChecking] = useState(false)
  const [formError, setFormError] = useState('')
  const [conflicts, setConflicts] = useState([])
  const [fieldErrors, setFieldErrors] = useState({})
  const [availableMsg, setAvailableMsg] = useState('')

  const [scheduleState, setScheduleState] = useState({
    loading: false,
    error: '',
    resourceName: '',
    schedule: [],
  })

  // Load occupied slots automatically when resource and date are chosen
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
    setAvailableMsg('')
    setFormError('')
    setConflicts([])
  }

  function clearMessages() {
    setFormError('')
    setConflicts([])
    setFieldErrors({})
    setAvailableMsg('')
  }

  const hasSlot = form.resource && form.date && form.start_time && form.end_time

  async function handleCheck() {
    clearMessages()
    if (form.end_time <= form.start_time) {
      setFieldErrors({ end_time: 'End time must be later than start time.' })
      return
    }
    setChecking(true)
    try {
      const params = {
        resource: form.resource,
        date: form.date,
        start_time: form.start_time,
        end_time: form.end_time,
      }
      if (form.faculty) params.faculty = form.faculty
      if (form.student_group) params.student_group = form.student_group

      const result = await checkAvailability(params)
      if (result.available) {
        setAvailableMsg('This slot is currently available across room, faculty and group.')
      } else {
        setFormError('This slot is not available.')
        setConflicts(result.conflicts)
      }
    } catch (err) {
      setFormError(parseError(err).message)
    } finally {
      setChecking(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    clearMessages()

    if (form.end_time <= form.start_time) {
      setFieldErrors({ end_time: 'End time must be later than start time.' })
      return
    }

    const body = {
      resource: Number(form.resource),
      subject: form.subject.trim(),
      purpose: form.purpose.trim(),
      date: form.date,
      start_time: form.start_time,
      end_time: form.end_time,
    }
    if (form.student_group) body.student_group = Number(form.student_group)
    if (form.faculty) body.faculty = Number(form.faculty)

    setSubmitting(true)
    try {
      await createBooking(body)
      navigate('/bookings', { state: { created: true } })
    } catch (err) {
      const parsed = parseError(err)
      setFormError(parsed.message)
      setConflicts(parsed.conflicts)
      setFieldErrors(parsed.fields)
    } finally {
      setSubmitting(false)
    }
  }

  const FieldError = ({ name }) =>
    fieldErrors[name] ? <p className="field-error">{fieldErrors[name]}</p> : null

  if (loading) return <Loading text="Loading booking options…" />
  if (error) return <ErrorAlert message={error} onRetry={reload} />

  const selectedResource = data.resources.find((r) => String(r.id) === String(form.resource))
  const selectedGroup = data.groups.find((g) => String(g.id) === String(form.student_group))
  const capacityWarning =
    selectedResource &&
    selectedGroup &&
    selectedResource.capacity > 0 &&
    selectedGroup.strength > selectedResource.capacity

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Booking Request"
        subtitle="Select a facility and time slot. Occupied intervals are shown automatically."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSubmit} className="panel space-y-5 p-6 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="resource">Resource *</label>
              <select id="resource" name="resource" className="input" value={form.resource} onChange={update} required>
                <option value="">Select a resource…</option>
                {data.resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.location} (Cap: {r.capacity})
                  </option>
                ))}
              </select>
              <FieldError name="resource" />
            </div>

            <div>
              <label className="label" htmlFor="faculty">
                Faculty Supervisor {isFaculty ? '(auto-selected)' : '(optional)'}
              </label>
              {isFaculty ? (
                <input
                  id="faculty"
                  className="input"
                  value={displayUserName(user)}
                  disabled
                />
              ) : (
                <select id="faculty" name="faculty" className="input" value={form.faculty} onChange={update}>
                  <option value="">None / not applicable</option>
                  {data.faculty.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.full_name}{f.department ? ` · ${f.department}` : ''}
                    </option>
                  ))}
                </select>
              )}
              <FieldError name="faculty" />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="student_group">Student Group (optional)</label>
            <select id="student_group" name="student_group" className="input" value={form.student_group} onChange={update}>
              <option value="">None</option>
              {data.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code} — {g.name} (Strength: {g.strength})
                </option>
              ))}
            </select>
            <FieldError name="student_group" />
            {capacityWarning && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Note: Group strength ({selectedGroup.strength}) exceeds room capacity ({selectedResource.capacity}).
              </p>
            )}
          </div>

          <div>
            <label className="label" htmlFor="subject">Subject / Event Title *</label>
            <input
              id="subject"
              name="subject"
              className="input"
              maxLength={150}
              placeholder="e.g., Django Lab Review / Guest Lecture"
              value={form.subject}
              onChange={update}
              required
            />
            <FieldError name="subject" />
          </div>

          <div>
            <label className="label" htmlFor="purpose">Purpose *</label>
            <textarea
              id="purpose"
              name="purpose"
              rows={3}
              className="input"
              placeholder="Briefly describe the academic activity or event…"
              value={form.purpose}
              onChange={update}
              required
            />
            <FieldError name="purpose" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="date">Date *</label>
              <input id="date" name="date" type="date" min={todayISO()} className="input" value={form.date} onChange={update} required />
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

          <ErrorAlert message={formError} conflicts={conflicts} />
          <SuccessAlert message={availableMsg} />

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="btn-secondary" onClick={handleCheck} disabled={!hasSlot || checking}>
              {checking && <Loader2 className="h-4 w-4 animate-spin" />}
              Check Availability
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Submitting…' : 'Submit Booking Request'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-1">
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
