import { createContext, useContext, useState, useEffect } from 'react'
import { toast } from 'react-hot-toast'
import axios from 'axios'
import { initializeApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, getIdToken } from 'firebase/auth'

const AuthContext = createContext()

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)

  // Choose auth provider: 'local' (server JWT) or 'firebase'
  const authProvider = (import.meta.env.VITE_AUTH_PROVIDER || 'local').toLowerCase()
  const firebaseEnabled = authProvider === 'firebase' && Boolean(import.meta.env.VITE_FIREBASE_API_KEY)
  let firebaseAuth = null
  if (firebaseEnabled) {
    const firebaseConfig = {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID
    }
    const firebaseApp = initializeApp(firebaseConfig)
    firebaseAuth = getAuth(firebaseApp)
  }

  // Axios instance
  const api = axios.create({ baseURL: '/api' })
  api.interceptors.request.use((config) => {
    const stored = localStorage.getItem('token')
    if (stored) {
      config.headers.Authorization = `Bearer ${stored}`
    }
    return config
  })

  // Add response interceptor to handle 401 errors
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Clear invalid token and redirect to login
        setUser(null)
        setToken(null)
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        window.location.href = '/login'
      }
      return Promise.reject(error)
    }
  )

  useEffect(() => {
    if (firebaseEnabled && firebaseAuth) {
      const unsubscribe = onAuthStateChanged(firebaseAuth, async (fbUser) => {
        if (fbUser) {
          try {
            const idToken = await getIdToken(fbUser, true)
            localStorage.setItem('token', idToken)
            setToken(idToken)
            
            // Try to get user profile from backend
            try {
              const { data } = await api.get('/auth/profile')
              setUser(data.user)
              localStorage.setItem('user', JSON.stringify(data.user))
            } catch (e) {
              // If profile fetch fails, create a fallback user object
              const fallback = { 
                email: fbUser.email, 
                role: 'patient', 
                firstName: fbUser.displayName ? fbUser.displayName.split(' ')[0] : 'User',
                lastName: fbUser.displayName ? fbUser.displayName.split(' ').slice(1).join(' ') || 'Firebase' : 'Firebase'
              }
              setUser(fallback)
              localStorage.setItem('user', JSON.stringify(fallback))
            }
          } catch (error) {
            console.error('Firebase token error:', error)
            setUser(null)
            setToken(null)
          }
        } else {
          setUser(null)
          setToken(null)
          localStorage.removeItem('token')
          localStorage.removeItem('user')
        }
        setLoading(false)
      })
      return () => unsubscribe()
    } else {
      // Local server JWT mode
      const savedToken = localStorage.getItem('token')
      if (savedToken) {
        setToken(savedToken)
        // Only try to fetch profile if we have a token
        api.get('/auth/profile')
          .then(({ data }) => {
            setUser(data.user)
            localStorage.setItem('user', JSON.stringify(data.user))
          })
          .catch((error) => {
            console.error('Profile fetch error:', error)
            // Clear invalid token
            setUser(null)
            setToken(null)
            localStorage.removeItem('token')
            localStorage.removeItem('user')
          })
          .finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = async (email, password) => {
    if (firebaseEnabled && firebaseAuth) {
      try {
        await signInWithEmailAndPassword(firebaseAuth, email, password)
        // Try to also obtain a local JWT so API calls succeed even if backend Firebase is not configured
        try {
          const { data } = await api.post('/auth/login', { email, password })
          localStorage.setItem('token', data.token)
          localStorage.setItem('user', JSON.stringify(data.user))
          setToken(data.token)
          setUser(data.user)
        } catch (e) {
          // If local login fails, we'll rely on Firebase-only flow
        }
        toast.success('Login successful')
        return { success: true, user: JSON.parse(localStorage.getItem('user') || 'null') }
      } catch (error) {
        console.error('Firebase login error:', error)
        throw error
      }
    }
    // Local server JWT login
    try {
      const { data } = await api.post('/auth/login', { email, password })
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      setToken(data.token)
      setUser(data.user)
      toast.success('Login successful')
      return { success: true, user: data.user }
    } catch (error) {
      console.error('Local login error:', error)
      throw error
    }
  }

  const register = async (userData) => {
    if (firebaseEnabled && firebaseAuth) {
      try {
        const cred = await createUserWithEmailAndPassword(firebaseAuth, userData.email, userData.password)
        const idToken = await cred.user.getIdToken(/* forceRefresh */ true)
        localStorage.setItem('token', idToken)
        setToken(idToken)
        
        // Call backend to finalize profile and role
        try {
          const { data } = await api.post('/auth/register-firebase', userData, {
            headers: { Authorization: `Bearer ${idToken}` }
          })
          setUser(data.user)
          localStorage.setItem('user', JSON.stringify(data.user))
          toast.success('Registration successful')
          return { success: true, user: data.user }
        } catch (backendError) {
          // Backend likely not configured for Firebase; fall back to local server registration
          try {
            const { data } = await api.post('/auth/register', userData)
            localStorage.setItem('token', data.token)
            localStorage.setItem('user', JSON.stringify(data.user))
            setToken(data.token)
            setUser(data.user)
            toast.success('Registration successful')
            return { success: true, user: data.user }
          } catch (localErr) {
            console.error('Local registration error after Firebase sign-up:', localErr)
            throw localErr
          }
        }
      } catch (error) {
        console.error('Firebase registration error:', error)
        throw error
      }
    }
    // Local server registration: forward all fields including role-specific ones
    try {
      const { data } = await api.post('/auth/register', userData)
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
      setToken(data.token)
      setUser(data.user)
      toast.success('Registration successful')
      return { success: true, user: data.user }
    } catch (error) {
      console.error('Local registration error:', error)
      throw error
    }
  }

  const updateProfile = async (updates) => {
    try {
      const { data } = await api.put('/auth/profile', updates)
      setUser(data.user)
      localStorage.setItem('user', JSON.stringify(data.user))
      toast.success('Profile updated')
      return data.user
    } catch (error) {
      console.error('Profile update error:', error)
      throw error
    }
  }

  const logout = async () => {
    if (firebaseEnabled && firebaseAuth) {
      try {
        await signOut(firebaseAuth)
      } catch (error) {
        console.error('Firebase logout error:', error)
      }
    }
    setUser(null)
    setToken(null)
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    toast.success('Logged out successfully!')
  }

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    api,
    updateProfile
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
} 