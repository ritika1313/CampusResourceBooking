import client from './client'

export const getBookings = (params = {}) =>
  client.get('/bookings/', { params }).then((r) => r.data)

export const createBooking = (data) =>
  client.post('/bookings/', data).then((r) => r.data)

export const cancelBooking = (id) =>
  client.patch(`/bookings/${id}/cancel/`).then((r) => r.data)

export const reviewBooking = (id, action, rejection_reason = '') =>
  client.patch(`/bookings/${id}/review/`, { action, rejection_reason }).then((r) => r.data)

export const checkAvailability = (params) =>
  client.get('/availability/', { params }).then((r) => r.data)

export const getResourceSchedule = (resource, date) =>
  client.get('/resources/schedule/', { params: { resource, date } }).then((r) => r.data)

export const getStudentGroups = () =>
  client.get('/student-groups/').then((r) => r.data)

export const getAdminStudentGroups = () =>
  client.get('/admin/student-groups/').then((r) => r.data)

export const createStudentGroup = (data) =>
  client.post('/admin/student-groups/', data).then((r) => r.data)

export const updateStudentGroup = (id, data) =>
  client.patch(`/admin/student-groups/${id}/`, data).then((r) => r.data)

export const deactivateStudentGroup = (id) =>
  client.delete(`/admin/student-groups/${id}/`)

export const getTimetable = (params = {}) =>
  client.get('/timetable/', { params }).then((r) => r.data)

export const getAdminTimetable = () =>
  client.get('/admin/timetable/').then((r) => r.data)

export const createTimetableEntry = (data) =>
  client.post('/admin/timetable/', data).then((r) => r.data)

export const updateTimetableEntry = (id, data) =>
  client.patch(`/admin/timetable/${id}/`, data).then((r) => r.data)

export const deactivateTimetableEntry = (id) =>
  client.delete(`/admin/timetable/${id}/`)

export const getAdminDashboard = () =>
  client.get('/admin/dashboard/').then((r) => r.data)
