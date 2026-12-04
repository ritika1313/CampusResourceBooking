import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { GraduationCap, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { registerRequest } from '../api/auth'
import { parseError } from '../utils/format'
import ErrorAlert from '../components/ErrorAlert'

export default function Register() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    username: '',
    email: '',
    role: 'STUDENT',
    department: '',
    password: '',
    confirm: '',
  })
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setFieldErrors({})

    if (form.password !== form.confirm) {
      setFieldErrors({ confirm: 'Passwords do not match.' })
      return
    }

    setSubmitting(true)
    try {
      const { confirm, ...data } = form
      await registerRequest({
        ...data,
        username: data.username.trim(),
        email: data.email.trim(),
        first_name: data.first_name.trim(),
        last_name: data.last_name.trim(),
        department: data.department.trim(),
      })
      navigate('/login', { state: { registered: true } })
    } catch (err) {
      const parsed = parseError(err)
      setError(parsed.message)
      setFieldErrors(parsed.fields)
    } finally {
      setSubmitting(false)
    }
  }

  const FieldError = ({ name }) =>
    fieldErrors[name] ? <p className="field-error">{fieldErrors[name]}</p> : null

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-800 text-teal-400">
            <GraduationCap className="h-5 w-5" />
          </div>
          <span className="text-lg font-semibold text-navy-900">Campus Booking</span>
        </div>

        <div className="panel p-7">
          <h1 className="text-xl font-bold text-navy-900">Create your campus account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Student and faculty accounts can register here. Administrator accounts are provisioned by the system administrator.
          </p>

          <div className="mt-4">
            <ErrorAlert message={error} />
          </div>

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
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
              <label className="label" htmlFor="username">Username *</label>
              <input id="username" name="username" className="input" value={form.username} onChange={update} required />
              <FieldError name="username" />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" name="email" type="email" className="input" value={form.email} onChange={update} />
              <FieldError name="email" />
            </div>
            <div>
              <label className="label" htmlFor="role">Role *</label>
              <select id="role" name="role" className="input" value={form.role} onChange={update}>
                <option value="STUDENT">Student</option>
                <option value="FACULTY">Faculty</option>
              </select>
              <FieldError name="role" />
            </div>
            <div>
              <label className="label" htmlFor="department">Department</label>
              <input id="department" name="department" className="input" placeholder="e.g., Computer Science" value={form.department} onChange={update} />
              <FieldError name="department" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password *</label>
              <input id="password" name="password" type="password" className="input" value={form.password} onChange={update} required autoComplete="new-password" />
              <FieldError name="password" />
            </div>
            <div>
              <label className="label" htmlFor="confirm">Confirm password *</label>
              <input id="confirm" name="confirm" type="password" className="input" value={form.confirm} onChange={update} required autoComplete="new-password" />
              <FieldError name="confirm" />
            </div>

            <div className="pt-2 sm:col-span-2">
              <button type="submit" className="btn-primary w-full py-2.5" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? 'Creating account…' : 'Create account'}
              </button>
            </div>
          </form>
        </div>

        <p className="mt-5 text-center text-sm text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-teal-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
