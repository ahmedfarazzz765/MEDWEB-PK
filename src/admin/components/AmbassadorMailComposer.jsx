import { useEffect, useMemo, useRef, useState } from 'react'
import { Mail, Send, Search, History, Eye } from 'lucide-react'
import RichTextEditor from './RichTextEditor'
import { useConfirm } from './ConfirmDialog'
import { WELCOME_BODY, WELCOME_SUBJECT, WELCOME_CAMPAIGN, REJECTION_SUBJECT, REJECTION_BODY, REMINDER_SUBJECT, REMINDER_BODY, CERTIFICATE_SUBJECT, CERTIFICATE_BODY, uniqueRecipients, validAddress } from '../../lib/ambassadorMail'
import { displayAppointmentRole } from '../../lib/ambassadorAppointments'
import { listMailHistory, resolveMailRecipients, sanitizeMailBody, sendAmbassadorCampaignOne } from '../../firebase/ambassadorMail'

const button='rounded-lg px-3 py-2 text-sm font-semibold border border-gray-200 hover:bg-gray-50 disabled:opacity-50'
export default function AmbassadorMailComposer({ profiles, canWrite, selectionRequest }) {
  const [rows,setRows]=useState([]), [loading,setLoading]=useState(true), [search,setSearch]=useState('')
  const [selected,setSelected]=useState(new Set()), [subject,setSubject]=useState(''), [body,setBody]=useState('')
  const [template,setTemplate]=useState(false), [editorKey,setEditorKey]=useState(0)
  const [preview,setPreview]=useState(false), [busy,setBusy]=useState(false), [results,setResults]=useState([])
  const [history,setHistory]=useState(null), [error,setError]=useState('')
  const running=useRef(false), customId=useRef(null)
  const confirm=useConfirm()
  useEffect(()=>{if(selectionRequest&&!running.current)setSelected(new Set(selectionRequest.ids))},[selectionRequest])
  useEffect(()=>{
    let alive=true
    setLoading(true)
    resolveMailRecipients(profiles).then(r=>{if(alive){setRows(r);setLoading(false)}})
      .catch(()=>{if(alive){setError('Could not load approved contacts.');setLoading(false)}})
    return ()=>{alive=false}
  },[profiles])
  const eligible=useMemo(()=>uniqueRecipients(rows),[rows])
  const visible=eligible.filter(r=>[r.name,r.email,displayAppointmentRole(r)].join(' ').toLowerCase().includes(search.toLowerCase()))
  const targets=eligible.filter(r=>selected.has(r.id))
  const missing=rows.filter(r=>!validAddress(r.email)).length
  const duplicates=rows.length-missing-eligible.length
  const select=(id,checked)=>setSelected(old=>{const next=new Set(old); checked?next.add(id):next.delete(id); return next})
  function loadWelcome(){
    setTemplate(true);setSubject(WELCOME_SUBJECT);setBody(WELCOME_BODY);setEditorKey(k=>k+1);setResults([])
  }
  // Reusable drafts (not one-time, so not tied to a fixed dedup campaign
  // like Welcome) — loads subject/body as an editable starting point and
  // sends like a normal custom email (fresh campaign id per send).
  function loadPreset(subj,bod){
    setTemplate(false);setSubject(subj);setBody(bod);setEditorKey(k=>k+1);setResults([]);customId.current=null
  }
  const loadRejection=()=>loadPreset(REJECTION_SUBJECT,REJECTION_BODY)
  const loadReminder=()=>loadPreset(REMINDER_SUBJECT,REMINDER_BODY)
  const loadCertificate=()=>loadPreset(CERTIFICATE_SUBJECT,CERTIFICATE_BODY)
  function newMail(){
    setTemplate(false);setSubject('');setBody('');setEditorKey(k=>k+1);setResults([]);customId.current=null
  }
  async function refreshHistory(){try{setHistory(await listMailHistory())}catch{setError('Unable to read mail history.')}}
  async function send(){
    if(running.current||!canWrite||loading||!targets.length||!subject.trim()||!sanitizeMailBody(body).replace(/<[^>]*>/g,'').trim()&&!/<img\b/i.test(body))return
    if(!await confirm('Send “'+subject.trim()+'” individually to '+targets.length+' selected approved ambassador(s)? Recipients will not see one another’s addresses.'))return
    if(running.current)return
    running.current=true;setBusy(true);setResults([]);setError('')
    let campaign=template?WELCOME_CAMPAIGN:customId.current||('custom-'+crypto.randomUUID())
    if(!template)customId.current=campaign
    try{
      for(const row of targets){
        try {
          const outcome=await sendAmbassadorCampaignOne({campaign,row,subject:subject.trim(),body})
          setResults(old=>[...old,{name:row.name,...outcome}])
        }catch{
          setResults(old=>[...old,{name:row.name,status:'failed',detail:'Could not reserve recipient; no send attempted.'}])
        }
      }
    }finally{running.current=false;setBusy(false);await refreshHistory()}
  }
  return <section className="admin-card p-4 sm:p-6 space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-black admin-text"><Mail size={21} className="text-[#1655c3]"/> Custom email</h2><p className="text-sm admin-text-secondary mt-1">Compose and send individual emails through MEDWEB’s configured Brevo sender.</p></div><button className={button} onClick={refreshHistory}><History size={15} className="inline mr-1"/> History</button></div>
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4">
      <div className="border admin-border rounded-xl p-3 space-y-3">
        <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-sm admin-text">Recipients</h3><span className="text-sm font-semibold text-[#1655c3]">{targets.length} selected</span></div>
        <div className="flex flex-wrap gap-2"><button disabled={busy||loading} className={button} onClick={()=>setSelected(new Set(eligible.map(r=>r.id)))}>Select all ({eligible.length})</button><button disabled={busy} className={button} onClick={()=>setSelected(new Set())}>Clear</button></div>
        <label className="flex gap-2 items-center border admin-border rounded-lg px-2"><Search size={15}/><input aria-label="Search recipients" className="min-w-0 w-full py-2 bg-transparent text-sm" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, role or email"/></label>
        <div className="max-h-[360px] overflow-y-auto space-y-1">{loading?<p className="text-sm admin-text-secondary">Loading approved contacts…</p>:visible.map(r=><label key={r.id} className="flex items-start gap-2 border-b admin-border py-2 cursor-pointer"><input type="checkbox" className="accent-[#1655c3] mt-1" disabled={busy} checked={selected.has(r.id)} onChange={e=>select(r.id,e.target.checked)}/><span className="min-w-0"><strong className="block text-sm admin-text break-words">{r.name}</strong><span className="block text-xs admin-text-secondary break-all">{r.email}</span><span className="block text-xs admin-text-secondary">{displayAppointmentRole(r)}</span></span></label>)}</div>
        <p className="text-xs admin-text-secondary">Only active, final-approved profiles. {missing} missing/unavailable email(s); {duplicates} duplicate address(es) excluded.</p>
      </div>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={busy||!canWrite} onClick={loadWelcome}>Use 2027 welcome email</button>
          <button className={button} disabled={busy||!canWrite} onClick={loadRejection}>Use rejection draft</button>
          <button className={button} disabled={busy||!canWrite} onClick={loadReminder}>Use profile reminder draft</button>
          <button className={button} disabled={busy||!canWrite} onClick={loadCertificate}>Use certificate-ready draft</button>
          <button className={button} disabled={busy||!canWrite} onClick={newMail}>New email</button>
        </div>
        {template&&<p className="text-xs text-blue-700">Welcome campaign is protected against repeat sends to the same address, including after page reload.</p>}
        <label className="block text-sm font-semibold admin-text">Subject<input className="block w-full border admin-border rounded-lg px-3 py-2 mt-1" maxLength={200} value={subject} disabled={busy||!canWrite} onChange={e=>setSubject(e.target.value)}/></label>
        <div className={busy||!canWrite?'pointer-events-none opacity-70':''}><RichTextEditor key={editorKey} value={body} onChange={setBody} folder="medweb/ambassador-email" /></div>
        <button className={button} onClick={()=>setPreview(v=>!v)}><Eye size={15} className="inline mr-1"/> {preview?'Hide':'Show'} preview</button>
        {preview&&<div className="rounded-xl border admin-border p-4 bg-white text-slate-800"><div className="bg-[#0A1B3D] border-b-4 border-[#64AC37] text-white rounded-t-lg p-4 font-bold">MEDWEB-PK</div><div className="blog-content p-3 break-words" dangerouslySetInnerHTML={{__html:sanitizeMailBody(body)}}/></div>}
        <button className="w-full sm:w-auto bg-[#1655c3] text-white rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-50" disabled={!canWrite||busy||loading||!targets.length||!subject.trim()||!body.trim()} onClick={send}><Send size={16} className="inline mr-2"/>{busy?'Sending… ('+results.length+'/'+targets.length+')':'Send to '+targets.length+' recipient(s)'}</button>
        {results.length>0&&<div role="status" className="border admin-border rounded-lg p-3 space-y-2"><strong className="text-sm">{results.filter(r=>r.status==='accepted').length} accepted by Brevo · {results.filter(r=>r.status!=='accepted').length} not confirmed / skipped</strong><div className="max-h-44 overflow-y-auto">{results.map((r,i)=><p key={i} className="text-xs py-1">{r.name} — {r.status}: {r.detail}</p>)}</div></div>}
      </div>
    </div>
    {history&&<div className="border admin-border rounded-xl p-3"><h3 className="font-bold text-sm">Recent send attempts</h3><div className="max-h-64 overflow-auto mt-2">{history.length?history.map(r=><div key={r.id} className="border-b admin-border py-2 text-xs"><strong>{r.recipientName}</strong> · {r.subject} · <span className="font-semibold">{r.status}</span></div>):'No send attempts recorded.'}</div><p className="text-xs admin-text-secondary mt-2">Accepted means provider acceptance, not verified inbox delivery. Check Brevo before retrying unknown attempts.</p></div>}
  </section>
}
