import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Sparkles, Mail, Lock, User, ArrowRight } from 'lucide-react'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { Button } from '../components/common/UI'
import { Navbar } from '../components/layout/Navbar'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

function AuthShell({ title, subtitle, children }) {
  useDocumentMeta({
    title: `${title} | WEDLY`,
    description: subtitle || 'Access your free WEDLY wedding invitation workspace.',
    robots: 'noindex, nofollow',
  })
  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F1] text-[#352A29]">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/45 p-8 shadow-editorial">
          <div className="text-center mb-7">
            <div className="w-11 h-11 rounded-2xl bg-[#F4DFDF] text-[#782B3A] flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-5 h-5 text-[#782B3A]" />
            </div>
            <h1 className="font-serif text-3xl font-bold text-[#352A29]">{title}</h1>
            <p className="text-sm text-[#6E5B58] mt-1.5">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

function GoogleSignInBlock({ onSuccess }) {
  const [googleClientId, setGoogleClientId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || '')
  const btnRef = useRef(null)
  const toast = useToast()

  useEffect(() => {
    if (!googleClientId) {
      api.get('/auth/config').then((res) => {
        if (res.data?.data?.google_client_id) {
          setGoogleClientId(res.data.data.google_client_id)
        }
      }).catch(() => {})
    }
  }, [googleClientId])

  useEffect(() => {
    if (!googleClientId || !btnRef.current) return
    const existing = document.getElementById('google-gsi-script')
    const initGsi = () => {
      if (!window.google?.accounts?.id || !btnRef.current) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          try {
            await onSuccess(response.credential)
          } catch (err) {
            toast.error(getErrorMessage(err, 'Google sign-in failed.'))
          }
        },
      })
      window.google.accounts.id.renderButton(btnRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        shape: 'pill',
      })
    }

    if (existing) {
      initGsi()
      return
    }
    const script = document.createElement('script')
    script.id = 'google-gsi-script'
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = initGsi
    document.body.appendChild(script)
  }, [googleClientId, onSuccess, toast])

  if (!googleClientId) {
    return (
      <div className="mt-4 text-center text-xs text-[#8C757D] bg-[#FBF8F3] border border-[#2A1B20]/8 rounded-2xl px-3 py-2.5">
        Google Sign-In is available once <code className="font-mono">GOOGLE_CLIENT_ID</code> is configured.
      </div>
    )
  }

  return (
    <div className="mt-4">
      <div className="relative my-4 flex items-center justify-center">
        <div className="border-t border-[#2A1B20]/10 w-full" />
        <span className="bg-white px-3 text-xs text-[#7A5C66]">or</span>
        <div className="border-t border-[#2A1B20]/10 w-full" />
      </div>
      <div ref={btnRef} className="flex justify-center" />
    </div>
  )
}

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { login, googleLogin } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const redirectTo = searchParams.get('next') || location.state?.from?.pathname || '/dashboard'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const loggedUser = await login(email, password)
      toast.success(`Welcome back, ${loggedUser.full_name}!`)
      navigate(loggedUser.role === 'admin' && redirectTo === '/dashboard' ? '/admin' : redirectTo, { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid credentials.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogle = async (credential) => {
    const loggedUser = await googleLogin(credential)
    toast.success(`Welcome, ${loggedUser.full_name}!`)
    navigate(redirectTo, { replace: true })
  }

  return (
    <AuthShell title="Welcome Back" subtitle="Sign in to manage your wedding invitations">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#8C757D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm focus:outline-none focus:border-[#6D1A36]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52]">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs text-[#6D1A36] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#8C757D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm focus:outline-none focus:border-[#6D1A36]"
            />
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="w-4 h-4" />
        </Button>
      </form>

      <GoogleSignInBlock onSuccess={handleGoogle} />

      <p className="text-center text-sm text-[#6E5A60] mt-6">
        New to WEDLY?{' '}
        <Link to="/register" className="font-semibold text-[#6D1A36] hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  )
}

export function RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { register, googleLogin } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await register(fullName, email, password)
      toast.success('Welcome to WEDLY! Your studio is ready.')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create account.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogle = async (credential) => {
    await googleLogin(credential)
    toast.success('Account ready!')
    navigate('/dashboard', { replace: true })
  }

  return (
    <AuthShell title="Create Your Studio" subtitle="Begin crafting your bespoke digital wedding suite">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">
            Full Name
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#8C757D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Sophia & Liam"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm focus:outline-none focus:border-[#6D1A36]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#8C757D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="couple@example.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm focus:outline-none focus:border-[#6D1A36]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">
            Password (min. 8 characters)
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#8C757D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Choose a secure password"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm focus:outline-none focus:border-[#6D1A36]"
            />
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Creating Account...' : 'Get Started Free'} <ArrowRight className="w-4 h-4" />
        </Button>
      </form>

      <GoogleSignInBlock onSuccess={handleGoogle} />

      <p className="text-center text-sm text-[#6E5A60] mt-6">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#6D1A36] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const toast = useToast()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
      toast.success('Reset instructions issued.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell title="Reset Password" subtitle="We'll send a recovery link to your email">
      {sent ? (
        <div className="text-center space-y-4">
          <p className="text-sm text-[#5F4B52]">
            If an account exists for <strong>{email}</strong>, password reset instructions have been issued.
          </p>
          <Link to="/login">
            <Button variant="outline" className="w-full">Return to Login</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">
              Account Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm focus:outline-none focus:border-[#6D1A36]"
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const [token, setToken] = useState(searchParams.get('token') || '')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/auth/reset-password', { token, new_password: password })
      toast.success('Password updated! Please sign in.')
      navigate('/login')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell title="Set New Password" subtitle="Enter a strong new password for your account">
      <form onSubmit={handleSubmit} className="space-y-4">
        {!searchParams.get('token') && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">
              Reset Token
            </label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm"
            />
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">
            New Password
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className="w-full px-4 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm"
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Updating...' : 'Update Password'}
        </Button>
      </form>
    </AuthShell>
  )
}
