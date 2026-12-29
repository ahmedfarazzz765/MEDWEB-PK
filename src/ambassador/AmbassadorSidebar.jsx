import { Link } from 'react-router-dom'
import { LayoutDashboard, User, CreditCard, Link2, Users, Gift, HelpCircle, X, Menu } from 'lucide-react'
import logo from '../assets/medweb.webp'

export const NAV_ITEMS = [
  { key:'dashboard', label:'Overview', icon:LayoutDashboard, to:'/ambassador/dashboard' },
  { key:'profile', label:'My Profile', icon:User, to:'/ambassador/profile' },
  { key:'card', label:'My Documents', icon:CreditCard, to:'/ambassador/card' },
  { key:'referral-link', label:'Referral Campaigns', icon:Link2, to:'/ambassador/referral-link' },
  { key:'referrals', label:'Referrals & Earnings', icon:Users, to:'/ambassador/referrals' },
  { key:'rewards', label:'Rewards & Certificates', icon:Gift, to:'/ambassador/rewards' },
  { key:'help', label:'Help & Support', icon:HelpCircle, to:'/ambassador/help' },
]
function Brand(){return <div className="flex shrink-0 items-center gap-3 px-5 py-6 border-b border-white/10"><img src={logo} alt="MEDWEB" className="h-11 w-11 object-contain rounded-lg bg-white p-1"/><div><div className="text-xl font-black text-white">MED<span className="text-[#8bce55]">WEB</span></div><div className="text-[10px] text-slate-300">Ambassador Portal</div></div></div>}
function NavList({active,onNavigate}){return <nav aria-label="Portal navigation" className="flex-1 min-h-0 px-3 py-5 space-y-1 overflow-y-auto">{NAV_ITEMS.map(({key,label,icon:Icon,to})=><Link key={key} to={to} onClick={onNavigate} aria-current={active===key?'page':undefined} className={'flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold '+(active===key?'bg-[#203b55] border-l-[3px] border-[#8bce55] text-white':'text-slate-300 hover:bg-white/10 border-l-[3px] border-transparent')}><Icon size={18}/>{label}</Link>)}</nav>}
export default function AmbassadorSidebar({active,mobileOpen,onCloseMobile,onOpenMobile}){return <>
  <aside className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-40 w-60 bg-[#0a1b3d]"><Brand/><NavList active={active}/><div className="shrink-0 border-t border-white/10 px-5 py-5 text-xs text-slate-300">Connecting Medical Minds</div></aside>
  {mobileOpen&&<div className="lg:hidden fixed inset-0 z-[70]"><button aria-label="Close menu" className="absolute inset-0 bg-black/50" onClick={onCloseMobile}/><aside className="absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-[#0a1b3d] flex flex-col shadow-xl"><Brand/><button aria-label="Close navigation" className="absolute right-3 top-3 text-white" onClick={onCloseMobile}><X size={21}/></button><NavList active={active} onNavigate={onCloseMobile}/></aside></div>}
  <nav aria-label="Mobile navigation" className="lg:hidden fixed z-40 bottom-0 left-0 right-0 bg-white border-t border-slate-200 grid grid-cols-5 px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-sm">
  {NAV_ITEMS.filter(x=>['dashboard','profile','referral-link','card'].includes(x.key)).map(({key,icon:Icon,to})=><Link key={key} to={to} aria-current={active===key?'page':undefined} className={'flex flex-col items-center gap-1 text-[10px] font-semibold '+(active===key?'text-[#1655c3]':'text-slate-500')}><Icon size={21}/>{{dashboard:'Home',profile:'Profile',card:'Documents','referral-link':'Campaigns'}[key]}</Link>)}
  <button onClick={onOpenMobile} className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-500"><Menu size={21}/>More</button></nav>
</>}
