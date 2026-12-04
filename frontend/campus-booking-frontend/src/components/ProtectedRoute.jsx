import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Loading from './Loading'
import EmptyState from './EmptyState'

export default function ProtectedRoute({ roles }) {
  const { user, checking, isAdmin } = useAuth()
  const location = useLocation()

  if (checking) return <Loading text="Checking your session…" full />

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  const effectiveRole = isAdmin ? 'ADMIN' : user.role
  if (roles && !roles.includes(effectiveRole)) {
    return (
      <div className="panel mx-auto max-w-lg">
        <EmptyState
          icon={ShieldAlert}
          title="Access denied"
          text="Your account does not have permission to view this page."
        />
      </div>
    )
  }

  return <Outlet />
}
