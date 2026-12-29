import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {X,Mail,RefreshCw,UserCheck,UserX,Users} from 'lucide-react'
import {useConfirm} from './ConfirmDialog'
import {ambassadorsService,ambassadorInvitesService} from '../../firebase/services'
import {getApprovedDraftLoginEmail} from '../../firebase/ambassadorDrafts'
import {sendAmbassadorLoginInviteEmail,sendAmbassadorRemovedEmail} from '../../firebase/email'
import {applyBulkAction,bulkActions} from '../../lib/ambassadorBulk'
const api={
  getOne:ambassadorsService.getOne,update:ambassadorsService.update,
  listInvites:ambassadorInvitesService.listForAmbassador,createInvite:ambassadorInvitesService.create,
  getEmail:getApprovedDraftLoginEmail,sendInvite:sendAmbassadorLoginInviteEmail,
  sendNotice:sendAmbassadorRemovedEmail,inviteUrl:token=>window.location.origin+'/ambassador/invite/'+token,
}
const icons={invite:Mail,resend:RefreshCw,activate:UserCheck,deactivate:UserX}
export default function AmbassadorBulkManage({ids,rows,onClose}){
  const confirm=useConfirm(),lock=useRef(false),panel=useRef(null)
  const [busy,setBusy]=useState(false),[batch,setBatch]=useState(null)
  useEffect(()=>{
    const previous=document.activeElement
    panel.current?.querySelector('button')?.focus()
    const key=e=>{
      if(document.querySelector('[class~="z-[150]"]'))return
      if(e.key==='Escape'&&!lock.current)onClose()
      if(e.key==='Tab'){
        const controls=[...panel.current.querySelectorAll('button:not(:disabled),[tabindex="0"]')]
        if(!controls.length){e.preventDefault();return}
        if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls.at(-1).focus()}
        if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0].focus()}
      }
    }
    document.addEventListener('keydown',key)
    return()=>{document.removeEventListener('keydown',key);previous?.focus()}
  },[onClose])
  const close=()=>{if(!lock.current)onClose()}
  async function run(action){
    if(lock.current)return
    lock.current=true;setBusy(true)
    try{
      if(!await confirm(bulkActions[action].label+' — '+ids.length+' selected ambassadors across all pages?\n\n'+bulkActions[action].description+'\n\nIneligible members will be skipped. No cards, letters or passwords will be changed.'))return
      const names=new Map(rows.map(r=>[r.id,r.name]))
      const results=[]
      setBatch({action,results:[]})
      for(const id of ids){
        let outcome
        try{outcome=await applyBulkAction(id,action,api)}
        catch{outcome={state:'failed',message:'Operation could not be completed. Check individual record before retrying.'}}
        results.push({id,name:names.get(id)||'Profile no longer listed',...outcome})
        setBatch({action,results:[...results]})
      }
    }finally{lock.current=false;setBusy(false)}
  }
  const results=batch?.results||[]
  const count=state=>results.filter(r=>r.state===state).length
  return createPortal(<div className="ad-drawer-layer"><div className="ad-backdrop" onClick={close}/><aside className="ad-drawer" ref={panel} role="dialog" aria-modal="true" aria-label="Bulk ambassador management">
    <header className="ad-drawer-head"><div><span>MEDWEB · AMBASSADOR PROGRAMME</span><h2>Manage {ids.length===rows.length?'All':'Selected'}</h2></div><button aria-label="Close bulk manage" disabled={busy} onClick={close}><X size={22}/></button></header>
    <div className="ad-drawer-body">
      <div className="ad-drawer-profile"><span className="ad-action-icon"><Users size={20}/></span><div><h3>{ids.length} ambassadors selected</h3><p>Selection includes all checked records across pages.</p></div></div>
      <section><h4>Bulk operations</h4>{Object.entries(bulkActions).map(([key,action])=>{const Icon=icons[key];return <button key={key} className="ad-drawer-action" onClick={()=>run(key)} disabled={busy}><span className="ad-action-icon" style={key==='deactivate'?{background:'#fff0f0',color:'#b22626'}:undefined}><Icon size={18}/></span><span><strong>{action.label}</strong><small>{action.description}</small></span></button>})}</section>
      {batch&&<section aria-label="Batch results"><h4>{bulkActions[batch.action].label}</h4><p role="status" className="text-sm font-semibold">{busy?'Processing':'Finished'} · {results.length} of {ids.length}</p><progress className="ad-bulk-progress" max={ids.length} value={results.length}/><div className="ad-bulk-counts">{['success','skipped','warning','failed'].map(s=><div key={s}><strong>{count(s)}</strong><span>{s}</span></div>)}</div><div className="ad-bulk-results" tabIndex={0} aria-label="Individual results">{results.map(r=><div key={r.id}><strong>{r.name}</strong><span className={'ad-bulk-'+r.state}>{r.state} · {r.message}</span></div>)}</div><p className="ad-note">Accepted emails are not proof of inbox delivery. Review skipped, warning and failed records before retrying.</p></section>}
      <p className="ad-note">Custom messages remain in the Custom email tab. Cards and appointment letters remain separately controlled.</p>
    </div>
  </aside></div>,document.body)
}
