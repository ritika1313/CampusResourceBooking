import client from './client'

export const getActiveResources = (params = {}) =>
  client.get('/resources/', { params }).then((r) => r.data)

export const getAllResources = () =>
  client.get('/admin/resources/').then((r) => r.data)

export const createResource = (data) =>
  client.post('/admin/resources/', data).then((r) => r.data)

export const updateResource = (id, data) =>
  client.patch(`/admin/resources/${id}/`, data).then((r) => r.data)

export const deactivateResource = (id) =>
  client.delete(`/admin/resources/${id}/`)
