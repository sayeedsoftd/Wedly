import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shield, Sparkles } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getErrorMessage } from '../services/api'
import { Button } from '../components/common/UI'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export function AdminLoginPage() {
  useDocumentMeta({
    title: 'Admin Portal Login | WEDLY',
    description: 'Authorized WEDLY administrators sign in.',
    robots: 'noindex, nofollow',
  })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { login, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const user = await login(email, password)
      if (user?.role !== 'admin') {
        logout()
        toast.error('Administrator privileges are required to access the Admin Portal.')
        return
      }
      toast.success('Welcome to WEDLY Admin Studio.')
      navigate('/admin', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid administrator credentials.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#230B14] flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/45 p-8 shadow-editorial space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#782B3A] text-[#C6A15B] flex items-center justify-center mx-auto border border-[#C6A15B]/50">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#352A29]">WEDLY Admin Portal</h1>
          <p className="text-xs text-[#6E5B58]">Authorized platform administrators only</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@wedly.app"
              className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            <Sparkles className="w-4 h-4" />
            {submitting ? 'Verifying...' : 'Sign In to Admin Panel'}
          </Button>
        </form>

        <div className="text-center text-xs text-[#6E5B58]">
          <Link to="/login" className="hover:text-[#782B3A] underline">Couple Login</Link> ·{' '}
          <Link to="/" className="hover:text-[#782B3A] underline">Back to Website</Link>
        </div>
      </div>
    </div>
  )
}
