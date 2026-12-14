import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [features, setFeatures] = useState({})
  const [loading, setLoading] = useState(true)

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('wedly_token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return null
    }
    try {
      const res = await api.get('/auth/me')
      const data = res.data?.data
      setUser(data.user)
      setFeatures(data.features || {})
      return data.user
    } catch {
      localStorage.removeItem('wedly_token')
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshMe()
  }, [refreshMe])

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password })
    const data = res.data.data
    localStorage.setItem('wedly_token', data.access_token)
    setUser(data.user)
    setFeatures(data.features || {})
    return data.user
  }

  const register = async (fullName, email, password) => {
    const res = await api.post('/auth/register', { full_name: fullName, email, password })
    const data = res.data.data
    localStorage.setItem('wedly_token', data.access_token)
    setUser(data.user)
    setFeatures(data.features || {})
    return data.user
  }

  const googleLogin = async (idToken) => {
    const res = await api.post('/auth/google', { id_token: idToken })
    const data = res.data.data
    localStorage.setItem('wedly_token', data.access_token)
    setUser(data.user)
    setFeatures(data.features || {})
    return data.user
  }

  const logout = () => {
    localStorage.removeItem('wedly_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        features,
        loading,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'admin',
        login,
        register,
        googleLogin,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
