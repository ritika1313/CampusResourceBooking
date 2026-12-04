import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { GraduationCap, Loader2, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { parseError } from '../utils/format'
import ErrorAlert from '../components/ErrorAlert'
import SuccessAlert from '../components/SuccessAlert'

export default function Login() {
  const { user, login } = useAuth()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const redirectTo = location.state?.from || '/'
  if (user) return <Navigate to={redirectTo} replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(username.trim(), password)
    } catch (err) {
      setError(parseError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left branding panel */}
      <div className="hidden w-5/12 flex-col justify-between bg-navy-900 p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 text-teal-400">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-semibold leading-tight">Campus Booking</p>
            <p className="text-xs text-navy-300">Resource, Lab &amp; Facility Portal</p>
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="text-3xl font-semibold leading-snug">
            Reserve classrooms, labs and seminar halls with real-time clash checks.
          </h2>
          <ul className="space-y-3.5 text-sm text-navy-200">
            <li className="border-l-2 border-teal-400 pl-3.5">
              Inspect occupied slots and check availability before submitting a request
            </li>
            <li className="border-l-2 border-teal-400 pl-3.5">
              Automatic 3-way conflict detection across room, faculty and student batch
            </li>
            <li className="border-l-2 border-teal-400 pl-3.5">
              Role-specific workspaces for Students, Faculty and Administrators
            </li>
          </ul>
        </div>

        <p className="text-xs text-navy-400">Campus Resource, Lab &amp; Facility Booking System</p>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <GraduationCap className="h-7 w-7 text-navy-800" />
            <span className="text-lg font-semibold text-navy-900">Campus Booking</span>
          </div>

          <div className="panel p-7">
            <h1 className="text-2xl font-bold text-navy-900">Sign in</h1>
            <p className="mt-1 text-sm text-slate-500">Use your campus account credentials to continue.</p>

            <div className="mt-5 space-y-3">
              {location.state?.registered && (
                <SuccessAlert message="Account created successfully. You can sign in now." />
              )}
              <ErrorAlert message={error} />
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="label" htmlFor="username">Username</label>
                <input
                  id="username"
                  className="input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter your username"
                  required
                />
              </div>

              <div>
                <label className="label" htmlFor="password">Password</label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    className="input pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn-primary w-full py-2.5" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-sm text-slate-500">
            New to the portal?{' '}
            <Link to="/register" className="font-semibold text-teal-700 hover:underline">
              Create a Student or Faculty account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
