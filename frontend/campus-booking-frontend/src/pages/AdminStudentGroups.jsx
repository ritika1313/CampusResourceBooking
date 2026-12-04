import { useMemo, useState } from 'react'
import { Plus, Pencil, PowerOff, RotateCcw, Users, Loader2, Search } from 'lucide-react'
import useFetch from '../hooks/useFetch'
import {
  getAdminStudentGroups,
  createStudentGroup,
  updateStudentGroup,
  deactivateStudentGroup,
} from '../api/bookings'
import { parseError } from '../utils/format'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'

const emptyForm = {
  name: '',
  code: '',
  department: '',
  year: '3',
  section: '',
  strength: '',
}

export default function AdminStudentGroups() {
  const { data: groups, loading, error, reload } = useFetch(getAdminStudentGroups)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [pageError, setPageError] = useState('')

  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (groups || []).filter((g) => {
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && g.is_active) ||
        (statusFilter === 'INACTIVE' && !g.is_active)
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.code.toLowerCase().includes(q) ||
        g.department.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [groups, statusFilter, search])

  function openAdd() {
    setForm(emptyForm)
    setFormError('')
    setFieldErrors({})
    setEditing('new')
  }

  function openEdit(group) {
    setForm({
      name: group.name,
      code: group.code,
      department: group.department,
      year: String(group.year),
      section: group.section || '',
      strength: String(group.strength),
    })
    setFormError('')
    setFieldErrors({})
    setEditing(group)
  }

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function handleSave(e) {
    e.preventDefault()
    setFormError('')
    setFieldErrors({})
    setSaving(true)

    const body = {
      name: form.name.trim(),
      code: form.code.trim(),
      department: form.department.trim(),
      year: Number(form.year),
      section: form.section.trim(),
      strength: Number(form.strength || 0),
    }

    try {
      if (editing === 'new') {
        await createStudentGroup(body)
        setMessage('Student group created successfully.')
      } else {
        await updateStudentGroup(editing.id, body)
        setMessage('Student group updated successfully.')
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

  async function handleDeactivate(group) {
    setBusyId(group.id)
    setMessage('')
    setPageError('')
    try {
      await deactivateStudentGroup(group.id)
      setMessage(`${group.code} deactivated.`)
      await reload()
    } catch (err) {
      setPageError(parseError(err).message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleReactivate(group) {
    setBusyId(group.id)
    setMessage('')
    setPageError('')
    try {
      await updateStudentGroup(group.id, { is_active: true })
      setMessage(`${group.code} reactivated.`)
      await reload()
    } catch (err) {
      setPageError(parseError(err).message)
    } finally {
      setBusyId(null)
    }
  }

  const FieldError = ({ name }) =>
    fieldErrors[name] ? <p className="field-error">{fieldErrors[name]}</p> : null

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student Groups"
        subtitle="Manage academic batches and sections used for timetable scheduling and room bookings."
        actions={
          <button className="btn-primary" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Student Group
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
            placeholder="Search batch code, name or department…"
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

      {loading && <Loading text="Loading student groups…" />}
      {error && <ErrorAlert message={error} onRetry={reload} />}

      {!loading && !error && (
        <div className="panel overflow-x-auto">
          {visible.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No student groups found"
              text="Create a student batch or adjust your search filters."
              action={
                <button className="btn-primary btn-sm" onClick={openAdd}>
                  Add Student Group
                </button>
              }
            />
          ) : (
            <table className="min-w-full text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Year / Section</th>
                  <th className="px-4 py-3">Strength</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((g) => (
                  <tr key={g.id} className={g.is_active ? 'hover:bg-slate-50/50' : 'bg-slate-50/80 text-slate-500'}>
                    <td className="px-5 py-3.5 font-semibold text-navy-900">{g.code}</td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">{g.name}</td>
                    <td className="px-4 py-3.5">{g.department}</td>
                    <td className="px-4 py-3.5">
                      Year {g.year}{g.section ? ` · Sec ${g.section}` : ''}
                    </td>
                    <td className="px-4 py-3.5">{g.strength}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          g.is_active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {g.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button className="btn-secondary btn-sm" onClick={() => openEdit(g)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        {g.is_active ? (
                          <button
                            className="btn-secondary btn-sm text-red-700"
                            onClick={() => handleDeactivate(g)}
                            disabled={busyId === g.id}
                          >
                            <PowerOff className="h-3.5 w-3.5" /> Deactivate
                          </button>
                        ) : (
                          <button
                            className="btn-success btn-sm"
                            onClick={() => handleReactivate(g)}
                            disabled={busyId === g.id}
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
          title={editing === 'new' ? 'Add Student Group' : 'Edit Student Group'}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" form="group-form" className="btn-primary" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing === 'new' ? 'Create Group' : 'Save Changes'}
              </button>
            </>
          }
        >
          <form id="group-form" onSubmit={handleSave} className="space-y-4">
            <ErrorAlert message={formError} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="code">Batch Code *</label>
                <input id="code" name="code" className="input" maxLength={30} placeholder="e.g., CSE-2027-C" value={form.code} onChange={update} required />
                <FieldError name="code" />
              </div>
              <div>
                <label className="label" htmlFor="name">Group Name *</label>
                <input id="name" name="name" className="input" maxLength={100} placeholder="e.g., B.Tech CSE Sem 6 - C" value={form.name} onChange={update} required />
                <FieldError name="name" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="department">Department *</label>
              <input id="department" name="department" className="input" maxLength={100} value={form.department} onChange={update} required />
              <FieldError name="department" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="year">Year *</label>
                <input id="year" name="year" type="number" min="1" max="6" className="input" value={form.year} onChange={update} required />
                <FieldError name="year" />
              </div>
              <div>
                <label className="label" htmlFor="section">Section</label>
                <input id="section" name="section" className="input" maxLength={10} value={form.section} onChange={update} />
                <FieldError name="section" />
              </div>
              <div>
                <label className="label" htmlFor="strength">Strength *</label>
                <input id="strength" name="strength" type="number" min="0" className="input" value={form.strength} onChange={update} required />
                <FieldError name="strength" />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
