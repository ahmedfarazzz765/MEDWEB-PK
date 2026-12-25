import { useEffect, useMemo, useState } from 'react'
import { listDrafts, syncAmbassadorDrafts, activateDraft, saveDraftAppointment, recordDraftDisplayConsent } from '../../firebase/ambassadorDrafts'
import { APPOINTMENT_CATEGORIES, categoryTitle, effectiveDraft, normalizeDraftAppointment, rolesForCategory, validAppointment, draftHasConsent, identityFingerprint, appointmentFingerprint } from '../../lib/ambassadorAppointments'
import { makeAmbassadorCard } from '../../lib/ambassadorCard'
import { resizeImageToDataUrl } from '../../lib/imageResize'
import { downloadAmbassadorLetter } from '../../lib/ambassadorLetterGenerator'
import { settingsService } from '../../firebase/services'
import { sendAmbassadorLoginInviteEmail } from '../../firebase/email'
import { useConfirm } from '../components/ConfirmDialog'
import Modal from '../components/Modal'
import { inputCls } from '../components/FormField'

const detailsFields = [
  ['fullName','Full name'], ['email','Email (private)'], ['whatsapp','WhatsApp (private)'],
  ['universityName','University'], ['universityOther','Other university / campus'],
  ['department','Department / degree programme'], ['semester','Semester'], ['city','City'],
]
const button = 'rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50'
function AppointmentSelects({ value, onChange, disabled }) {
  return <div className="grid sm:grid-cols-2 gap-2 w-full">
    <label className="text-xs font-semibold text-gray-600">Appointment category
      <select className={inputCls} value={value.category} disabled={disabled} onChange={e => onChange({ ...value, category:e.target.value, role:'' })}>
        {APPOINTMENT_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.title}</option>)}
      </select>
    </label>
    <label className="text-xs font-semibold text-gray-600">Assigned role / rank
      <select className={inputCls} value={value.role} disabled={disabled} onChange={e => onChange({ ...value, role:e.target.value })}>
        <option value="">Select role…</option>
        {rolesForCategory(value.category).map(r => <option key={r} value={r}>{r}</option>)}
      </select>
    </label>
  </div>
}

export default function AdminAmbassadorDrafts({ canWrite }) {
  const [rows,setRows] = useState([]), [loading,setLoading] = useState(true), [busy,setBusy] = useState(false)
  const [message,setMessage] = useState(''), [selections,setSelections] = useState({}), [filter,setFilter] = useState('all'), [search,setSearch] = useState('')
  const [edit,setEdit] = useState(null), [photoBusy,setPhotoBusy] = useState(false)
  const confirm = useConfirm()
  const refresh = async () => {
    try { const r = await listDrafts(); setRows(r); return r } catch(e) { setMessage(e.message); return [] } finally { setLoading(false) }
  }
  useEffect(() => { refresh() }, [])
  const groups = useMemo(() => APPOINTMENT_CATEGORIES.map(c => ({ ...c, rows: rows.filter(r => (r.application?.role || 'legacy') === c.key) })), [rows])
  const unknown = rows.filter(r => !APPOINTMENT_CATEGORIES.some(c => c.key === (r.application?.role || 'legacy')))
  const groupList = unknown.length ? [...groups, { key:'other', title:'Other applications', rows:unknown }] : groups
  function pick(row) { return selections[row.id] || effectiveDraft(row) }
  function change(row, next) { setSelections(prev => ({ ...prev, [row.id]:next })) }
  function clear(row) { setSelections(prev => { const next={...prev}; delete next[row.id]; return next }) }
  async function sync() {
    setBusy(true)
    try { const n=await syncAmbassadorDrafts(); await refresh(); setMessage(n+' new drafts staged. Existing drafts and public profiles are unchanged.') }
    catch(e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function save(row,value,close=false) {
    setBusy(true)
    try { await saveDraftAppointment(row.id,value); clear(row); await refresh(); if(close)setEdit(null); setMessage('Draft saved privately. No profile published.') }
    catch(e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function approve(row) {
    if (busy) return
    let appointment
    try { appointment=normalizeDraftAppointment(pick(row),{ requireRole:true }) }
    catch(e) { setMessage(e.message); return }
    if (!draftHasConsent(row,appointment)) { setMessage('Record the applicant’s public display consent for the selected name and photo first.'); return }
    if (!await confirm('Appoint '+appointment.details.fullName+' as '+appointment.role+'? This publishes the profile, creates the card and letter, and creates a private login invitation.')) return
    setBusy(true)
    try {
      const cfg=await settingsService.get()
      if(!cfg?.ambassadorLetter?.templateUrl) throw new Error('Configure the ambassador letterhead first.')
      await saveDraftAppointment(row.id,appointment)
      const card=await makeAmbassadorCard(appointment.details,appointment.role,row.profileId)
      const result=await activateDraft(row.id,appointment,card)
      clear(row)
      await refresh()
      setMessage('Profile activated as '+appointment.role+'. Copy the private login invite below; letter is available to download.')
      const link=window.location.origin+'/ambassador/invite/'+result.token
      sendAmbassadorLoginInviteEmail({name:appointment.details.fullName,email:appointment.details.email,link})
        .then(r=>{ if(!r?.sent)setMessage('Profile activated. Email was not sent; copy and share the private login invite manually.') })
        .catch(()=>setMessage('Profile activated. Email was not sent; copy and share the private login invite manually.'))
      try { await downloadAmbassadorLetter(result.profile,cfg?.ambassadorLetter) }
      catch(e) { setMessage('Profile activated; letter download failed: '+e.message+'. Retry from the profile or portal.') }
    } catch(e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function recordConsent(row) {
    const appointment=pick(row)
    if (!await confirm('Only confirm if the applicant has explicitly consented to publishing the selected name and photo. Record consent?')) return
    setBusy(true)
    try { const saved=await saveDraftAppointment(row.id,appointment); await recordDraftDisplayConsent(row.id,identityFingerprint(saved.details)); clear(row); await refresh(); setMessage('Public display consent recorded for the reviewed name and photo.') }
    catch(e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function changePhoto(file) {
    if (!file) return
    setPhotoBusy(true)
    try { const photoDataUrl=await resizeImageToDataUrl(file); setEdit(p=>p?{...p,value:{...p.value,details:{...p.value.details,photoDataUrl}}}:p) }
    catch(e) { setMessage(e.message || 'Could not process the photo.') } finally { setPhotoBusy(false) }
  }
  const displayed = groupList.filter(g=>filter==='all'||filter===g.key)
  return <section className="glass-solid p-5 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-black text-lg">Ambassador approval drafts</h2><p className="text-xs text-gray-500">Original application categories are preserved. Select the appointment category and exact role before final approval.</p></div>
      {canWrite&&<button className="bg-[#1655c3] text-white rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50" disabled={busy} onClick={sync}>Sync applications into drafts</button>}
    </div>
    {message&&<p role="status" className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">{message}</p>}
    <div className="flex flex-wrap gap-2">
      <button className={button+' '+(filter==='all'?'bg-blue-50 text-blue-700':'')} onClick={()=>setFilter('all')}>All ({rows.length})</button>
      {groupList.map(g=><button key={g.key} className={button+' '+(filter===g.key?'bg-blue-50 text-blue-700':'')} onClick={()=>setFilter(g.key)}>{g.title} ({g.rows.length})</button>)}
    </div>
    <label className="block text-xs font-semibold text-gray-600">Find applicant
      <input className={inputCls} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, university or email"/>
    </label>
    {loading ? <p className="text-sm text-gray-500">Loading drafts…</p> : !rows.length ? <p className="text-sm text-gray-500">No drafts yet.</p> : displayed.map(group=>{
      const matching=group.rows.filter(row=>{ const a=pick(row).details; return [a.fullName,a.email,a.universityName,a.department].join(' ').toLowerCase().includes(search.trim().toLowerCase()) })
      return <div key={group.key} className="space-y-2">
        <h3 className="text-sm font-bold text-[#0A1B3D] border-b pb-2">{group.title} <span className="text-gray-500 font-normal">({matching.length})</span></h3>
        {!matching.length&&<p className="text-xs text-gray-400 py-2">No matching drafts in this category.</p>}
        {matching.map(row=>{
          const value=pick(row), consent=draftHasConsent(row,value), dirty=appointmentFingerprint(value)!==appointmentFingerprint(effectiveDraft(row))
          return <article key={row.id} className="border border-gray-100 rounded-xl p-4 space-y-3">
            <div className="flex items-start gap-3">
              {value.details.photoDataUrl&&<img src={value.details.photoDataUrl} alt="" loading="lazy" className="w-11 h-11 rounded-lg object-cover"/>}
              <div className="flex-1 min-w-0">
                <strong className="block break-words">{value.details.fullName||'Application unavailable'}</strong>
                <p className="text-xs text-gray-500 break-words">{value.details.universityName||value.details.universityOther} · {value.details.department} · {value.details.email}</p>
                <p className="text-xs font-medium text-gray-600">{row.status}{!consent&&row.status==='Draft'?' · Public display consent needed':''}{row.status==='Active'?' · '+(row.appointedRole||value.role||'Approved'):''}</p>
              </div>
              {row.status==='Draft'&&row.application&&canWrite&&<button className={button} disabled={busy} onClick={()=>setEdit({row,value:{...value,details:{...value.details}}})}>Edit details</button>}
            </div>
            {row.status==='Draft'&&row.application&&canWrite&&<>
              <AppointmentSelects value={value} disabled={busy} onChange={v=>change(row,v)}/>
              <div className="flex flex-wrap gap-2 justify-end">
                {dirty&&<button className={button} disabled={busy} onClick={()=>save(row,value)}>Save assignment</button>}
                {!consent&&<button disabled={busy} className={button} onClick={()=>recordConsent(row)}>Record consent obtained</button>}
                <button className="bg-green-700 text-white px-3 py-2 rounded-lg text-sm font-bold disabled:opacity-40" disabled={busy||!consent||!validAppointment(value.category,value.role)} onClick={()=>approve(row)}>Final approve</button>
              </div>
            </>}
            {row.status==='Draft'&&!canWrite&&<p className="text-xs">{categoryTitle(value.category)} · {value.role||'Role not assigned'}</p>}
            {row.status==='Active'&&row.inviteToken&&canWrite&&<button className={button} onClick={async()=>{ try{await navigator.clipboard.writeText(window.location.origin+'/ambassador/invite/'+row.inviteToken);setMessage('Private invitation copied.')}catch(e){setMessage(e.message)} }}>Copy login invite</button>}
          </article>
        })}
      </div>
    })}
    {edit&&<Modal title="Edit private ambassador draft" wide onClose={()=>{if(!busy&&!photoBusy)setEdit(null)}}>
      <div className="space-y-4">
        <p className="text-xs text-gray-500">Edits affect the proposed appointment only; the submitted application remains available for reference. Changing name/photo requires a consent review.</p>
        <AppointmentSelects value={edit.value} disabled={busy} onChange={value=>setEdit(p=>({...p,value}))}/>
        <div className="grid sm:grid-cols-2 gap-3">
          {detailsFields.map(([key,label])=><label key={key} className="text-xs font-semibold text-gray-600">{label}<input type={key==='email'?'email':'text'} className={inputCls} value={edit.value.details[key]} onChange={e=>setEdit(p=>({...p,value:{...p.value,details:{...p.value.details,[key]:e.target.value}}}))}/></label>)}
          <label className="text-xs font-semibold text-gray-600">Gender
            <select className={inputCls} value={edit.value.details.gender} onChange={e=>setEdit(p=>({...p,value:{...p.value,details:{...p.value.details,gender:e.target.value}}}))}>
              <option value="">Not set</option>{[...new Set(['Female','Male',edit.value.details.gender].filter(Boolean))].map(g=><option key={g}>{g}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-4 items-center">
          {edit.value.details.photoDataUrl&&<img src={edit.value.details.photoDataUrl} className="w-20 h-20 rounded-lg object-cover" alt="Draft profile photo"/>}
          <label className="text-xs font-semibold text-gray-600">{photoBusy?'Processing photo…':'Replace photo'}<input className="block mt-1 text-sm" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy||busy} onChange={e=>changePhoto(e.target.files?.[0])}/></label>
          {edit.value.details.photoDataUrl&&<button className={button} disabled={busy||photoBusy} onClick={()=>setEdit(p=>({...p,value:{...p.value,details:{...p.value.details,photoDataUrl:''}}}))}>Remove photo</button>}
        </div>
        {message&&<p className="text-xs text-gray-600" role="status">{message}</p>}
        <div className="flex justify-end gap-2"><button className={button} disabled={busy||photoBusy} onClick={()=>setEdit(null)}>Cancel</button><button className="bg-[#1655c3] text-white rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50" disabled={busy||photoBusy} onClick={()=>save(edit.row,edit.value,true)}>Save draft</button></div>
      </div>
    </Modal>}
  </section>
}
