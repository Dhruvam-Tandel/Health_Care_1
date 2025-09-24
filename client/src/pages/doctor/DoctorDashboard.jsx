import { useState, useEffect } from 'react'
import { Calendar, Users, Activity, TrendingUp, Clock, AlertCircle, CheckCircle, User, Phone, Mail, Trash2 } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import toast from 'react-hot-toast'

const DoctorDashboard = () => {
  const { user, api, logout } = useAuth()
  const [stats, setStats] = useState({})
  const [recentAppointments, setRecentAppointments] = useState([])
  const [loading, setLoading] = useState(true)

  const handleDeleteAccount = async () => {
    if (window.confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      try {
        await api.delete('/auth/account')
        toast.success('Account deleted successfully')
        logout()
      } catch (error) {
        console.error('Error deleting account:', error)
        toast.error('Failed to delete account')
      }
    }
  }

  useEffect(() => {
    const loadData = async () => {
      try {
        // Appointments stats for this doctor
        const [statsRes, apptRes] = await Promise.all([
          api.get('/appointments/stats/overview'),
          api.get('/appointments', { params: { limit: 5 } })
        ])

        const byStatus = statsRes.data.byStatus || {}
        setStats({
          totalPatients: 0,
          activePatients: 0,
          todayAppointments: (byStatus.confirmed || 0) + (byStatus.pending || 0),
          pendingReports: 0,
          completedAppointments: byStatus.completed || 0,
          upcomingAppointments: byStatus.confirmed || 0
        })

        const recents = (apptRes.data.appointments || []).map(a => ({
          id: a.id,
          patientName: a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : '—',
          time: new Date(a.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          type: a.appointmentType?.replace('_',' ') || 'consultation',
          status: a.status,
          notes: a.notes || ''
        }))
        setRecentAppointments(recents)
      } catch (e) {
        console.error('Doctor dashboard load error', e)
        toast.error('Failed to load dashboard')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [api])

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-24 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Welcome Section */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Welcome back, Dr. {user?.firstName || user?.name || 'Doctor'}!
          </h1>
          <p className="text-gray-600">
            Here's what's happening with your patients today
          </p>
        </div>
        <button
          onClick={handleDeleteAccount}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center"
        >
          <Trash2 className="w-4 h-4 mr-2" />
          Delete Account
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">{stats.totalPatients}</div>
              <div className="text-sm text-gray-600">Total Patients</div>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <Calendar className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">{stats.todayAppointments}</div>
              <div className="text-sm text-gray-600">Today's Appointments</div>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <Activity className="h-6 w-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">{stats.activePatients}</div>
              <div className="text-sm text-gray-600">Active Patients</div>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <TrendingUp className="h-6 w-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">{stats.pendingReports}</div>
              <div className="text-sm text-gray-600">Pending Reports</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Appointments */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow border">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Recent Appointments</h2>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {recentAppointments.map((appointment) => (
                  <div key={appointment.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className="flex-shrink-0">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <User className="h-5 w-5 text-blue-600" />
                        </div>
                      </div>
                      <div>
                        <h3 className="font-medium text-gray-900">{appointment.patientName}</h3>
                        <p className="text-sm text-gray-600">{appointment.type} • {appointment.time}</p>
                        <p className="text-sm text-gray-500">{appointment.notes}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        appointment.status === 'completed' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {appointment.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions & Notifications */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-lg shadow border">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                <button 
                  onClick={() => window.location.href = '/appointments'}
                  className="w-full flex items-center justify-between p-3 text-left bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <div className="flex items-center">
                    <Calendar className="h-5 w-5 text-blue-600 mr-3" />
                    <span className="font-medium text-gray-900">Manage Appointments</span>
                  </div>
                  <span className="text-blue-600">→</span>
                </button>
                
                <button 
                  onClick={() => window.location.href = '/doctor/patients'}
                  className="w-full flex items-center justify-between p-3 text-left bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                >
                  <div className="flex items-center">
                    <Users className="h-5 w-5 text-green-600 mr-3" />
                    <span className="font-medium text-gray-900">Patient Management</span>
                  </div>
                  <span className="text-green-600">→</span>
                </button>
                
                <button 
                  onClick={() => window.location.href = '/doctor/treatment-plans'}
                  className="w-full flex items-center justify-between p-3 text-left bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
                >
                  <div className="flex items-center">
                    <Activity className="h-5 w-5 text-purple-600 mr-3" />
                    <span className="font-medium text-gray-900">Treatment Plans</span>
                  </div>
                  <span className="text-purple-600">→</span>
                </button>
                
                <button 
                  onClick={() => window.location.href = '/doctor/medical-reports'}
                  className="w-full flex items-center justify-between p-3 text-left bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors"
                >
                  <div className="flex items-center">
                    <TrendingUp className="h-5 w-5 text-orange-600 mr-3" />
                    <span className="font-medium text-gray-900">Medical Reports</span>
                  </div>
                  <span className="text-orange-600">→</span>
                </button>
              </div>
            </div>
          </div>

          {/* Today's Summary */}
          <div className="bg-white rounded-lg shadow border">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Today's Summary</h2>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Completed Appointments</span>
                  <span className="font-semibold text-green-600">{stats.completedAppointments}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Upcoming Appointments</span>
                  <span className="font-semibold text-blue-600">{stats.upcomingAppointments}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Pending Reports</span>
                  <span className="font-semibold text-orange-600">{stats.pendingReports}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Active Patients</span>
                  <span className="font-semibold text-purple-600">{stats.activePatients}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-lg shadow border">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                <div className="flex items-start space-x-3">
                  <CheckCircle className="h-4 w-4 text-green-600 mt-0.5" />
                  <div>
                    <p className="text-sm text-gray-900">Completed appointment with John Smith</p>
                    <p className="text-xs text-gray-500">2 hours ago</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <AlertCircle className="h-4 w-4 text-orange-600 mt-0.5" />
                  <div>
                    <p className="text-sm text-gray-900">New lab report available for Sarah Johnson</p>
                    <p className="text-xs text-gray-500">4 hours ago</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <Clock className="h-4 w-4 text-blue-600 mt-0.5" />
                  <div>
                    <p className="text-sm text-gray-900">Appointment scheduled with Michael Brown</p>
                    <p className="text-xs text-gray-500">1 day ago</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DoctorDashboard