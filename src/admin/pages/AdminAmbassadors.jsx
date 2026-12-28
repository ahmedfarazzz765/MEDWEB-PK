import AdminAmbassadorDrafts from './AdminAmbassadorDrafts'
import AmbassadorMailComposer from '../components/AmbassadorMailComposer'
import { useState, useEffect } from 'react'
import { Megaphone, Users, Trophy, MapPin, Star, Linkedin, Instagram, Facebook, MessageCircle, Mail } from 'lucide-react'
import StatCard    from '../components/StatCard'
import DataTable   from '../components/DataTable'
import Modal       from '../components/Modal'
import FormField, { inputCls } from '../components/FormField'
import AdminButton from '../components/AdminButton'
import ActionButtons from '../components/ActionButtons'
import AmbassadorLetterSettings from '../components/AmbassadorLetterSettings'
import AmbassadorLoginDetails from '../components/AmbassadorLoginDetails'
import CoverImage from '../../components/CoverImage'
import SortableGrid, { SortableItem } from '../components/SortableGrid'
import useAdminPermissions from '../hooks/useAdminPermissions'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import { ambassadorsService, settingsService, formsService, studentsDbService, ambassadorRanksService, webinarsService } from '../../firebase/services'
import { computeAmbassadorRank, DEFAULT_RANK_THRESHOLDS } from '../../lib/ambassadorRank'
import { APPOINTMENT_CATEGORIES, APPOINTMENT_ROLES, LEGACY_ROLES, categoryForRole, rolesForCategory, validAppointment, displayAppointmentRole } from '../../lib/ambassadorAppointments'
import { isCardIssued, isLetterIssued, canIssueAmbassadorDocuments, newAmbassadorIssuanceState } from '../../lib/ambassadorDocuments'
import { changeAmbassadorDocument, migrateLegacyCredentials, migrateSharedLetterTemplate } from '../../firebase/ambassadorCredentialStore'
import { getApprovedDraftContact, updateApprovedDraftContact } from '../../firebase/ambassadorDrafts'
import PhotoCropField from '../../components/PhotoCropField'
import {
  sendAmbassadorPointsUpdateEmail,
  sendAmbassadorRemovedEmail, sendAmbassadorUpdatedEmail,
} from '../../firebase/email'

// Which fields trigger the generic "profile updated" email when changed,
// and what to call each one in that email's summary. Points and Status are
// handled separately below (they get their own, more specific email
// copy) so they're deliberately left out of this map. CNIC is never
// mentioned in outgoing email either, even though it's editable — no need
// to echo a national ID number back over email.
const NOTIFY_FIELD_LABELS = {
  university: 'University', city: 'City', degreeProgram: 'Degree Program',
  semester: 'Semester', rank: 'Rank', ranking: 'Ranking',
  ambCode: 'Ambassador Code', email: 'Email', phone: 'Phone Number',
}

function diffAmbassadorFields(before, after) {
  const changes = []
  for (const [key, label] of Object.entries(NOTIFY_FIELD_LABELS)) {
    const oldVal = before?.[key] ?? ''
    const newVal = after?.[key] ?? ''
    if (String(oldVal) !== String(newVal)) {
      changes.push(newVal ? `${label} updated to "${newVal}"` : `${label} cleared`)
    }
  }
  const oldSocial = JSON.stringify(before?.socialLinks || {})
  const newSocial = JSON.stringify(after?.socialLinks || {})
  if (oldSocial !== newSocial) changes.push('Social links updated')
  return changes
}

// All old and new appointment roles; referral-performance rank is independent.
export const RANK_OPTIONS = APPOINTMENT_ROLES

// Same option set as the Form Builder's dedicated "Semester" field type
// (src/pages/DynamicForm.jsx / WebinarRegisterModal.jsx), kept in sync by convention.
export const SEMESTER_OPTIONS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', 'Final Year', 'Graduated']

const rankColors = {
  'Head Ambassador': '#7c3aed', 'Regional Ambassador': '#0369a1', 'Campus Ambassador': '#1655c3',
  'Male Head Ambassador': '#0891b2', 'Female Head Ambassador': '#db2777', 'Ambassador': '#64748b',
}
const rankBg = {
  'Head Ambassador': '#f5f3ff', 'Regional Ambassador': '#f0f9ff', 'Campus Ambassador': '#eff6ff',
  'Male Head Ambassador': '#ecfeff', 'Female Head Ambassador': '#fdf2f8', 'Ambassador': '#f8fafc',
}

const emptyForm = () => ({
  name: '', university: '', city: '', gender: '',
  rank: '', appointmentCategory: 'legacy', status: 'Active', students: 0, points: 0, imageUrl: '', cnic: '',
  email: '', phone: '',
  ambCode: '', appointmentDate: '',
  degreeProgram: '', semester: '',
  socialLinks: { linkedin: '', instagram: '', facebook: '', whatsapp: '' },
  ranking: 0,
  cardImageUrl: '',
})

function StarPicker({ value, onChange }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" onClick={() => onChange(n === value ? 0 : n)} className="p-0.5">
          <Star size={22} className={n <= value ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'} />
        </button>
      ))}
    </div>
  )
}

function makeColumns(openEdit, handleDelete, rankThresholds, onLoginDetails, onViewReferrals, canWrite, onDocument, documentBusy) {
  return [
    { key: 'imageUrl',   label: '',           render: (v, row) => v ? <CoverImage src={v} alt={row.name || ''} bias="center 25%" className="w-8 h-8 rounded-full" /> : <div className="w-8 h-8 rounded-full bg-blue-50" /> },
    { key: 'name',       label: 'Name',        render: v => <span className="font-semibold text-[#1a1a1a]">{v}</span> },
    { key: 'university', label: 'University',  render: v => <span className="text-gray-500 text-xs">{v}</span> },
    { key: 'city',       label: 'City' },
    { key: 'gender',     label: 'Gender',      render: v => v ? <span className="text-xs text-gray-500 capitalize">{v}</span> : <span className="text-xs text-gray-300 italic">—</span> },
    { key: 'rank', label: 'Assigned role', render: (v,row) => { const label=displayAppointmentRole(row); const color=rankColors[label]||'#1655c3'; return <span className="text-xs font-bold px-2 py-0.5 rounded-full border" style={{background:rankBg[label]||'#eff6ff',color,borderColor:color+'33'}}>{label}</span> } },
    { key: 'students',   label: 'Referred',    render: v => <span className="font-bold text-[#64ac37]">{v || 0}</span> },
    { key: 'points',     label: 'Points',      render: (v, row) => {
      const { rank } = computeAmbassadorRank(v || 0, row.gender, rankThresholds)
      return (
        <div>
          <span className="font-bold text-[#1655c3]">{(v || 0).toLocaleString()}</span>
          <div className="text-[10px] text-gray-400">{rank}</div>
        </div>
      )
    }},
    { key: 'status',     label: 'Status',      render: v => <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${v === 'Active' ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-500'}`}>{v}</span> },
    { key: 'hasLogin',   label: 'Login',       render: (v, row) => v
      ? <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-50 text-green-600">Active</span>
      : row.inviteSentAt
      ? <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-600">Invite Sent</span>
      : <span className="text-xs text-gray-300 italic">Not set up</span> },
    { key: 'documents', label: 'Documents', render: (_, row) => <div className="flex flex-col gap-1 min-w-[115px]">{['card','letter'].map(kind => {
      const issued = kind === 'card' ? isCardIssued(row) : isLetterIssued(row)
      return canWrite ? <button key={kind} disabled={!!documentBusy || (!issued && !canIssueAmbassadorDocuments(row))} onClick={() => onDocument(row,kind)} className={`rounded-md border px-2 py-1 text-xs font-semibold disabled:opacity-50 ${issued ? 'border-green-200 text-green-700 bg-green-50' : 'border-blue-200 text-blue-700 bg-white'}`} title={issued ? 'Revoke access' : canIssueAmbassadorDocuments(row) ? 'Issue document' : 'Available after login activation'}>{documentBusy === row.id+kind ? 'Saving…' : issued ? '✓ '+kind+' issued · revoke' : canIssueAmbassadorDocuments(row) ? 'Issue '+kind : kind+' pending · login required'}</button> : <span key={kind} className="text-xs">{kind}: {issued ? 'Issued' : 'Pending'}</span>
    })}</div> },
    { key: 'id',         label: 'Actions',     render: (v, row) => (
      <div className="flex items-center gap-1">
        <ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(v)} />
        <button onClick={() => onViewReferrals(row)} title="View referrals" className="p-1.5 rounded-lg hover:bg-blue-50 text-[#1655c3] transition-colors">
          <Users size={14} />
        </button>
        <button onClick={() => onLoginDetails(row)} title="Login details" aria-label={`Login details for ${row.name}`}
          className="flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1 text-xs font-semibold text-[#1655c3] hover:bg-blue-50 whitespace-nowrap">
          <Mail size={14} /> Login details
        </button>
      </div>
    )},
  ]
}

export default function AdminAmbassadors() {
  const { canWrite } = useAdminPermissions()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [section, setSection] = useState('directory')
  const [data,    setData]    = useState([])
  const [loading, setLoading] = useState(true)
  const [modal,   setModal]   = useState(false)
  const [form,    setForm]    = useState(emptyForm)
  const [editId,  setEditId]  = useState(null)
  const [editOriginal, setEditOriginal] = useState(null)
  const [privateContact, setPrivateContact] = useState(null)
  const [saving,  setSaving]  = useState(false)
  const [forms,   setForms]   = useState([])
  const [applyCfg, setApplyCfg] = useState({ ambassadorApplyEnabled: true, ambassadorApplyFormId: '', ambassadorApplyLink: '' })
  const [applySaved, setApplySaved] = useState(false)

  // Ambassador Login / Referral additions
  const [loginFor, setLoginFor] = useState(null)
  const [rankThresholds, setRankThresholds] = useState(DEFAULT_RANK_THRESHOLDS)
  const [thresholdsSaved, setThresholdsSaved] = useState(false)
  const [referralsFor, setReferralsFor] = useState(null) // ambassador row
  const [referralRows, setReferralRows] = useState(null) // null = loading

  useEffect(() => {
    const uf = formsService.listen(rows => setForms(rows))
    const ur = ambassadorRanksService.listen(t => { if (t) setRankThresholds(t) })
    settingsService.get().then(s => {
      if (s) setApplyCfg(p => ({
        ambassadorApplyEnabled: typeof s.ambassadorApplyEnabled === 'boolean' ? s.ambassadorApplyEnabled : true,
        ambassadorApplyFormId: s.ambassadorApplyFormId || '',
        ambassadorApplyLink: s.ambassadorApplyLink || '',
      }))
    }).catch(() => {})
    return () => { uf(); ur() }
  }, [])

  const saveApplyCfg = async (next) => {
    setApplyCfg(next)
    try { await settingsService.update(next); setApplySaved(true); setTimeout(() => setApplySaved(false), 1500) } catch (e) { toast.error(e.message) }
  }

  const saveRankThresholds = async (next) => {
    setRankThresholds(next)
    try { await ambassadorRanksService.update(next); setThresholdsSaved(true); setTimeout(() => setThresholdsSaved(false), 1500) } catch (e) { toast.error(e.message) }
  }
  const setThreshold = (gender, tier) => e => {
    const val = parseInt(e.target.value) || 0
    saveRankThresholds({ ...rankThresholds, [gender]: { ...(rankThresholds[gender] || {}), [tier]: val } })
  }

  const [documentBusy, setDocumentBusy] = useState('')
  const handleDocument = async (row, kind) => {
    if (!canWrite || documentBusy) return
    const issued = kind === 'card' ? isCardIssued(row) : isLetterIssued(row)
    if (!issued && !canIssueAmbassadorDocuments(row)) return
    if (!await confirmDialog((issued ? 'Revoke ' : 'Issue ') + kind + ' for ' + row.name + '?')) return
    setDocumentBusy(row.id + kind)
    try {
      await changeAmbassadorDocument(row,kind,issued)
    } catch(e) { toast.error(e.message) } finally { setDocumentBusy('') }
  }
  const openReferrals = async row => {
    setReferralsFor(row)
    setReferralRows(null)
    if (!row.referralCode) { setReferralRows([]); return }
    try {
      const rows = await webinarsService.getRegistrationsByReferralCode(row.referralCode)
      setReferralRows(rows)
    } catch { setReferralRows([]) }
  }
  const closeReferrals = () => { setReferralsFor(null); setReferralRows(null) }

  useEffect(() => {
    const unsub = ambassadorsService.listen(rows => {
      setData(rows)
      setLoading(false)
      // Never rewrite assigned roles while reading a profile. Existing roles remain intact.
    })
    return unsub
  }, [])

  // Backfill: any ambassador saved before drag-reorder existed gets an
  // `order` matching its current position (already createdAt-desc, so
  // nothing's visual order changes) the next time this admin list loads.
  useEffect(() => {
    if (loading || !canWrite) return
    const missing = data.filter(a => a.order === undefined || a.order === null)
    if (missing.length === 0) return
    missing.forEach(a => {
      const idx = data.findIndex(x => x.id === a.id)
      ambassadorsService.update(a.id, { order: idx }).catch(() => {})
    })
  }, [data, loading, canWrite])

  const handleReorderAmbassadors = reordered => {
    setData(reordered) // optimistic
    ambassadorsService.reorder(reordered).catch(e => toast.error('Error saving order: ' + e.message))
  }

  const openAdd  = () => { setPrivateContact(null); setForm(emptyForm()); setEditId(null); setModal('add') }
  const openEdit = async row => {
    let contact
    try { contact=await getApprovedDraftContact(row.id) } catch(e) { toast.error('Could not load private profile details: '+e.message); return }
    setPrivateContact(contact)
    setForm({
      name: row.name, university: row.university, city: row.city, gender: row.gender || '',
      rank: row.appointmentRole || row.rank || row.role || '', appointmentCategory: row.appointmentCategory || (LEGACY_ROLES.includes(row.rank || row.role) ? 'legacy' : categoryForRole(row.rank || row.role)), status: row.status, students: row.students || 0, points: row.points || 0,
      imageUrl: row.imageUrl || '', cnic: contact?.cnic ?? row.cnic ?? '',
      email: contact?.email ?? row.email ?? '', phone: contact?.phone ?? row.phone ?? '',
      ambCode: row.ambCode || '', appointmentDate: (row.appointmentDate || '').toString().slice(0,10),
      degreeProgram: row.degreeProgram || '', semester: row.semester || '',
      socialLinks: {
        linkedin: row.socialLinks?.linkedin || '', instagram: row.socialLinks?.instagram || '',
        facebook: row.socialLinks?.facebook || '', whatsapp: row.socialLinks?.whatsapp || '',
      },
      ranking: row.ranking || 0,
      cardImageUrl: '',
    })
    setEditId(row.id); setEditOriginal(row); setModal('edit')
  }
  const closeModal = () => { setModal(false); setEditId(null); setEditOriginal(null) }
  const set    = field => e => setForm(prev => ({ ...prev, [field]: e.target.value }))
  const setNum = field => e => setForm(prev => ({ ...prev, [field]: parseInt(e.target.value) || 0 }))
  const setImg = url => setForm(prev => ({ ...prev, imageUrl: url }))
  const setSocial = platform => e => setForm(prev => ({ ...prev, socialLinks: { ...prev.socialLinks, [platform]: e.target.value } }))
  const setRanking = n => setForm(prev => ({ ...prev, ranking: n }))

  const handleSave = async () => {
    if (!form.name.trim()) return
    const legacyUnchanged = modal === 'edit' && form.rank === (editOriginal?.appointmentRole || editOriginal?.rank || editOriginal?.role || '')
    if (!validAppointment(form.appointmentCategory,form.rank) && !legacyUnchanged) { toast.error('Select a valid appointment category and role.'); return }
    setSaving(true)
    try {
      // Lowercased so PortfolioPage.jsx's ambassadorsService.getByEmail()
      // cross-reference (which normalizes to lowercase, matching every
      // other email-keyed lookup in this app) reliably matches regardless
      // of how the admin typed it here.
      const payload = { ...form, email: form.email ? form.email.trim().toLowerCase() : form.email }
      if (validAppointment(form.appointmentCategory,form.rank)) Object.assign(payload,{ appointmentRole:form.rank,role:form.rank,rankMigrated:true })
      if (modal === 'add') {
        Object.assign(payload, newAmbassadorIssuanceState())
        await ambassadorsService.add(payload)
        if (payload.email) {
          studentsDbService.upsertFromAmbassador({
            email: payload.email, name: payload.name, phone: payload.phone,
            university: payload.university, degree: payload.degreeProgram, city: payload.city,
          }).catch(() => {})
        }
      } else {
        delete payload.cardImageUrl
        const contact = {email:payload.email,phone:payload.phone,cnic:payload.cnic}
        if(privateContact){
          await updateApprovedDraftContact(privateContact.id,editId,contact)
          delete payload.email; delete payload.phone; delete payload.cnic
        }
        await ambassadorsService.update(editId, payload)
        Object.assign(payload,contact)
        if (payload.email) {
          const becameInactive = payload.status === 'Inactive' && editOriginal?.status !== 'Inactive'
          const pointsChanged = Number(payload.points) !== Number(editOriginal?.points || 0)
          const otherChanges = diffAmbassadorFields(editOriginal, payload)

          if (becameInactive) {
            sendAmbassadorRemovedEmail({ name: payload.name, email: payload.email }).catch(() => {})
          } else if (pointsChanged) {
            sendAmbassadorPointsUpdateEmail({ name: payload.name, email: payload.email, points: payload.points }).catch(() => {})
          } else if (otherChanges.length > 0) {
            sendAmbassadorUpdatedEmail({ name: payload.name, email: payload.email, changes: otherChanges }).catch(() => {})
          }
        }
      }
      closeModal()
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setSaving(false) }
  }

  const handleDelete = async id => {
    if (!await confirmDialog('Remove ambassador?')) return
    const row = data.find(d => d.id === id)
    try {
      await ambassadorsService.delete(id)
      if (row?.email) sendAmbassadorRemovedEmail({ name: row.name, email: row.email }).catch(() => {})
    } catch (e) { toast.error('Error: ' + e.message) }
  }

  const columns  = makeColumns(openEdit, handleDelete, rankThresholds, setLoginFor, openReferrals, canWrite, handleDocument, documentBusy)
  const [migrationBusy, setMigrationBusy] = useState(false)
  const [legacyShared,setLegacyShared]=useState(false)
  useEffect(()=>{settingsService.get().then(s=>setLegacyShared(!!s?.ambassadorLetter)).catch(()=>{})},[])
  const needsMigration = data.filter(p=>p.cardImageUrl || (isLetterIssued(p)&&p.letterPrivate!==true))
  const migrate = async () => {
    if (!canWrite || migrationBusy || !needsMigration.length && !legacyShared) return
    if (!await confirmDialog('Move existing issued credentials into private owner-only storage? Issued statuses will be preserved.')) return
    setMigrationBusy(true)
    try {
      for (const row of needsMigration) await migrateLegacyCredentials(row)
      await migrateSharedLetterTemplate()
      setLegacyShared(false)
      toast.success('Existing credentials moved to private storage.')
    } catch(e){toast.error(e.message)} finally{setMigrationBusy(false)}
  }
  const active   = data.filter(a => a.status === 'Active').length
  const cities   = [...new Set(data.map(a => a.city))].length
  const referred = data.reduce((acc, a) => acc + (a.students || 0), 0)

  return (
    <div className="p-3 sm:p-6 space-y-5">
      {loginFor && <AmbassadorLoginDetails row={data.find(r => r.id === loginFor.id) || loginFor} canWrite={canWrite} onClose={() => setLoginFor(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl font-black admin-text">Ambassador management</h2><p className="text-sm admin-text-secondary mt-1">Manage members, approvals, communication and programme settings.</p></div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Megaphone} label="Total"    value={loading ? '…' : data.length} color="#1655c3" bg="#eff6ff" />
        <StatCard icon={Users}     label="Active"   value={loading ? '…' : active}      color="#64ac37" bg="#f0fdf4" />
        <StatCard icon={MapPin}    label="Cities"   value={loading ? '…' : cities}      color="#1655c3" bg="#eff6ff" />
        <StatCard icon={Trophy}    label="Referred" value={loading ? '…' : referred}    color="#64ac37" bg="#f0fdf4" />
      </div>

      <nav aria-label="Ambassador management sections" className="flex flex-wrap gap-2 border-b admin-border pb-3">
        {[['directory','Ambassadors'],['drafts','Approval drafts'],['mail','Custom email'],['settings','Settings'],['order','Public display']].filter(([id])=>id!=='mail'||canWrite).map(([id,label])=><button type="button" key={id} onClick={()=>setSection(id)} aria-current={section===id?'page':undefined} className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors ${section===id?'bg-[#1655c3] text-white':'admin-text bg-[var(--admin-bg)] border admin-border'}`}>{label}</button>)}
      </nav>
      <div hidden={section!=='directory'}>
      <DataTable title="All Ambassadors" columns={columns} data={data} searchKey="name" emptyMessage="No ambassadors yet — click Add Ambassador to create one"
        actions={canWrite && <AdminButton size="sm" onClick={openAdd}>+ Add Ambassador</AdminButton>}
      />

      </div>
      <div hidden={section!=='drafts'}><AdminAmbassadorDrafts canWrite={canWrite}/></div>
      {canWrite && <div hidden={section!=='mail'}><AmbassadorMailComposer profiles={data} canWrite={canWrite}/></div>}
      <div hidden={section!=='settings'} className="space-y-4">
      {/* Referral Rank Thresholds */}
      <div className="glass-solid p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-black text-[#1a1a1a] text-sm">Referral Rank Thresholds</h3>
          {thresholdsSaved && <span className="text-xs font-bold text-green-600">Saved ✓</span>}
        </div>
        <p className="text-xs text-gray-500 mb-4">Points needed to reach each rank on an ambassador's own dashboard, separately for each gender. Below "Regional" = Ambassador.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          {['male', 'female'].map(gender => (
            <div key={gender} className="rounded-xl border border-gray-100 p-4">
              <p className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-3 capitalize">{gender}</p>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Regional Ambassador at">
                  <input type="number" className={inputCls} value={rankThresholds[gender]?.regional ?? 0} onChange={setThreshold(gender, 'regional')} />
                </FormField>
                <FormField label="Head Ambassador at">
                  <input type="number" className={inputCls} value={rankThresholds[gender]?.head ?? 0} onChange={setThreshold(gender, 'head')} />
                </FormField>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Ambassador Apply Form settings */}
      <div className="glass-solid p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-black text-[#1a1a1a] text-sm">Ambassador Apply Form</h3>
          {applySaved && <span className="text-xs font-bold text-green-600">Saved ✓</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={applyCfg.ambassadorApplyEnabled}
              onChange={e => saveApplyCfg({ ...applyCfg, ambassadorApplyEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#1655c3]" />
            <span className="text-sm font-semibold text-gray-700">Show "Apply as Ambassador" button on website</span>
          </label>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-600">Link Form:</span>
            <select className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-gray-50"
              value={applyCfg.ambassadorApplyFormId}
              onChange={e => saveApplyCfg({ ...applyCfg, ambassadorApplyFormId: e.target.value })}>
              <option value="">None</option>
              {forms.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2 flex-1 min-w-[240px]">
            <span className="text-sm font-semibold text-gray-600 whitespace-nowrap">or Link:</span>
            <input className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-gray-50"
              placeholder="https://forms.gle/..." value={applyCfg.ambassadorApplyLink}
              onChange={e => setApplyCfg(p => ({ ...p, ambassadorApplyLink: e.target.value }))}
              onBlur={() => saveApplyCfg(applyCfg)} />
          </div>
        </div>
      </div>

      <AmbassadorLetterSettings roles={data.map(displayAppointmentRole)} />
      {canWrite && (needsMigration.length>0 || legacyShared) && <div className="glass-solid p-5 border border-amber-200">
        <h3 className="text-sm font-bold">Protect existing credentials</h3><p className="text-xs text-gray-600 my-2">{needsMigration.length} legacy profile(s) need migration to private storage. Statuses will be preserved.</p>
        <button onClick={migrate} disabled={migrationBusy} className="rounded-lg bg-[#1655c3] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{migrationBusy?'Moving…':'Move existing credentials to private storage'}</button>
      </div>}

      </div>
      <div hidden={section!=='order'} className="space-y-4">
      <div className="glass-solid p-5">
        <h3 className="font-bold text-[#1a1a1a] text-sm mb-4">Rank Distribution</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {RANK_OPTIONS.map(rank => {
            const count = data.filter(a => displayAppointmentRole(a) === rank).length
            if (!count) return null
            const color=rankColors[rank]||'#1655c3'
            return (
              <div key={rank} className="rounded-2xl p-4 text-center border" style={{ background: rankBg[rank]||'#eff6ff', borderColor: color+'33' }}>
                <div className="text-2xl font-black" style={{ color }}>{count}</div>
                <div className="text-xs font-bold mt-1" style={{ color }}>{rank}</div>
              </div>
            )
          })}
        </div>
      </div>

      {data.length > 1 && (
        <div className="glass-solid p-5">
          <h3 className="font-bold text-[#1a1a1a] text-sm mb-1">Reorder Ambassadors</h3>
          <p className="text-xs text-gray-400 mb-4">Drag the <span className="font-semibold text-gray-500">⠿</span> handle to set the order shown on the public Ambassadors section.</p>
          <SortableGrid items={data} onReorder={handleReorderAmbassadors} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.map(a => (
              <SortableItem key={a.id} id={a.id} className="flex items-center gap-3 bg-gray-50 rounded-xl border border-gray-100 p-3 pr-9">
                {a.imageUrl ? (
                  <CoverImage src={a.imageUrl} alt={a.name || ""} bias="center 25%" className="w-9 h-9 rounded-full shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#1655c3] flex items-center justify-center text-white font-bold text-xs shrink-0">{a.name?.charAt(0)}</div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1a1a1a] truncate">{a.name}</div>
                  <div className="text-[11px] text-gray-400 truncate">{a.university}</div>
                </div>
              </SortableItem>
            ))}
          </SortableGrid>
        </div>
      )}

      </div>
      {modal && (
        <Modal title={modal === 'add' ? 'Add Ambassador' : 'Edit Ambassador'} onClose={closeModal} wide>
          <div className="space-y-4">
            <PhotoCropField value={form.imageUrl} onChange={setImg} label="Profile photo" />
            <p className="text-xs text-gray-500">Issue credentials from the Documents column after account activation. Issued files remain unchanged unless revoked and reissued.</p>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Full Name">
                <input className={inputCls} value={form.name} onChange={set('name')} placeholder="Ali Khan" />
              </FormField>
              <FormField label="City">
                <input className={inputCls} value={form.city} onChange={set('city')} placeholder="Islamabad" />
              </FormField>
            </div>
            <FormField label="Gender (used for referral rank thresholds)">
              <select className={inputCls} value={form.gender} onChange={set('gender')}>
                <option value="">Not set</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </FormField>
            <FormField label="University">
              <input className={inputCls} value={form.university} onChange={set('university')} placeholder="NUST Islamabad" />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Degree Program">
                <input className={inputCls} value={form.degreeProgram} onChange={set('degreeProgram')} placeholder="Pharm-D" />
              </FormField>
              <FormField label="Semester">
                <select className={inputCls} value={form.semester} onChange={set('semester')}>
                  <option value="">Select Semester</option>
                  {form.semester&&!SEMESTER_OPTIONS.includes(form.semester)&&<option>{form.semester}</option>}
                  {SEMESTER_OPTIONS.map(s => <option key={s}>{s}</option>)}
                </select>
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Email">
                <input className={inputCls} type="email" value={form.email} onChange={set('email')} placeholder="ali.khan@example.com" />
              </FormField>
              <FormField label="Phone Number (private — never shown publicly)">
                <input className={inputCls} value={form.phone} onChange={set('phone')} placeholder="03XX-XXXXXXX" />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Appointment category">
                <select className={inputCls} value={form.appointmentCategory} onChange={e=>setForm(prev=>({...prev,appointmentCategory:e.target.value,rank:''}))}>
                  {APPOINTMENT_CATEGORIES.map(c=><option key={c.key} value={c.key}>{c.title}</option>)}
                </select>
              </FormField>
              <FormField label="Assigned role / rank">
                <select className={inputCls} value={form.rank} onChange={set('rank')}>
                  <option value="">Select Role</option>
                  {form.rank&&!rolesForCategory(form.appointmentCategory).includes(form.rank)&&<option value={form.rank}>{form.rank} (existing — review)</option>}
                  {rolesForCategory(form.appointmentCategory).map(r=><option key={r}>{r}</option>)}
                </select>
              </FormField>
              <FormField label="Ambassador Code">
                <input className={inputCls} value={form.ambCode} onChange={set('ambCode')} placeholder="MWA25678" />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Appointment date">
                <input type="date" className={inputCls} value={form.appointmentDate} onChange={set('appointmentDate')} />
              </FormField>
              <FormField label="Status">
                <select className={inputCls} value={form.status} onChange={set('status')}>
                  <option>Active</option><option>Inactive</option>
                </select>
              </FormField>
              <FormField label="Students Referred">
                <input className={inputCls} type="number" value={form.students} onChange={setNum('students')} />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Points">
                <input className={inputCls} type="number" value={form.points} onChange={setNum('points')} placeholder="0" />
              </FormField>
              <FormField label="Ranking">
                <StarPicker value={form.ranking} onChange={setRanking} />
              </FormField>
            </div>
            <FormField label="Social Links (all optional — leave blank to hide on profile)">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-3 bg-gray-50 focus-within:border-[#1655c3]">
                  <Linkedin size={15} className="text-gray-400 shrink-0" />
                  <input className="flex-1 bg-transparent py-2.5 text-sm outline-none" value={form.socialLinks.linkedin} onChange={setSocial('linkedin')} placeholder="LinkedIn URL" />
                </div>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-3 bg-gray-50 focus-within:border-[#1655c3]">
                  <Instagram size={15} className="text-gray-400 shrink-0" />
                  <input className="flex-1 bg-transparent py-2.5 text-sm outline-none" value={form.socialLinks.instagram} onChange={setSocial('instagram')} placeholder="Instagram URL" />
                </div>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-3 bg-gray-50 focus-within:border-[#1655c3]">
                  <Facebook size={15} className="text-gray-400 shrink-0" />
                  <input className="flex-1 bg-transparent py-2.5 text-sm outline-none" value={form.socialLinks.facebook} onChange={setSocial('facebook')} placeholder="Facebook URL" />
                </div>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-3 bg-gray-50 focus-within:border-[#1655c3]">
                  <MessageCircle size={15} className="text-gray-400 shrink-0" />
                  <input className="flex-1 bg-transparent py-2.5 text-sm outline-none" value={form.socialLinks.whatsapp} onChange={setSocial('whatsapp')} placeholder="WhatsApp link (wa.me/...)" />
                </div>
              </div>
            </FormField>
            <FormField label="CNIC (administrative record; not displayed on public profile)">
              <input className={inputCls} value={form.cnic} onChange={set('cnic')} placeholder="12345-1234567-1" />
            </FormField>
            <div className="flex gap-3 pt-2">
              <AdminButton variant="ghost" className="flex-1" onClick={closeModal}>Cancel</AdminButton>
              <AdminButton variant="primary" className="flex-1" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : modal === 'add' ? 'Add' : 'Save'}
              </AdminButton>
            </div>
          </div>
        </Modal>
      )}

      {/* Full-detail referrals view — unlike the ambassador's own dashboard,
          this shows every field on the registration, not just name+university */}
      {referralsFor && (
        <Modal title={`Referrals — ${referralsFor.name}`} onClose={closeReferrals} wide>
          <div className="space-y-3">
            <p className="text-xs text-gray-500">
              Referral code: <span className="font-mono font-bold text-[#1655c3]">{referralsFor.referralCode || 'Not issued yet'}</span>
              {' · '}<span className="font-bold text-[#1655c3]">{referralRows?.length ?? 0}</span> referral{referralRows?.length === 1 ? '' : 's'}
            </p>
            {referralRows === null ? (
              <p className="text-sm text-gray-400 text-center py-8">Loading…</p>
            ) : referralRows.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No referrals yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-100 max-h-[400px] overflow-y-auto">
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 text-left text-gray-500 sticky top-0">
                      {['Webinar', 'Name', 'University', 'Email', 'WhatsApp'].map(h => <th key={h} className="px-3 py-2.5 font-semibold whitespace-nowrap">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {referralRows.map(r => (
                      <tr key={r.id} className="border-t border-gray-100">
                        <td className="px-3 py-2.5 text-gray-700 max-w-[160px] truncate">{r.webinarTopic}</td>
                        <td className="px-3 py-2.5 text-gray-700">{r.name}</td>
                        <td className="px-3 py-2.5 text-gray-500">{r.university || '—'}</td>
                        <td className="px-3 py-2.5 text-gray-500">{r.email}</td>
                        <td className="px-3 py-2.5 text-gray-500">{r.whatsapp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

