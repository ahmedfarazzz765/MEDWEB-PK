import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, Pencil, KeyRound, CreditCard, FileText, Mail, Users, Trash2, ShieldCheck, ExternalLink } from 'lucide-react'
import { AmbassadorAvatar, AmbassadorBadge } from './AmbassadorDirectory'
import { directoryRole, directoryLogin } from '../../lib/ambassadorDirectory'
import { isCardIssued, isLetterIssued, canIssueAmbassadorDocuments } from '../../lib/ambassadorDocuments'
import { computeAmbassadorRank } from '../../lib/ambassadorRank'
import AmbassadorPerformanceSettings from './AmbassadorPerformanceSettings'

export default function AmbassadorManageDrawer({row,canWrite,canPreview,documentBusy,rankThresholds,onClose,onEdit,onLogin,onReferrals,onDocument,onMail,onDelete}) {
  const ref=useRef(null)
  useEffect(()=>{
    const previous=document.activeElement
    ref.current?.querySelector('button')?.focus()
    const handle=e=>{
      if(e.key==='Escape' && !document.querySelector('[class~="z-[150]"]'))onClose()
      if(e.key==='Tab'&&ref.current&&!document.querySelector('[class~="z-[150]"]')){
        const controls=[...ref.current.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href]')]
        if(!controls.length)return
        if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls.at(-1).focus()}
        if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0].focus()}
      }
    }
    document.addEventListener('keydown',handle)
    return()=>{document.removeEventListener('keydown',handle);previous?.focus()}
  },[onClose])
  if(!row)return null
  const rank=computeAmbassadorRank(row.points||0,row.gender,rankThresholds).rank
  const action=(Icon,label,description,handler,disabled=false)=><button className="ad-drawer-action" onClick={handler} disabled={disabled}><span className="ad-action-icon"><Icon size={18}/></span><span><strong>{label}</strong><small>{description}</small></span></button>
  return createPortal(<div className="ad-drawer-layer"><div className="ad-backdrop" onClick={onClose}/><aside className="ad-drawer" ref={ref} role="dialog" aria-modal="true" aria-label={'Manage ambassador '+row.name}>
    <header className="ad-drawer-head"><div><span>MEDWEB · AMBASSADOR PROGRAMME</span><h2>Manage Ambassador</h2></div><button aria-label="Close manage panel" onClick={onClose}><X size={22}/></button></header>
    <div className="ad-drawer-body">
      <div className="ad-drawer-profile"><AmbassadorAvatar row={row} large/><div><h3>{row.name}</h3><p className="ad-role">{directoryRole(row)}</p><p>{row.university||'University not set'}{row.city?' · '+row.city:''}</p><AmbassadorBadge tone={row.status==='Active'?'green':'neutral'}>{row.status||'Unknown'}</AmbassadorBadge></div></div>
      <div className="ad-mini-stats"><div><span>Referrals</span><strong>{row.students||0}</strong></div><div><span>Points</span><strong>{(row.points||0).toLocaleString()}</strong></div><div><span>Referral rank</span><strong>{rank}</strong></div></div>
      <section><h4>Profile &amp; account</h4>{canWrite&&action(Pencil,'Edit profile','Personal details, designation and photo',onEdit)}{action(KeyRound,'Login details & password reset',directoryLogin(row),onLogin)}{canPreview&&<a className="ad-drawer-action" href={'/admin/ambassador-preview/'+encodeURIComponent(row.id)} target="_blank" rel="noopener noreferrer"><span className="ad-action-icon"><ShieldCheck size={18}/></span><span><strong>View dashboard (read-only)</strong><small>Preview this member’s portal without signing in as them</small></span></a>}<a className="ad-drawer-action" href={'/ambassadors/'+encodeURIComponent(row.id)} target="_blank" rel="noopener noreferrer"><span className="ad-action-icon"><ExternalLink size={18}/></span><span><strong>View public profile</strong><small>Open in a new tab</small></span></a></section>
      <section><h4><ShieldCheck size={17}/> Private credentials</h4>{['card','letter'].map(kind=>{const issued=kind==='card'?isCardIssued(row):isLetterIssued(row);const Icon=kind==='card'?CreditCard:FileText;return <div className="ad-credential" key={kind}><Icon size={19}/><span><strong>{kind==='card'?'ID card':'Appointment letter'}</strong><AmbassadorBadge tone={issued?'green':'neutral'}>{issued?'Issued':'Pending'}</AmbassadorBadge></span>{canWrite&&<button className="ad-outline" disabled={!!documentBusy||(!issued&&!canIssueAmbassadorDocuments(row))} onClick={()=>onDocument(row,kind)}>{documentBusy===row.id+kind?'Saving…':issued?'Revoke':'Issue'}</button>}</div>})}{!canIssueAmbassadorDocuments(row)&&<p className="ad-note">New credentials can only be issued after login activation.</p>}</section>
      <section><h4>Communication &amp; performance</h4>{canWrite&&action(Mail,'Compose email','Choose this member as recipient; send yourself',onMail,row.status!=='Active')}{action(Users,'View referrals',row.referralCode||'No referral code assigned',onReferrals)}</section>
      <AmbassadorPerformanceSettings key={row.id} row={row} canWrite={canWrite}/>
      <div className="ad-profile-code">Ambassador code <strong>{row.ambCode||'Not assigned'}</strong></div>
      {canWrite&&<button className="ad-danger" onClick={onDelete}><Trash2 size={16}/> Remove ambassador</button>}
    </div>
  </aside></div>,document.body)
}
