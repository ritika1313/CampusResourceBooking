import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Resources from './pages/Resources'
import Availability from './pages/Availability'
import NewBooking from './pages/NewBooking'
import MyBookings from './pages/MyBookings'
import Timetable from './pages/Timetable'
import Profile from './pages/Profile'
import AdminDashboard from './pages/AdminDashboard'
import AdminResources from './pages/AdminResources'
import AdminApprovals from './pages/AdminApprovals'
import AdminTimetable from './pages/AdminTimetable'
import AdminStudentGroups from './pages/AdminStudentGroups'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/availability" element={<Availability />} />
          <Route path="/bookings" element={<MyBookings />} />
          <Route path="/bookings/new" element={<NewBooking />} />
          <Route path="/timetable" element={<Timetable />} />
          <Route path="/profile" element={<Profile />} />

          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/approvals" element={<AdminApprovals />} />
            <Route path="/admin/resources" element={<AdminResources />} />
            <Route path="/admin/timetable" element={<AdminTimetable />} />
            <Route path="/admin/groups" element={<AdminStudentGroups />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
