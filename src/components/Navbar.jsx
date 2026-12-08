import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Menu, X, ChevronDown, MessageCircle } from 'lucide-react'
import { useSiteSettings } from '../hooks/useSiteSettings'
import { useSiteData } from '../hooks/useSiteData'
import { DEFAULT_BLOG_CATEGORIES } from '../constants/blogCategories'
import useAmbElection from '../hooks/useAmbElection'
import Logo from './Logo'

// Small pulsing dot shown next to the "Ambassador Program" nav link while
// applications or voting are live — same green used across the Ambassador
// Programme's other promo surfaces.
function AmbPulseDot() {
  return (
    <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#64ac37] opacity-75" />
      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#64ac37]" />
    </span>
  )
}

const DEFAULTS = {
  navTagline: 'Connecting Medical Minds',
  communityLink: '',
  navLinks: [
    { label: 'Home', href: '/' },
    { label: 'Courses', href: '/courses' },
    { label: 'Webinars', href: '/webinars' },
    { label: 'Ambassador Program', href: '/ambassador' },
    { label: 'Team', href: '/team' },
    { label: 'Certificates', href: '#certificates' },
    { label: 'Blog', href: '/blog' },
    { label: 'Events', href: '/events' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ],
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { blogCategories: blogDbCategories } = useSiteData()
  const { navTagline: tagline, navLinks: rawNavLinks, communityLink } = useSiteSettings(DEFAULTS)
  const navigate = useNavigate()
  const location = useLocation()
  const { status: ambStatus } = useAmbElection()
  const showAmbDot = ambStatus === 'open' || ambStatus === 'voting'

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const blogCategoryNames = useMemo(() => {
    const set = new Set(DEFAULT_BLOG_CATEGORIES)
    blogDbCategories.forEach(c => { if (c.name?.trim()) set.add(c.name.trim()) })
    return Array.from(set)
  }, [blogDbCategories])

  // Older saved site-settings (or the admin's own nav-links editor default)
  // may not include the Team link — guarantee it always shows regardless.
  const navLinks = useMemo(() => {
    // Ambassador Programme 2027 lives at /ambassador (saved nav settings still hold the old '#ambassadors' anchor)
    const links = rawNavLinks.map(l => (l.href === '#ambassadors' ? { ...l, href: '/ambassador' } : l))
    if (links.some(l => l.href === '/team')) return links
    const teamLink = { label: 'Team', href: '/team' }
    const blogIdx = links.findIndex(l => l.label === 'Blog')
    const insertAt = blogIdx !== -1 ? blogIdx : links.length
    return [...links.slice(0, insertAt), teamLink, ...links.slice(insertAt)]
  }, [rawNavLinks])

  const handleLinkClick = (e, href) => {
    if (href.startsWith('/')) {
      e.preventDefault()
      setMenuOpen(false)
      navigate(href)
      return
    }

    if (!href.startsWith('#')) return
    if (location.pathname === '/') return // Native scroll fine when on homepage
    e.preventDefault()
    setMenuOpen(false)
    navigate('/' + href)
  }

  const goToBlogCategory = category => {
    setMenuOpen(false)
    navigate(category ? `/blog?category=${encodeURIComponent(category)}` : '/blog')
  }

  return (
    <nav
      className={`sticky top-0 z-50 transition-all duration-300 relative ${
        scrolled
          ? 'bg-white/96 backdrop-blur-md shadow-md py-2'
          : 'bg-white py-3 border-b border-gray-100'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">

          {/* Logo + Brand Name */}
          <a href="#home" onClick={e => handleLinkClick(e, '#home')} className="flex items-center gap-2.5 flex-shrink-0">
            <Logo
              alt="MEDWEB Logo"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain"
            />

            <span className="flex flex-col leading-none">
              <span className="text-2xl sm:text-[26px] font-extrabold tracking-wide">
                <span className="text-[#1655c3]">MED</span><span className="text-[#64ac37]">WEB</span>
              </span>
              <span className="text-[11px] font-medium text-gray-500 tracking-wide mt-0.5">
                {tagline}
              </span>
            </span>
          </a>

          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center gap-0.5">
            {navLinks.map((link) => (
              link.label === 'Blog' ? (
                <div key={link.label} className="relative group">
                  <a
                    href={link.href}
                    onClick={e => handleLinkClick(e, link.href)}
                    className="flex items-center gap-1 px-3 py-2 text-[13px] font-semibold text-gray-700 hover:text-[#1655c3] rounded-lg hover:bg-blue-50 transition-all duration-200 whitespace-nowrap"
                  >
                    {link.label} <ChevronDown size={13} className="text-gray-400 group-hover:text-[#1655c3] transition-colors" />
                  </a>
                  <div className="absolute left-0 top-full pt-2 opacity-0 invisible translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-150 z-50">
                    <div className="min-w-[200px] bg-white rounded-xl shadow-xl border border-gray-100 py-2">
                      <button
                        onClick={() => goToBlogCategory('')}
                        className="w-full text-left px-4 py-2 text-[13px] font-semibold text-gray-700 hover:text-[#1655c3] hover:bg-blue-50 transition-colors"
                      >
                        All Posts
                      </button>
                      {blogCategoryNames.length > 0 && <div className="my-1 border-t border-gray-50" />}
                      {blogCategoryNames.map(cat => (
                        <button
                          key={cat}
                          onClick={() => goToBlogCategory(cat)}
                          className="w-full text-left px-4 py-2 text-[13px] text-gray-600 hover:text-[#1655c3] hover:bg-blue-50 transition-colors"
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={e => handleLinkClick(e, link.href)}
                  className="flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold text-gray-700 hover:text-[#1655c3] rounded-lg hover:bg-blue-50 transition-all duration-200 whitespace-nowrap"
                >
                  {link.label}
                  {link.href === '/ambassador' && showAmbDot && <AmbPulseDot />}
                </a>
              )
            ))}
          </div>

          {/* Join MEDWEB Community — replaces the old search box */}
          {communityLink && (
            <a
              href={communityLink}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center gap-2 whitespace-nowrap text-xs font-bold px-4 py-2.5 rounded-full text-white shadow-sm hover:shadow-md transition-all duration-200 flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #25D366, #1655c3)' }}
            >
              <MessageCircle size={15} />
              Join MEDWEB Community
            </a>
          )}

          {/* Mobile Menu Toggle Button */}
          <button
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? (
              <X size={22} className="text-gray-700" />
            ) : (
              <Menu size={22} className="text-gray-700" />
            )}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {menuOpen && (
          <div className="lg:hidden mt-2 pb-4 border-t border-gray-100 pt-3 bg-white rounded-2xl shadow-xl px-4">
            {navLinks.map((link) => (
              link.label === 'Blog' ? (
                <div key={link.label}>
                  <a
                    href={link.href}
                    className="block px-3 py-2.5 text-sm font-semibold text-gray-700 hover:text-[#1655c3] hover:bg-blue-50 rounded-lg transition-all"
                    onClick={e => handleLinkClick(e, link.href)}
                  >
                    {link.label}
                  </a>
                  <div className="pl-4 border-l-2 border-blue-50 ml-4 mb-1">
                    <button
                      onClick={() => goToBlogCategory('')}
                      className="block w-full text-left px-3 py-2 text-xs font-semibold text-gray-500 hover:text-[#1655c3] rounded-lg transition-all"
                    >
                      All Posts
                    </button>
                    {blogCategoryNames.map(cat => (
                      <button
                        key={cat}
                        onClick={() => goToBlogCategory(cat)}
                        className="block w-full text-left px-3 py-2 text-xs font-medium text-gray-500 hover:text-[#1655c3] rounded-lg transition-all"
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  className="flex items-center gap-1.5 px-3 py-2.5 text-sm font-semibold text-gray-700 hover:text-[#1655c3] hover:bg-blue-50 rounded-lg transition-all"
                  onClick={e => handleLinkClick(e, link.href)}
                >
                  {link.label}
                  {link.href === '/ambassador' && showAmbDot && <AmbPulseDot />}
                </a>
              )
            ))}

            {communityLink && (
              <a
                href={communityLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-2 mt-3 text-center py-2.5 rounded-lg text-xs font-bold text-white"
                style={{ background: 'linear-gradient(135deg, #25D366, #1655c3)' }}
              >
                <MessageCircle size={14} /> Join MEDWEB Community
              </a>
            )}
          </div>
        )}
      </div>

      {/* Dual-Color Tilted Bottom Accent Line (Green #64ac37 + Blue #1655c3) */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px] overflow-hidden bg-[#64ac37]">
        <div
          className="absolute inset-0 bg-[#1655c3]"
          style={{ clipPath: 'polygon(45% 0, 100% 0, 100% 100%, 55% 100%)' }}
        />
      </div>
    </nav>
  )
}
