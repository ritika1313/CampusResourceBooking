// Labels matching Django model choices
export const RESOURCE_TYPES = {
  CLASSROOM: 'Classroom',
  LAB: 'Laboratory',
  SEMINAR_HALL: 'Seminar Hall',
  CONFERENCE_ROOM: 'Conference Room',
  EQUIPMENT: 'Equipment',
}

export const ROLE_LABELS = {
  STUDENT: 'Student',
  FACULTY: 'Faculty',
  ADMIN: 'Administrator',
}

export const BOOKING_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']

export function todayISO() {
  const d = new Date()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

export function formatDate(isoDate) {
  if (!isoDate) return ''
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatTime(time) {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
}

export const formatTimeRange = (start, end) => `${formatTime(start)} – ${formatTime(end)}`

export function formatDateTime(isoString) {
  if (!isoString) return ''
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return isoString
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function isAdminUser(user) {
  return Boolean(user && (user.role === 'ADMIN' || user.is_staff || user.is_superuser))
}

export function displayUserName(user) {
  if (!user) return ''
  return user.full_name || [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username
}

// Converts Axios / DRF errors into a clean UI structure
export function parseError(err) {
  if (!err.response) {
    return {
      message: 'Cannot reach the server. Please check that the Django backend is running.',
      fields: {},
      conflicts: [],
    }
  }

  const { status, data } = err.response
  let message = ''
  let conflicts = []
  const fields = {}

  if (status === 401) {
    message = 'Your session has expired. Please sign in again.'
  } else if (status === 403) {
    message = data?.detail || 'You do not have permission to perform this action.'
  } else if (status >= 500) {
    message = 'Something went wrong on the server. Please try again.'
  } else if (data && typeof data === 'object') {
    if (data.error) message = data.error
    if (data.detail) message = data.detail
    if (Array.isArray(data.conflicts)) conflicts = data.conflicts
    if (Array.isArray(data.booking_conflicts)) {
      conflicts = data.booking_conflicts
      if (!message) message = 'This time slot has scheduling conflicts.'
    }
    const special = ['error', 'detail', 'conflicts', 'booking_conflicts', 'non_field_errors']
    if (Array.isArray(data.non_field_errors) && !message) {
      message = data.non_field_errors.join(' ')
    }
    Object.entries(data).forEach(([key, value]) => {
      if (!special.includes(key)) {
        fields[key] = Array.isArray(value) ? value.join(' ') : String(value)
      }
    })
    if (!message && Object.keys(fields).length > 0) {
      message = 'Please fix the highlighted fields.'
    }
  }

  return { message: message || 'Request failed. Please try again.', fields, conflicts }
}
