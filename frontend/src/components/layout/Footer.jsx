import { Link } from 'react-router-dom'
import { Heart, Mail, Sparkles } from 'lucide-react'
import { usePublicSettings } from '../../hooks/usePublicSettings'

export function Footer() {
  const { brand, social } = usePublicSettings()

  return (
    <footer className="bg-[#5C1F30] text-[#FFF9F1] border-t border-[#C6A15B]/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              {brand.logo_url ? (
                <img src={brand.logo_url} alt={brand.name || 'WEDLY'} className="w-9 h-9 rounded-xl object-cover border border-[#C6A15B]/50" />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#782B3A] flex items-center justify-center border border-[#C6A15B]/50">
                  <Sparkles className="w-4 h-4 text-[#C6A15B]" />
                </div>
              )}
              <span className="font-serif text-2xl font-bold tracking-[0.14em] text-[#FFF9F1]">
                {brand.name || 'WEDLY'}
              </span>
            </div>
            <p className="text-sm text-[#F3E5C9] max-w-md leading-relaxed">
              {brand.tagline || 'Create Your Beautiful Wedding Story'}.{' '}
              {brand.footer_text || 'Bespoke illustrated digital wedding invitations designed with South Asian & Bengali heritage warmth and modern ease.'}
            </p>
            {brand.support_email && (
              <a
                href={`mailto:${brand.support_email}`}
                className="inline-flex items-center gap-2 text-xs text-[#C6A15B] hover:underline"
              >
                <Mail className="w-3.5 h-3.5" /> {brand.support_email}
              </a>
            )}
          </div>

          <div>
            <h4 className="font-serif text-sm font-semibold uppercase tracking-widest text-[#C6A15B] mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-[#F4DFDF]">
              <li><Link to="/templates" className="hover:text-white transition-colors">Templates</Link></li>
              <li><a href="/#how-it-works" className="hover:text-white transition-colors">How It Works</a></li>
              <li><a href="/#features" className="hover:text-white transition-colors">Features</a></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact</Link></li>
              <li><Link to="/terms" className="hover:text-white transition-colors">Terms</Link></li>
              <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-sm font-semibold uppercase tracking-widest text-[#C6A15B] mb-4">
              Studio &amp; Connect
            </h4>
            <ul className="space-y-2.5 text-sm text-[#F4DFDF]">
              <li><Link to="/register" className="hover:text-white transition-colors">Create Invitation</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Member Login</Link></li>
              <li><Link to="/dashboard" className="hover:text-white transition-colors">Couple Dashboard</Link></li>
              {social?.instagram && (
                <li><a href={social.instagram} target="_blank" rel="noreferrer" className="hover:text-white transition-colors">Instagram</a></li>
              )}
              {social?.pinterest && (
                <li><a href={social.pinterest} target="_blank" rel="noreferrer" className="hover:text-white transition-colors">Pinterest</a></li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#C6A15B]/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F3E5C9]/80">
          <p>© {new Date().getFullYear()} {brand.name || 'WEDLY'}. All rights reserved.</p>
          <p className="flex items-center gap-1.5">
            Crafted with <Heart className="w-3.5 h-3.5 text-[#C6A15B] fill-[#C6A15B]" /> for timeless celebrations
          </p>
        </div>
      </div>
    </footer>
  )
}
