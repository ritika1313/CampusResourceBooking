import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import FacultyDashboard from './FacultyDashboard'
import StudentDashboard from './StudentDashboard'

// Each role has its own home page. Administrators go to the separate admin portal.
export default function Dashboard() {
  const { isAdmin, isFaculty } = useAuth()
  if (isAdmin) return <Navigate to="/admin" replace />
  if (isFaculty) return <FacultyDashboard />
  return <StudentDashboard />
}
