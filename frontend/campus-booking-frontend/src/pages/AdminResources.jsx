import { useMemo, useState } from 'react'
import { Plus, Pencil, PowerOff, RotateCcw, Building2, Loader2, Search } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import {
  getAllResources,
  createResource,
  updateResource,
  deactivateResource,
} from '../api/resources'
import { RESOURCE_TYPES, parseError } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'

const emptyForm = { name: '', resource_type: 'CLASSROOM', location: '', capacity: '', description: '' }

export default function AdminResources() {
  const { data: resources, loading, error, reload } = useFetch(getAllResources)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [pageError, setPageError] = useState('')

  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [toDeactivate, setToDeactivate] = useState(null)
  const [deactivating, setDeactivating] = useState(false)
  const [reactivatingId, setReactivatingId] = useState(null)

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (resources || []).filter((r) => {
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && r.is_active) ||
        (statusFilter === 'INACTIVE' && !r.is_active)
      const matchesSearch =
        !q || r.name.toLowerCase().includes(q) || r.location.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [resources, statusFilter, search])

  function openAdd() {
    setForm(emptyForm)
    setFormError('')
    setFieldErrors({})
    setEditing('new')
  }

  function openEdit(resource) {
    setForm({
      name: resource.name,
      resource_type: resource.resource_type,
      location: resource.location,
      capacity: String(resource.capacity),
      description: resource.description || '',
    })
    setFormError('')
    setFieldErrors({})
    setEditing(resource)
  }

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function handleSave(e) {
    e.preventDefault()
    setFormError('')
    setFieldErrors({})
    setSaving(true)
    const body = {
      name: form.name.trim(),
      resource_type: form.resource_type,
      location: form.location.trim(),
      capacity: Number(form.capacity),
      description: form.description.trim(),
    }
    try {
      if (editing === 'new') {
        await createResource(body)
        setMessage('Resource created successfully.')
      } else {
        await updateResource(editing.id, body)
        setMessage('Resource updated successfully.')
      }
      setEditing(null)
      await reload()
    } catch (err) {
      const parsed = parseError(err)
      setFormError(parsed.message)
      setFieldErrors(parsed.fields)
    } finally {
      setSaving(false)
    }
  }

  async function confirmDeactivate() {
    setDeactivating(true)
    setPageError('')
    try {
      await deactivateResource(toDeactivate.id)
      setMessage(`${toDeactivate.name} has been deactivated.`)
      setToDeactivate(null)
      await reload()
    } catch (err) {
      setPageError(parseError(err).message)
      setToDeactivate(null)
    } finally {
      setDeactivating(false)
    }
  }

  async function handleReactivate(resource) {
    setReactivatingId(resource.id)
    setPageError('')
    setMessage('')
    try {
      await updateResource(resource.id, { is_active: true })
      setMessage(`${resource.name} has been reactivated and is now bookable.`)
      await reload()
    } catch (err) {
      setPageError(parseError(err).message)
    } finally {
      setReactivatingId(null)
    }
  }

  const FieldError = ({ name }) =>
    fieldErrors[name] ? <p className="field-error">{fieldErrors[name]}</p> : null

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manage Resources"
        subtitle="Add, edit, deactivate or reactivate campus classrooms, labs, halls and equipment."
        actions={
          <button className="btn-primary" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Resource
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
            placeholder="Search resource name or location…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex gap-2">
          {[
            ['ALL', 'All'],
            ['ACTIVE', 'Active'],
            ['INACTIVE', 'Inactive'],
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

      {loading && <Loading text="Loading resources…" />}
      {error && <ErrorAlert message={error} onRetry={reload} />}

      {!loading && !error && (
        <div className="panel overflow-x-auto">
          {visible.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No resources found"
              text="Add a resource or adjust your filters."
              action={
                <button className="btn-primary btn-sm" onClick={openAdd}>
                  Add Resource
                </button>
              }
            />
          ) : (
            <table className="min-w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Capacity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((r) => (
                  <tr key={r.id} className={r.is_active ? 'hover:bg-slate-50/50' : 'bg-slate-50/80 text-slate-500'}>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{r.name}</td>
                    <td className="px-4 py-3.5">{RESOURCE_TYPES[r.resource_type] || r.resource_type}</td>
                    <td className="px-4 py-3.5">{r.location}</td>
                    <td className="px-4 py-3.5">{r.capacity}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          r.is_active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {r.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button className="btn-secondary btn-sm" onClick={() => openEdit(r)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        {r.is_active ? (
                          <button className="btn-secondary btn-sm text-red-700" onClick={() => setToDeactivate(r)}>
                            <PowerOff className="h-3.5 w-3.5" /> Deactivate
                          </button>
                        ) : (
                          <button
                            className="btn-success btn-sm"
                            onClick={() => handleReactivate(r)}
                            disabled={reactivatingId === r.id}
                          >
                            {reactivatingId === r.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            Reactivate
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
          title={editing === 'new' ? 'Add Resource' : 'Edit Resource'}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" form="resource-form" className="btn-primary" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing === 'new' ? 'Create Resource' : 'Save Changes'}
              </button>
            </>
          }
        >
          <form id="resource-form" onSubmit={handleSave} className="space-y-4">
            <ErrorAlert message={formError} />
            <div>
              <label className="label" htmlFor="name">Name *</label>
              <input id="name" name="name" className="input" maxLength={100} value={form.name} onChange={update} required />
              <FieldError name="name" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="resource_type">Type *</label>
                <select id="resource_type" name="resource_type" className="input" value={form.resource_type} onChange={update}>
                  {Object.entries(RESOURCE_TYPES).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <FieldError name="resource_type" />
              </div>
              <div>
                <label className="label" htmlFor="capacity">Capacity *</label>
                <input id="capacity" name="capacity" type="number" min="0" className="input" value={form.capacity} onChange={update} required />
                <FieldError name="capacity" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="location">Location *</label>
              <input id="location" name="location" className="input" maxLength={100} value={form.location} onChange={update} required />
              <FieldError name="location" />
            </div>
            <div>
              <label className="label" htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={3} className="input" value={form.description} onChange={update} />
              <FieldError name="description" />
            </div>
          </form>
        </Modal>
      )}

      {toDeactivate && (
        <Modal
          title="Deactivate resource?"
          onClose={() => setToDeactivate(null)}
          footer={
            <>
              <button className="btn-secondary" onClick={() => setToDeactivate(null)}>
                Cancel
              </button>
              <button className="btn-danger" onClick={confirmDeactivate} disabled={deactivating}>
                {deactivating && <Loader2 className="h-4 w-4 animate-spin" />}
                Deactivate
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            <strong>{toDeactivate.name}</strong> will be hidden from the active resource catalogue and cannot be booked while inactive. Historical bookings remain preserved, and you can reactivate it anytime.
          </p>
        </Modal>
      )}
    </div>
  )
}
