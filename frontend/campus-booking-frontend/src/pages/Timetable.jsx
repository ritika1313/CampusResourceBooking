import { useMemo, useState } from 'react'
import { CalendarDays, Search } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import { useAuth } from '../context/AuthContext'
import { getTimetable } from '../api/bookings'
import { formatDate, formatTimeRange } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import EmptyState from '../components/EmptyState'

const CLASS_TYPE_LABELS = { REGULAR: 'Regular', MAKEUP: 'Makeup' }

export default function Timetable() {
  const { user, isFaculty } = useAuth()
  const { data: entries, loading, error, reload } = useFetch(getTimetable)
  const [search, setSearch] = useState('')
  const [resource, setResource] = useState('')
  const [date, setDate] = useState('')
  const [classType, setClassType] = useState('ALL')
  const [onlyMine, setOnlyMine] = useState(false)

  const resourceNames = useMemo(
    () => [...new Set((entries || []).map((e) => e.resource_name))].sort(),
    [entries]
  )

  const groupedByDate = useMemo(() => {
    const text = search.trim().toLowerCase()
    const filtered = (entries || []).filter((e) => {
      const matchesText =
        !text ||
        e.subject.toLowerCase().includes(text) ||
        (e.faculty_name || '').toLowerCase().includes(text) ||
        (e.group_name || '').toLowerCase().includes(text) ||
        (e.group_code || '').toLowerCase().includes(text)
      const matchesResource = !resource || e.resource_name === resource
      const matchesDate = !date || e.date === date
      const matchesType = classType === 'ALL' || e.class_type === classType
      const matchesMine = !onlyMine || e.faculty === user.id
      return matchesText && matchesResource && matchesDate && matchesType && matchesMine
    })
    const groups = {}
    filtered.forEach((e) => {
      if (!groups[e.date]) groups[e.date] = []
      groups[e.date].push(e)
    })
    return Object.entries(groups)
  }, [entries, search, resource, date, classType, onlyMine, user.id])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academic Timetable"
        subtitle="Scheduled regular and makeup classes. Rooms, faculty and student batches listed here are automatically protected from booking clashes."
      />

      <div className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <label className="label" htmlFor="search">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="search"
              className="input pl-9"
              placeholder="Subject, faculty or batch code…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="resource">Resource</label>
          <select id="resource" className="input" value={resource} onChange={(e) => setResource(e.target.value)}>
            <option value="">All resources</option>
            {resourceNames.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="classType">Class Type</label>
          <select id="classType" className="input" value={classType} onChange={(e) => setClassType(e.target.value)}>
            <option value="ALL">All types</option>
            <option value="REGULAR">Regular Class</option>
            <option value="MAKEUP">Makeup Class</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        {isFaculty && (
          <div className="flex items-center gap-2 pt-1 sm:col-span-2 lg:col-span-5">
            <input
              id="onlyMine"
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
            />
            <label htmlFor="onlyMine" className="text-sm font-medium text-slate-700">
              Show only my scheduled classes
            </label>
          </div>
        )}
      </div>

      {loading && <Loading text="Loading timetable…" />}
      {error && <ErrorAlert message={error} onRetry={reload} />}

      {!loading && !error && groupedByDate.length === 0 && (
        <div className="panel">
          <EmptyState
            icon={CalendarDays}
            title="No timetable entries"
            text={entries?.length ? 'No classes match your current filters.' : 'No classes have been scheduled yet.'}
          />
        </div>
      )}

      <div className="space-y-6">
        {groupedByDate.map(([day, rows]) => (
          <section key={day}>
            <h2 className="mb-2.5 text-sm font-semibold text-navy-800">{formatDate(day)}</h2>
            <div className="panel overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5">Resource</th>
                    <th className="px-4 py-2.5">Student Group</th>
                    <th className="px-4 py-2.5">Faculty</th>
                    <th className="px-5 py-2.5">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/50">
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-900">
                        {formatTimeRange(e.start_time, e.end_time)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{e.subject}</td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{e.resource_name}</p>
                        {e.resource_location && (
                          <p className="text-xs text-slate-400">{e.resource_location}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {e.group_code ? `${e.group_code} — ${e.group_name}` : e.group_name}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{e.faculty_name}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            e.class_type === 'MAKEUP'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-navy-50 text-navy-800'
                          }`}
                        >
                          {CLASS_TYPE_LABELS[e.class_type] || e.class_type}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
