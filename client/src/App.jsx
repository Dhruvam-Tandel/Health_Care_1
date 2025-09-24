import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Dashboard from './pages/Dashboard'
import Appointments from './pages/Appointments'
import Profile from './pages/Profile'
import MedicalRecords from './pages/MedicalRecords'
import Vitals from './pages/Vitals'
import DiseaseGuide from './pages/DiseaseGuide'
import NotFound from './pages/NotFound'
import AdminDashboard from './pages/admin/AdminDashboard'
import DoctorDashboard from './pages/doctor/DoctorDashboard'
import PatientDashboard from './pages/patient/PatientDashboard'
// Doctor-specific imports
import PatientManagement from './pages/doctor/PatientManagement'
import Schedule from './pages/doctor/Schedule'
import PatientRecords from './pages/doctor/PatientRecords'
import TreatmentPlans from './pages/doctor/TreatmentPlans'
import MedicalReports from './pages/doctor/MedicalReports'

function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  // Role-based dashboard routing
  const getDashboard = () => {
    if (user?.role === 'admin') return <AdminDashboard />
    if (user?.role === 'doctor') return <DoctorDashboard />
    if (user?.role === 'patient') return <PatientDashboard />
    return <Dashboard />
  }

  // Role-based route protection
  const ProtectedRoute = ({ children, allowedRoles }) => {
    if (!allowedRoles.includes(user?.role)) {
      return <Navigate to="/dashboard" replace />
    }
    return children
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Layout><Navigate to="/dashboard" replace /></Layout>}
      />
      <Route
        path="/dashboard"
        element={<Layout>{getDashboard()}</Layout>}
      />
      
      {/* Patient-specific routes */}
      <Route 
        path="/appointments" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['patient', 'doctor', 'admin']}>
              <Appointments />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/medical-records" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['patient', 'doctor', 'admin']}>
              <MedicalRecords />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/vitals" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['patient']}>
              <Vitals />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/disease-guide" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['patient']}>
              <DiseaseGuide />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/profile" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['patient', 'doctor', 'admin']}>
              <Profile />
            </ProtectedRoute>
          </Layout>
        } 
      />
      
      {/* Doctor-specific routes */}
      <Route 
        path="/doctor/patients" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['doctor']}>
              <PatientManagement />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/doctor/schedule" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['doctor']}>
              <Schedule />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/doctor/records" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['doctor']}>
              <PatientRecords />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/doctor/treatments" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['doctor']}>
              <TreatmentPlans />
            </ProtectedRoute>
          </Layout>
        } 
      />
      <Route 
        path="/doctor/reports" 
        element={
          <Layout>
            <ProtectedRoute allowedRoles={['doctor']}>
              <MedicalReports />
            </ProtectedRoute>
          </Layout>
        } 
      />
      
      <Route path="*" element={<Layout><NotFound /></Layout>} />
    </Routes>
  )
}

export default App 