import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Menu, X, Sparkles, LayoutDashboard, Shield, LogOut } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { usePublicSettings } from '../../hooks/usePublicSettings'
import { Button } from '../common/UI'

export function Navbar() {
  const [open, setOpen] = useState(false)
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const { brand } = usePublicSettings()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    setOpen(false)
    navigate('/')
  }

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'Templates', to: '/templates' },
    { label: 'How It Works', to: '/#how-it-works' },
    { label: 'Features', to: '/#features' },
  ]

  return (
    <header className="sticky top-0 z-50 border-b border-[#C6A15B]/25 bg-[#FFF9F1]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          {brand?.logo_url ? (
            <img src={brand.logo_url} alt={brand.name || 'WEDLY'} className="w-9 h-9 rounded-xl object-cover border border-[#C6A15B]/50" />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-[#782B3A] flex items-center justify-center border border-[#C6A15B]/50 group-hover:bg-[#5C1F30] transition-colors">
              <Sparkles className="w-4 h-4 text-[#C6A15B]" />
            </div>
          )}
          <div>
            <span className="font-serif text-xl font-bold tracking-[0.14em] text-[#5C1F30]">{brand?.name || 'WEDLY'}</span>
            <span className="hidden sm:block text-[10px] tracking-[0.2em] uppercase text-[#6E5B58] -mt-0.5">
              Wedding Stationery
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#352A29]">
          {navLinks.map((item) =>
            item.to.includes('#') ? (
              <a
                key={item.label}
                href={item.to}
                className="hover:text-[#782B3A] transition-colors"
              >
                {item.label}
              </a>
            ) : (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  `hover:text-[#782B3A] transition-colors ${isActive ? 'text-[#782B3A] font-semibold' : ''}`
                }
              >
                {item.label}
              </NavLink>
            )
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          {isAuthenticated ? (
            <>
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="outline" size="sm">
                    <Shield className="w-3.5 h-3.5" /> Admin
                  </Button>
                </Link>
              )}
              <Link to="/dashboard">
                <Button variant="secondary" size="sm">
                  <LayoutDashboard className="w-3.5 h-3.5" /> Dashboard
                </Button>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5B58] hover:text-[#782B3A] px-2 py-2"
                title={`Signed in as ${user?.full_name}`}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-[#352A29] hover:text-[#782B3A] px-3 py-2">
                Login
              </Link>
              <Link to="/register">
                <Button size="md">Create Invitation</Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="lg:hidden p-2 rounded-xl text-[#352A29] hover:bg-[#F3E5C9]/50"
          aria-label="Toggle navigation"
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-[#C6A15B]/25 bg-[#FFF9F1] px-4 py-4 space-y-3">
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={item.to}
              onClick={() => setOpen(false)}
              className="block py-2 text-sm font-medium text-[#352A29] hover:text-[#782B3A]"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3 border-t border-[#C6A15B]/20 flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                <Link to="/dashboard" onClick={() => setOpen(false)}>
                  <Button variant="secondary" className="w-full">Dashboard</Button>
                </Link>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setOpen(false)}>
                    <Button variant="outline" className="w-full">Admin Panel</Button>
                  </Link>
                )}
                <Button variant="ghost" onClick={handleLogout} className="w-full">
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)}>
                  <Button variant="outline" className="w-full">Login</Button>
                </Link>
                <Link to="/register" onClick={() => setOpen(false)}>
                  <Button className="w-full">Create Invitation</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
