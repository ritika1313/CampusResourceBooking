import client from './client'

export const loginRequest = (username, password) =>
  client.post('/auth/login/', { username, password }, { skipAuth: true }).then((r) => r.data)

export const registerRequest = (form) =>
  client.post('/auth/register/', form, { skipAuth: true }).then((r) => r.data)

export const logoutRequest = () =>
  client.post('/auth/logout/').then((r) => r.data)

export const getProfile = () =>
  client.get('/auth/profile/').then((r) => r.data)

export const updateProfile = (data) =>
  client.patch('/auth/profile/', data).then((r) => r.data)

export const getFacultyList = () =>
  client.get('/faculty/').then((r) => r.data)

export const getAdminUsers = () =>
  client.get('/admin/users/').then((r) => r.data)
