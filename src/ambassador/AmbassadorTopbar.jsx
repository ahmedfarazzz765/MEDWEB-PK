import { useState, useRef, useEffect } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '../firebase/config'
import { Menu, ChevronDown, LogOut } from 'lucide-react'
import CoverImage from '../components/CoverImage'
import logo from '../assets/medweb.webp'

export default function AmbassadorTopbar({ ambassador, onOpenMobileNav }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    const onClick = e => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div className="sticky top-0 z-30 bg-white border-b border-gray-100 px-4 sm:px-6 py-3 flex items-center gap-3 sm:gap-5">
      <button onClick={onOpenMobileNav} aria-label="Open navigation" className="lg:hidden p-2 -ml-2 rounded-lg text-gray-500 hover:bg-gray-50 shrink-0">
        <Menu size={20} />
      </button>

      {/* Brand mark — same logo/tagline used site-wide (AdminLogin.jsx, email
          templates: "Connecting Medical Minds") */}
      <div className="flex items-center gap-2.5 shrink-0">
        <img src={logo} alt="MEDWEB" className="w-9 h-9 object-contain" />
        <div className="hidden sm:block leading-tight">
          <div className="font-black text-[#0B1220] text-sm">MEDWEB<span className="text-[#64ac37]">-PK</span></div>
          <div className="text-[10px] text-gray-400 font-medium">Connecting Medical Minds</div>
        </div>
      </div>

      <div className="flex-1 min-w-0"><span className="hidden md:block text-sm font-semibold text-slate-600">Ambassador Portal</span></div>
      <div className="relative shrink-0" ref={menuRef}>
        <button aria-label="Account menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)} className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl hover:bg-gray-50 transition-colors">
          {ambassador.imageUrl
            ? <CoverImage src={ambassador.imageUrl} alt={ambassador.name} bias="center 25%" className="w-8 h-8 rounded-full shrink-0" />
            : <div className="w-8 h-8 rounded-full bg-[#0B1220] flex items-center justify-center text-white font-bold text-xs shrink-0">{ambassador.name?.charAt(0)}</div>}
          <span className="hidden sm:block text-sm font-semibold text-[#1a1a1a] max-w-[120px] truncate">{ambassador.name}</span>
          <ChevronDown size={14} className="text-gray-400 hidden sm:block" />
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-40">
            <div className="px-3.5 py-2 border-b border-gray-50">
              <div className="text-sm font-bold text-[#1a1a1a] truncate">{ambassador.name}</div>
              <div className="text-xs text-gray-400 truncate">{auth.currentUser?.email}</div>
            </div>
            <button onClick={() => signOut(auth)} className="w-full flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-red-500 hover:bg-red-50 transition-colors">
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
