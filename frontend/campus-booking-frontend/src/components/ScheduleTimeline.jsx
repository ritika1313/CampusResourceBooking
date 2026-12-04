import { Clock, CalendarDays, Loader2 } from 'lucide-react'
import { formatDate, formatTimeRange } from '../utils/format'

export default function ScheduleTimeline({ resourceName, date, schedule, loading, error }) {
  if (!resourceName && !loading) {
    return (
      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-slate-900">Occupied Slots</h3>
        <p className="mt-2 text-sm text-slate-500">
          Select a resource and date to view approved bookings and scheduled classes for that day.
        </p>
      </div>
    )
  }

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Occupied Slots</h3>
          {resourceName && date && (
            <p className="text-xs text-slate-500">
              {resourceName} · {formatDate(date)}
            </p>
          )}
        </div>
        <CalendarDays className="h-4 w-4 text-navy-500" />
      </div>

      <div className="p-4">
        {loading && (
          <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading day schedule…
          </div>
        )}

        {!loading && error && (
          <p className="text-sm text-red-600">{error}</p>
        )}

        {!loading && !error && schedule.length === 0 && (
          <div className="rounded-lg border border-dashed border-teal-200 bg-teal-50/60 p-4 text-sm text-teal-900">
            No approved bookings or timetable classes are scheduled on this date.
          </div>
        )}

        {!loading && !error && schedule.length > 0 && (
          <ul className="space-y-2.5">
            {schedule.map((slot) => (
              <li
                key={slot.id || `${slot.source}-${slot.start_time}-${slot.end_time}`}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{slot.subject}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {formatTimeRange(slot.start_time, slot.end_time)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    slot.source === 'timetable'
                      ? 'bg-navy-100 text-navy-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {slot.source === 'timetable' ? 'Timetable' : 'Booked'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
