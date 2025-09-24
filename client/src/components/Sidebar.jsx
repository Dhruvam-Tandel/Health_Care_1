import { Link, useLocation } from 'react-router-dom'
import { X, Home, Calendar, User, LogOut, FileText, Activity, BookOpen, Users, BarChart3, Shield, Clock, ClipboardList, TrendingUp } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

const Sidebar = ({ open, setOpen }) => {
  const location = useLocation()
  const { user, logout } = useAuth()

  // Role-based navigation
  const navigation = [
    // Common for all roles
    { name: 'Dashboard', href: '/dashboard', icon: Home, roles: ['admin', 'doctor', 'patient'] },
    { name: 'Appointments', href: '/appointments', icon: Calendar, roles: ['admin', 'doctor', 'patient'] },
    { name: 'Profile', href: '/profile', icon: User, roles: ['admin', 'doctor', 'patient'] },
    
    // Patient-specific
    { name: 'Medical Records', href: '/medical-records', icon: FileText, roles: ['patient'] },
    { name: 'Vitals', href: '/vitals', icon: Activity, roles: ['patient'] },
    { name: 'Disease Guide', href: '/disease-guide', icon: BookOpen, roles: ['patient'] },
    
    // Doctor-specific
    { name: 'Patient Management', href: '/doctor/patients', icon: Users, roles: ['doctor'] },
    { name: 'My Schedule', href: '/doctor/schedule', icon: Clock, roles: ['doctor'] },
    { name: 'Patient Records', href: '/doctor/records', icon: FileText, roles: ['doctor'] },
    { name: 'Treatment Plans', href: '/doctor/treatments', icon: ClipboardList, roles: ['doctor'] },
    { name: 'Medical Reports', href: '/doctor/reports', icon: TrendingUp, roles: ['doctor'] },
    
    // Admin-specific
    { name: 'User Management', href: '/admin/users', icon: Users, roles: ['admin'] },
    { name: 'Medical Records', href: '/medical-records', icon: FileText, roles: ['admin'] },
    { name: 'Analytics', href: '/admin/analytics', icon: BarChart3, roles: ['admin'] },
    { name: 'Activity Logs', href: '/admin/logs', icon: Shield, roles: ['admin'] },
  ]

  const filteredNavigation = navigation.filter(item => item.roles.includes(user?.role || 'patient'))
  const isActive = (path) => location.pathname === path

  return (
    <>
      {/* Mobile sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between h-16 px-6 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-900">Smart Health Manager</h1>
          <button
            onClick={() => setOpen(false)}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <nav className="mt-6 px-6">
          <div className="space-y-2">
            {filteredNavigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  isActive(item.href)
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
                onClick={() => setOpen(false)}
              >
                <item.icon className="h-5 w-5 mr-3" />
                {item.name}
              </Link>
            ))}
          </div>
          <div className="mt-8 pt-6 border-t border-gray-200">
            <button
              onClick={logout}
              className="flex items-center w-full px-3 py-2 text-sm font-medium text-gray-600 rounded-md hover:bg-gray-50 hover:text-gray-900"
            >
              <LogOut className="h-5 w-5 mr-3" />
              Sign Out
            </button>
          </div>
        </nav>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-grow bg-white shadow-lg">
          <div className="flex items-center h-16 px-6 border-b border-gray-200">
            <h1 className="text-xl font-bold text-gray-900">Smart Health Manager</h1>
          </div>
          <nav className="flex-1 px-6 py-6">
            <div className="space-y-2">
              {filteredNavigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    isActive(item.href)
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <item.icon className="h-5 w-5 mr-3" />
                  {item.name}
                </Link>
              ))}
            </div>
            <div className="mt-8 pt-6 border-t border-gray-200">
              <button
                onClick={logout}
                className="flex items-center w-full px-3 py-2 text-sm font-medium text-gray-600 rounded-md hover:bg-gray-50 hover:text-gray-900"
              >
                <LogOut className="h-5 w-5 mr-3" />
                Sign Out
              </button>
            </div>
          </nav>
        </div>
      </div>
    </>
  )
}

export default Sidebar 