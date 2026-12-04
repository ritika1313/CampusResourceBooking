import { useState } from 'react'
import { Loader2, Save, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { updateProfile } from '../api/auth'
import { ROLE_LABELS, displayUserName, parseError } from '../utils/format'
import PageHeader from '../components/PageHeader'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'

export default function Profile() {
  const { user, isAdmin, updateUser } = useAuth()
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    department: user?.department || '',
  })
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setSuccess('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    setFieldErrors({})
    try {
      const updated = await updateProfile({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        department: form.department.trim(),
      })
      updateUser(updated)
      setSuccess('Your profile details have been updated.')
    } catch (err) {
      const parsed = parseError(err)
      setError(parsed.message)
      setFieldErrors(parsed.fields)
    } finally {
      setSaving(false)
    }
  }

  const FieldError = ({ name }) =>
    fieldErrors[name] ? <p className="field-error">{fieldErrors[name]}</p> : null

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="My Profile"
        subtitle="View your account role and update your personal details."
      />

      <div className="panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-800 text-lg font-bold text-white">
              {(displayUserName(user)[0] || 'U').toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-navy-900">{displayUserName(user)}</h2>
              <p className="text-sm text-slate-500">@{user?.username}</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-navy-200 bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-800">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
            {isAdmin ? 'Administrator' : ROLE_LABELS[user?.role] || user?.role}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <SuccessAlert message={success} />
          <ErrorAlert message={error} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="first_name">First name</label>
              <input id="first_name" name="first_name" className="input" value={form.first_name} onChange={update} />
              <FieldError name="first_name" />
            </div>
            <div>
              <label className="label" htmlFor="last_name">Last name</label>
              <input id="last_name" name="last_name" className="input" value={form.last_name} onChange={update} />
              <FieldError name="last_name" />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" name="email" type="email" className="input" value={form.email} onChange={update} />
              <FieldError name="email" />
            </div>
            <div>
              <label className="label" htmlFor="department">Department</label>
              <input id="department" name="department" className="input" value={form.department} onChange={update} />
              <FieldError name="department" />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
