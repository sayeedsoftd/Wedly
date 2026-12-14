import { Component } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { AlertTriangle, Sparkles, X } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { reportClientError } from '../../services/api'

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  ...props
}) {
  const variants = {
    primary:
      'bg-[#782B3A] text-[#FFF9F1] hover:bg-[#5C1F30] shadow-sm hover:shadow-md border border-transparent',
    secondary:
      'bg-[#F4DFDF] text-[#5C1F30] hover:bg-[#ECCACA] border border-[#782B3A]/12',
    gold:
      'bg-[#C6A15B] text-[#352A29] font-semibold hover:bg-[#B48E48] shadow-sm',
    outline:
      'bg-[#FFF9F1] text-[#352A29] border border-[#C6A15B]/50 hover:border-[#782B3A] hover:text-[#782B3A]',
    ghost:
      'bg-transparent text-[#352A29] hover:bg-[#782B3A]/6 hover:text-[#782B3A]',
    danger:
      'bg-rose-700 text-white hover:bg-rose-800',
  }
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs rounded-full',
    md: 'px-5 py-2.5 text-sm rounded-full',
    lg: 'px-7 py-3.5 text-base rounded-full',
  }

  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function Badge({ children, variant = 'default', className = '' }) {
  const styles = {
    default: 'bg-[#F3E5C9]/70 text-[#5C1F30] border-[#C6A15B]/45',
    premium: 'bg-[#F3E5C9] text-[#5C1F30] border-[#C6A15B]',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-800 border-rose-200',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  )
}

export function SkeletonCard() {
  return (
    <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-hidden animate-pulse">
      <div className="aspect-[3/4] bg-[#F3ECE2]" />
      <div className="p-5 space-y-3">
        <div className="h-4 w-2/3 bg-[#EDE3D6] rounded-full" />
        <div className="h-3 w-1/2 bg-[#F3ECE2] rounded-full" />
      </div>
    </div>
  )
}

export function EmptyState({ icon: Icon = Sparkles, title, description, action }) {
  return (
    <div className="rounded-3xl border border-dashed border-[#6D1A36]/20 bg-white/70 p-10 text-center max-w-lg mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-[#F7E7EB] text-[#6D1A36] flex items-center justify-center mx-auto mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="font-serif text-xl font-semibold text-[#2A1B20] mb-2">{title}</h3>
      <p className="text-sm text-[#6E5A60] mb-6 leading-relaxed">{description}</p>
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-3xl border border-rose-200 bg-rose-50/70 p-8 text-center max-w-lg mx-auto">
      <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto mb-3" />
      <h3 className="font-serif text-lg font-semibold text-rose-950 mb-1">Unable to load data</h3>
      <p className="text-sm text-rose-800/80 mb-5">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  )
}

export function PageLoader() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
      <div className="w-10 h-10 rounded-full border-2 border-[#D4AF37]/30 border-t-[#6D1A36] animate-spin" />
      <p className="text-sm text-[#6E5A60] tracking-wide">Preparing your WEDLY studio...</p>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="p-6 sm:p-10 max-w-6xl mx-auto space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded-full bg-[#EDE3D6]" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-3xl bg-white border border-[#C6A15B]/20" />
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="h-52 rounded-3xl bg-white border border-[#C6A15B]/20" />
        <div className="h-52 rounded-3xl bg-white border border-[#C6A15B]/20" />
      </div>
    </div>
  )
}

export function ConfirmDialog({
  isOpen,
  title = 'Confirm Action',
  description,
  confirmLabel = 'Confirm',
  variant = 'danger',
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4" onClick={onCancel}>
      <div
        className="bg-[#FFFDF9] rounded-3xl max-w-md w-full p-6 border border-[#C6A15B]/45 shadow-editorial space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-bold text-[#352A29]">{title}</h3>
          <button type="button" onClick={onCancel} className="p-1 rounded-full hover:bg-[#F3E5C9]/50">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-[#6E5B58] leading-relaxed">{description}</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button variant={variant} size="sm" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}

export class DashboardErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'An unexpected rendering error occurred.' }
  }

  componentDidCatch(error) {
    reportClientError('ui', error?.message || 'DashboardErrorBoundary caught an error')
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8">
          <ErrorState
            message={this.state.errorMessage}
            onRetry={() => this.setState({ hasError: false, errorMessage: '' })}
          />
        </div>
      )
    }
    return this.props.children
  }
}

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader />
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return children
}

export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader />
  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
