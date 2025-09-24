import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const Dashboard = () => {
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    // Redirect users to their role-specific dashboard
    if (user?.role === 'doctor') {
      navigate('/dashboard', { replace: true })
    } else if (user?.role === 'admin') {
      navigate('/dashboard', { replace: true })
    } else if (user?.role === 'patient') {
      navigate('/dashboard', { replace: true })
    }
  }, [user, navigate])

  // This component should not be rendered directly
  return null
}

export default Dashboard