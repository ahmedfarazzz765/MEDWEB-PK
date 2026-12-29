import { Link } from 'react-router-dom'
import { Users, Wallet, Star, CreditCard, ArrowRight, Link2, ShieldCheck, HelpCircle, FileText, Trophy } from 'lucide-react'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import { isCardIssued, isLetterIssued } from '../lib/ambassadorDocuments'
import { computeAmbassadorRank } from '../lib/ambassadorRank'
import { referralAmount, summarizeCredits } from '../lib/courseReferrals'
import AmbassadorLayout from '../ambassador/AmbassadorLayout'
import useAmbassador from '../ambassador/useAmbassador'
import usePortalData from '../ambassador/usePortalData'

const paper='bg-white border border-slate-200 rounded-2xl p-4 sm:p-5'
export const profileCompletion = a => Math.round(100 * ['name','university','city','degreeProgram','semester','imageUrl'].filter(k=>String(a?.[k]||'').trim()).length/6)
const money = n => 'PKR '+n.toLocaleString('en-PK')
function Stat({icon:Icon,label,value,note,green}){return <div className={paper+' min-w-0'}><div className={'w-9 h-9 rounded-xl grid place-items-center mb-3 '+(green?'bg-green-50 text-green-700':'bg-blue-50 text-[#1655c3]')}><Icon size={19}/></div><div className="text-xl sm:text-2xl font-black text-[#0a1b3d] break-words">{value}</div><p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1">{label}</p><p className="text-[11px] text-slate-500 mt-1">{note}</p></div>}
export default function AmbassadorDashboard(){return <AmbassadorDashboardView ambassador={useAmbassador()}/>}
export function AmbassadorDashboardView({ambassador:a,preview=false}){
  const {courses,credits,registrations,thresholds,errors,retry}=usePortalData(a)
  if(!a)return <div className="min-h-screen grid place-items-center text-sm text-slate-500">{a===undefined?'Loading your dashboard…':'Session expired — please sign in again.'}</div>
  const totals=credits?summarizeCredits(credits):null, points=Number(a.points)||0
  const rank=computeAmbassadorRank(points,a.gender,thresholds)
  const docs=[{name:'Ambassador ID card',issued:isCardIssued(a),icon:CreditCard},{name:'Appointment letter',issued:isLetterIssued(a),icon:FileText}]
  const active=(courses||[]).filter(c=>referralAmount(c,'ambassador',a.id)!==null)
  const completion=profileCompletion(a)
  const route=(to,label)=><>{!preview&&<Link to={'/ambassador/'+to} className="inline-flex items-center gap-1 text-sm text-[#1655c3] font-bold">{label}<ArrowRight size={15}/></Link>}</>
  const content=<main className="max-w-[1320px] mx-auto px-4 sm:px-7 py-5 sm:py-7 space-y-5">
    <div><p className="text-xs font-semibold text-slate-500">Ambassador Portal / Overview</p><h1 className="text-2xl sm:text-3xl font-black text-[#0a1b3d] mt-1">Dashboard</h1></div>
    <section className="rounded-2xl bg-[#0a1b3d] text-white p-5 sm:p-7 relative overflow-hidden" style={{background:'linear-gradient(115deg,#0a1b3d 0%,#123a6e 70%,#22634f 100%)'}}>
      <div className="relative flex flex-col sm:flex-row sm:items-center gap-5"><div className="flex gap-4 items-center flex-1 min-w-0"><div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full shrink-0 overflow-hidden border-2 border-[#8bce55] bg-white/10 grid place-items-center font-bold text-xl">{a.imageUrl?<img src={a.imageUrl} alt="" className="w-full h-full object-cover"/>:a.name?.charAt(0)}</div><div className="min-w-0"><p className="text-xs text-slate-200">Welcome back,</p><h2 className="text-xl sm:text-3xl font-black break-words">{a.name}</h2><p className="text-sm text-[#c6e8b0] font-semibold">{displayAppointmentRole(a)}</p><p className="text-xs text-slate-200 break-all mt-1">{a.ambCode||a.referralCode||'Code pending'} · {a.status}</p></div></div>
      <div className="w-full sm:w-52 rounded-xl p-3 border border-white/20 bg-white/10"><div className="flex justify-between text-xs font-semibold mb-2"><span>Profile completion</span><span>{completion}%</span></div><div className="h-2 rounded-full bg-white/20"><div className="h-full rounded-full bg-[#8bce55]" style={{width:completion+'%'}}/></div>{!preview&&<Link to="/ambassador/profile" className="block text-xs font-bold mt-2 text-white">Edit profile →</Link>}</div></div>
    </section>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      <Stat icon={Users} label="Confirmed referrals" value={totals?.count??'—'} note="Admin-confirmed courses"/>
      <Stat icon={Wallet} label="Earned commission" value={totals?money(totals.amount):'—'} note="Not a payment receipt" green/>
      <Stat icon={Star} label="Referral points" value={points.toLocaleString()} note={rank.rank}/>
      <Stat icon={CreditCard} label="Documents issued" value={docs.filter(d=>d.issued).length+'/2'} note="Admin-issued credentials" green/>
    </div>
    {Object.keys(errors).length>0&&<div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex flex-wrap gap-2 items-center text-sm text-amber-900"><span>Some referral data is unavailable.</span><button onClick={retry} className="font-bold underline">Retry</button></div>}
    <div className="grid xl:grid-cols-[1.55fr_1fr] gap-4 items-stretch">
      <section className={paper}><div className="flex justify-between flex-wrap items-center gap-2"><h2 className="font-black text-lg">Active campaigns</h2>{route('referral-link','All campaigns')}</div>
        {courses===null?<p className="text-sm text-slate-500 mt-3">{errors.courses?'Campaigns unavailable.':'Loading campaigns…'}</p>:active.length?active.slice(0,3).map(c=><div key={c.id} className="flex gap-3 items-center border border-slate-200 rounded-xl p-3 mt-3"><div className="w-11 h-11 rounded-lg bg-blue-50 grid place-items-center shrink-0 text-blue-700"><Link2 size={21}/></div><div className="min-w-0 flex-1"><p className="font-bold text-sm break-words">{c.title}</p><p className="text-xs text-green-700 font-semibold">PKR {referralAmount(c,'ambassador',a.id)} per confirmed enrollment</p></div>{route('referral-link','Share')}</div>):<p className="text-sm text-slate-500 mt-3">No referral-enabled paid courses right now.</p>}
      </section>
      <section className={paper+' min-w-0 xl:row-start-2 xl:col-start-1'}><div className="flex justify-between items-center flex-wrap gap-2"><h2 className="font-black text-lg">Recent referral activity</h2>{route('referrals','View all')}</div>{registrations===null?<p className="text-sm text-slate-500 mt-3">{errors.registrations?'Webinar referral data unavailable.':'Loading activity…'}</p>:registrations.length?<div className="divide-y mt-2">{registrations.slice(0,4).map(r=><div key={r.id} className="py-3 flex justify-between gap-3 text-sm"><span className="font-semibold break-words">{r.webinarTopic||'Webinar registration'}</span><span className="text-green-700 shrink-0">Registered</span></div>)}</div>:<p className="text-sm text-slate-500 py-5">No webinar registrations attributed to your account yet.</p>}</section>
      <section className={paper+' min-w-0 xl:row-start-1 xl:col-start-2'}><div className="flex items-center gap-2"><Trophy size={20} className="text-[#64ac37]"/><h2 className="font-black text-lg">Rank progress</h2></div><p className="text-sm font-bold mt-3">{rank.rank}</p><div className="h-2 rounded-full bg-slate-100 mt-3"><div className="h-full bg-[#64ac37] rounded-full" style={{width:rank.progressPct+'%'}}/></div><p className="text-xs text-slate-500 mt-2">{rank.nextRank?rank.pointsToNext+' points to '+rank.nextRank:'Highest referral rank achieved'}</p></section>
      <section className={paper+' min-w-0 xl:row-start-2 xl:col-start-2'}><h2 className="font-black text-lg">My documents</h2>{docs.map(({name,issued,icon:Icon})=><div key={name} className="flex items-center gap-2 py-3 border-b border-slate-100"><Icon size={18} className="text-blue-700 shrink-0"/><span className="text-sm flex-1">{name}</span><span className={'text-xs font-bold '+(issued?'text-green-700':'text-amber-700')}>{issued?'Issued':'Pending'}</span></div>)}<div className="mt-3">{route('card','Open documents')}</div></section>
      <section className={paper+' xl:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3'}><div><div className="flex gap-2 items-center"><HelpCircle size={20} className="text-blue-700"/><h2 className="font-black">Need help?</h2></div><p className="text-sm text-slate-500 mt-1">Contact MEDWEB for account or referral questions.</p></div>{route('help','Get support')}</section>
    </div>
    <p className="text-xs text-slate-500 flex gap-2 items-center"><ShieldCheck size={15}/> Your issued credentials and personal contact details are handled separately from your public profile.</p>
  </main>
  return preview?content:<AmbassadorLayout active="dashboard" ambassador={a}>{content}</AmbassadorLayout>
}
