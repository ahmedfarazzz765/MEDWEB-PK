import { useEffect, useMemo, useState } from 'react'
import {
  Download, Eye, Check, X as XIcon, Ban, ShieldCheck, Save, Megaphone, Users, Clock, Trash2, RotateCcw,
} from 'lucide-react'
import universities from '../../data/pk-universities.json'
import StatCard from '../components/StatCard'
import DataTable from '../components/DataTable'
import Modal from '../components/Modal'
import AdminButton from '../components/AdminButton'
import FormField, { inputCls } from '../components/FormField'
import useAdminPermissions from '../hooks/useAdminPermissions'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import {
  ambApplicationsService, ambUniMapService, ambCustomUniversitiesService, ambConfigService, activityLogService,
} from '../../firebase/services'
import { loadEmailConfig, isEmailEnabled, sendAmbBallotApprovedEmail, sendAmbDecisionEmail } from '../../firebase/email'
import { AMB_ROLES, AMB_DEPARTMENTS } from '../../constants/ambassadorForms'
import { effectiveUniversityId, effectiveUniversityLabel } from '../../lib/universityMatch'

// docs/ambassador-spec.md, "Admin panel" #1-#2. Role A/B/C are the
// "leadership posts" that go through the gate checklist + ballot-minting
// transaction; D-G are simple review/approve.
const LEADERSHIP_POOL = { A: 'leadership', B: 'gs', C: 'dept' }
const STATUSES = ['received', 'verified', 'approved', 'rejected', 'rejected_other_platform', 'blacklisted']
const STATUS_STYLES = {
  received: 'bg-gray-100 text-gray-600',
  verified: 'bg-blue-50 text-blue-600',
  approved: 'bg-green-50 text-green-600',
  rejected: 'bg-red-50 text-red-500',
  rejected_other_platform: 'bg-red-50 text-red-500',
  blacklisted: 'bg-black text-white',
}

const GATE_ITEMS = [
  { key: 'eligibleSemester', label: 'Eligible semester' },
  { key: 'detailsComplete', label: 'Details complete and plausible' },
  { key: 'notAmbassadorElsewhere', label: 'Not an ambassador elsewhere (declaration checked)' },
  { key: 'joinedWhatsapp', label: 'Joined a MEDWEB WhatsApp group' },
  { key: 'planAcceptable', label: 'Plan acceptable' },
  { key: 'noViolation', label: 'No earlier violation' },
]

function downloadCsv(filename, header, rows) {
  const csv = [header, ...rows]
    .map(line => line.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
}

export default function AdminAmbApplications() {
  const { canWrite } = useAdminPermissions()
  const toast = useToast()
  const confirmDialog = useConfirm()

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [customUnis, setCustomUnis] = useState([])
  const [uniMap, setUniMap] = useState({})
  const [electionCfg, setElectionCfg] = useState(null)

  const [roleFilter, setRoleFilter] = useState('All')
  const [uniFilter, setUniFilter] = useState('All')
  const [deptFilter, setDeptFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')

  const [detailRow, setDetailRow] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [editValues, setEditValues] = useState({})
  const [gateRow, setGateRow] = useState(null)
  const [gateChecks, setGateChecks] = useState({})
  const [rejectTarget, setRejectTarget] = useState(null) // { row, blacklist: bool }
  const [rejectReason, setRejectReason] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    setLoading(true)
    const unsub = ambApplicationsService.listen(data => { setRows(data); setLoading(false) })
    return () => unsub?.()
  }, [])

  useEffect(() => {
    const unsubCustom = ambCustomUniversitiesService.listen(setCustomUnis)
    const unsubMap = ambUniMapService.listen(rowsIn => {
      const map = {}
      rowsIn.forEach(r => { map[r.id] = r })
      setUniMap(map)
    })
    return () => { unsubCustom?.(); unsubMap?.() }
  }, [])

  // One-time read (not a listener) — only needed for the voting
  // dates + WhatsApp group links that go into decision emails.
  useEffect(() => { ambConfigService.get().then(setElectionCfg).catch(() => {}) }, [])

  const allUniversities = useMemo(() => {
    const custom = customUnis.map(c => ({ id: c.universityId || c.id, name: c.name, sortName: c.sortName || c.name }))
    return [...universities, ...custom].sort((a, b) => a.sortName.localeCompare(b.sortName))
  }, [customUnis])

  // Every university that actually has >=1 application, for the filter
  // dropdown — avoids listing all 285+ when most have none yet.
  const uniOptionsInUse = useMemo(() => {
    const seen = new Map()
    rows.forEach(r => {
      const id = effectiveUniversityId(r, uniMap)
      if (!id) return
      if (!seen.has(id)) seen.set(id, effectiveUniversityLabel(r, uniMap, allUniversities))
    })
    return Array.from(seen.entries()).sort((a, b) => a[1].localeCompare(b[1]))
  }, [rows, uniMap, allUniversities])

  const enriched = useMemo(() => rows.map(r => ({
    ...r,
    _effUniId: effectiveUniversityId(r, uniMap),
    _effUniLabel: effectiveUniversityLabel(r, uniMap, allUniversities),
    _search: [r.fullName, r.email, r.whatsapp, r.candidateId, r.roleTitle].filter(Boolean).join(' '),
  })), [rows, uniMap, allUniversities])

  const filtered = enriched.filter(r =>
    (roleFilter === 'All' || r.role === roleFilter) &&
    (uniFilter === 'All' || r._effUniId === uniFilter) &&
    (deptFilter === 'All' || r.department === deptFilter) &&
    (statusFilter === 'All' || r.status === statusFilter)
  )

  const counts = useMemo(() => {
    const c = { total: rows.length, received: 0, approved: 0, rejected: 0 }
    rows.forEach(r => {
      if (r.status === 'received') c.received++
      else if (r.status === 'approved') c.approved++
      else if (r.status?.startsWith('rejected') || r.status === 'blacklisted') c.rejected++
    })
    return c
  }, [rows])

  const openDetail = row => { setDetailRow(row); setEditMode(false); setEditValues(row) }
  const closeDetail = () => { setDetailRow(null); setEditMode(false) }

  const saveEdit = async () => {
    setBusyId(detailRow.id)
    try {
      const { id, _effUniId, _effUniLabel, _search, ...rest } = editValues
      await ambApplicationsService.update(detailRow.id, rest)
      activityLogService.log('amb_application_edited', { applicationId: detailRow.id })
      toast.success('Application updated.')
      setDetailRow(prev => ({ ...prev, ...rest }))
      setEditMode(false)
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusyId(null) }
  }

  const openGate = row => {
    setGateRow(row)
    setGateChecks(row.gateChecklist || {})
  }
  const allGateTicked = GATE_ITEMS.every(g => gateChecks[g.key])

  const confirmApproveToBallot = async () => {
    if (!allGateTicked || !gateRow) return
    const pool = LEADERSHIP_POOL[gateRow.role]
    setBusyId(gateRow.id)
    try {
      await ambApplicationsService.update(gateRow.id, { gateChecklist: gateChecks })
      const { candidateId } = await ambApplicationsService.approveToBallot(gateRow.id, gateRow, { pool })
      activityLogService.log('amb_application_approved_to_ballot', { applicationId: gateRow.id, candidateId, role: gateRow.role })
      toast.success(`Approved — candidate ID ${candidateId}.`)

      const emailCfg = await loadEmailConfig()
      if (!isEmailEnabled(emailCfg)) {
        toast.error('Email is not configured — the candidate was NOT notified. Set up Brevo in Email Settings.')
      } else {
        const result = await sendAmbBallotApprovedEmail({
          name: gateRow.fullName,
          email: gateRow.email,
          candidateId,
          roleTitle: gateRow.roleTitle,
          university: gateRow._effUniLabel || gateRow.universityName || gateRow.universityOther || '',
          department: gateRow.department,
          votingStart: electionCfg?.votingStart,
          votingEnd: electionCfg?.votingEnd,
          whatsappGroups: electionCfg?.whatsappGroups,
        })
        if (!result.sent) toast.error('Candidate email failed to send: ' + (result.error || 'unknown error'))
      }

      setGateRow(null)
      if (detailRow?.id === gateRow.id) closeDetail()
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusyId(null) }
  }

  const simpleApprove = async row => {
    if (!await confirmDialog(`Approve ${row.fullName}'s application?`)) return
    setBusyId(row.id)
    try {
      await ambApplicationsService.setStatus(row.id, 'approved')
      activityLogService.log('amb_application_approved', { applicationId: row.id })
      toast.success('Approved.')

      const emailCfg = await loadEmailConfig()
      if (!isEmailEnabled(emailCfg)) {
        toast.error('Email is not configured — the applicant was NOT notified.')
      } else {
        const result = await sendAmbDecisionEmail({
          name: row.fullName,
          email: row.email,
          decision: 'approved',
          roleTitle: row.roleTitle,
          whatsappGroups: electionCfg?.whatsappGroups,
        })
        if (!result.sent) toast.error('Applicant email failed to send: ' + (result.error || 'unknown error'))
      }
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusyId(null) }
  }

  const markVerified = async row => {
    setBusyId(row.id)
    try {
      await ambApplicationsService.setStatus(row.id, 'verified')
      activityLogService.log('amb_application_verified', { applicationId: row.id })
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusyId(null) }
  }

  const reopenApp = async row => {
    if (!await confirmDialog(`Reopen ${row.fullName}'s application? Status goes back to "received"${row.ballotId ? ' and the ballot entry is removed' : ''}${row.status === 'blacklisted' ? ' and the blacklist is lifted' : ''}.`)) return
    setBusyId(row.id)
    try {
      await ambApplicationsService.reopen(row.id, row)
      activityLogService.log('amb_application_reopened', { applicationId: row.id })
      toast.success('Reopened.')
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusyId(null) }
  }

  const deleteApp = async row => {
    if (!await confirmDialog(`Permanently delete ${row.fullName}'s application? This cannot be undone. They will be able to apply again.`)) return
    setBusyId(row.id)
    try {
      await ambApplicationsService.remove(row.id, row)
      activityLogService.log('amb_application_deleted', { applicationId: row.id })
      toast.success('Deleted.')
      if (detailRow?.id === row.id) closeDetail()
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusyId(null) }
  }

  const openReject = (row, blacklist) => { setRejectTarget({ row, blacklist }); setRejectReason('') }
  const confirmReject = async () => {
    if (!rejectReason.trim()) { toast.error('Please enter a reason.'); return }
    const { row, blacklist } = rejectTarget
    setBusyId(row.id)
    try {
      if (blacklist) {
        await ambApplicationsService.rejectAndBlacklist(row.id, row, rejectReason.trim())
        activityLogService.log('amb_application_rejected_blacklisted', { applicationId: row.id, reason: rejectReason.trim() })
        toast.success('Rejected and blacklisted.')
      } else {
        // Plain reject = release: record kept in the activity log, application
        // removed so the applicant can submit a corrected form again.
        activityLogService.log('amb_application_rejected', {
          applicationId: row.id, reason: rejectReason.trim(), name: row.fullName, email: row.email,
          whatsapp: row.whatsapp, role: row.roleTitle || row.role, university: row.universityName || row.universityOther || '',
        })
        await ambApplicationsService.remove(row.id, row)
        toast.success('Rejected — applicant can apply again.')
      }

      const emailCfg = await loadEmailConfig()
      if (!isEmailEnabled(emailCfg)) {
        toast.error('Email is not configured — the applicant was NOT notified of this decision.')
      } else {
        const result = await sendAmbDecisionEmail({
          name: row.fullName,
          email: row.email,
          decision: blacklist ? 'blacklisted' : 'rejected',
          roleTitle: row.roleTitle,
          reason: rejectReason.trim(),
        })
        if (!result.sent) toast.error('Applicant email failed to send: ' + (result.error || 'unknown error'))
      }

      setRejectTarget(null)
      if (detailRow?.id === row.id) closeDetail()
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusyId(null) }
  }

  const exportCsv = () => {
    setExporting(true)
    try {
      const header = [
        'ID', 'Name', 'Role', 'Status', 'University', 'Department', 'Semester', 'City',
        'WhatsApp', 'Email', 'Candidate ID', 'Gender', 'Created At',
      ]
      downloadCsv('ambassador_applications.csv', header, filtered.map(r => [
        r.id, r.fullName, r.roleTitle || r.role, r.status, r._effUniLabel, r.department, r.semester, r.city,
        r.whatsapp, r.email, r.candidateId || '', r.gender, r.createdAt?.toDate ? r.createdAt.toDate().toISOString() : '',
      ]))
    } finally { setExporting(false) }
  }

  const columns = [
    { key: 'fullName', label: 'Name', render: (v, row) => <span className="font-semibold text-[#1a1a1a]">{v}</span> },
    { key: 'role', label: 'Role', render: (v, row) => <span className="text-xs font-bold text-[#1655c3]">{row.roleTitle || v}</span> },
    { key: '_effUniLabel', label: 'University', render: v => <span className="text-gray-600 text-sm">{v}</span> },
    { key: 'department', label: 'Department', render: v => <span className="text-gray-500 text-xs">{v}</span> },
    { key: 'status', label: 'Status', render: v => (
      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${STATUS_STYLES[v] || 'bg-gray-100 text-gray-500'}`}>{v}</span>
    )},
    { key: 'actions', label: 'Actions', render: (v, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => openDetail(row)} className="p-1.5 rounded-lg hover:bg-blue-50 text-[#1655c3]" title="View / edit">
          <Eye size={13} />
        </button>
        {canWrite && row.status === 'received' && (
          <button onClick={() => markVerified(row)} disabled={busyId === row.id} className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-500 disabled:opacity-40" title="Mark verified">
            <ShieldCheck size={13} />
          </button>
        )}
        {canWrite && row.status !== 'received' && (
          <button onClick={() => reopenApp(row)} disabled={busyId === row.id} className="p-1.5 rounded-lg hover:bg-amber-50 text-amber-600 disabled:opacity-40" title="Reopen (undo decision)">
            <RotateCcw size={13} />
          </button>
        )}
        {canWrite && (
          <button onClick={() => deleteApp(row)} disabled={busyId === row.id} className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-40" title="Delete application">
            <Trash2 size={13} />
          </button>
        )}
        {canWrite && !['approved', 'rejected', 'rejected_other_platform', 'blacklisted'].includes(row.status) && (
          <>
            {LEADERSHIP_POOL[row.role] ? (
              <button onClick={() => openGate(row)} className="p-1.5 rounded-lg hover:bg-green-50 text-green-600" title="Gate checklist / approve to ballot">
                <Megaphone size={13} />
              </button>
            ) : (
              <button onClick={() => simpleApprove(row)} disabled={busyId === row.id} className="p-1.5 rounded-lg hover:bg-green-50 text-green-600 disabled:opacity-40" title="Approve">
                <Check size={13} />
              </button>
            )}
            <button onClick={() => openReject(row, false)} disabled={busyId === row.id} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 disabled:opacity-40" title="Reject">
              <XIcon size={13} />
            </button>
            <button onClick={() => openReject(row, true)} disabled={busyId === row.id} className="p-1.5 rounded-lg hover:bg-red-50 text-red-700 disabled:opacity-40" title="Reject & blacklist">
              <Ban size={13} />
            </button>
          </>
        )}
      </div>
    )},
  ]

  return (
    <div className="p-4 sm:p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white bg-[#1655c3]"><Users size={20} /></div>
        <div>
          <h1 className="text-xl font-black text-[#1a1a1a]">Ambassador Applications</h1>
          <p className="text-sm text-gray-500">Forms A-G — review, approve, reject, approve leadership candidates to the ballot.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {[{ key: 'All', title: 'All forms' }, ...AMB_ROLES].map(r => {
          const n = r.key === 'All' ? enriched.length : enriched.filter(x => x.role === r.key).length
          const on = roleFilter === r.key
          return (
            <button key={r.key} onClick={() => setRoleFilter(r.key)}
              className={`text-sm font-semibold px-3.5 py-2 rounded-xl border transition-colors ${on ? 'bg-[#1655c3] text-white border-[#1655c3]' : 'bg-white text-gray-600 border-gray-200 hover:border-[#1655c3]'}`}>
              {r.title} <span className={`ml-1 text-xs ${on ? 'text-blue-100' : 'text-gray-400'}`}>{n}</span>
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <StatCard icon={Users} label="Total" value={loading ? '…' : counts.total} color="#1655c3" bg="#eff6ff" />
        <StatCard icon={Clock} label="Received" value={loading ? '…' : counts.received} color="#d97706" bg="#fffbeb" />
        <StatCard icon={Check} label="Approved" value={loading ? '…' : counts.approved} color="#64ac37" bg="#f0fdf4" />
        <StatCard icon={XIcon} label="Rejected / Blacklisted" value={loading ? '…' : counts.rejected} color="#ef4444" bg="#fef2f2" />
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="All">All roles</option>
          {AMB_ROLES.map(r => <option key={r.key} value={r.key}>{r.key} — {r.title}</option>)}
        </select>
        <select value={uniFilter} onChange={e => setUniFilter(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="All">All universities</option>
          {uniOptionsInUse.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="All">All departments</option>
          {AMB_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="All">All statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <AdminButton variant="ghost" size="sm" onClick={exportCsv} disabled={!filtered.length || exporting} className="ml-auto">
          <Download size={13} className="mr-1.5" /> {exporting ? 'Exporting…' : 'Export CSV'}
        </AdminButton>
      </div>

      <DataTable columns={columns} data={filtered} searchKey="_search" emptyMessage="No applications yet" />

      {/* Detail drawer / edit */}
      {detailRow && (
        <Modal title={`Application — ${detailRow.fullName}`} onClose={closeDetail} wide>
          <div className="space-y-3">
            {!editMode ? (
              <>
                {detailRow.photoDataUrl && (
                  <img src={detailRow.photoDataUrl} alt="Candidate" className="w-24 h-24 rounded-xl object-cover border border-gray-200 mb-2" />
                )}
                {Object.entries(detailRow)
                  .filter(([k]) => !['id', 'photoDataUrl', '_effUniId', '_effUniLabel', '_search', 'createdAt', 'updatedAt'].includes(k))
                  .map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-3 border-b border-gray-100 pb-2">
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider shrink-0">{k}</span>
                      <span className="text-sm text-gray-700 text-right break-words max-w-[65%]">
                        {typeof v === 'boolean' ? (v ? 'Yes' : 'No') : typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')}
                      </span>
                    </div>
                  ))}
                {canWrite && (
                  <div className="flex gap-3 pt-3">
                    <AdminButton variant="ghost" className="flex-1" onClick={() => setEditMode(true)}>Edit</AdminButton>
                  </div>
                )}
              </>
            ) : (
              <>
                <FormField label="Status"><select className={inputCls} value={editValues.status || ''} onChange={e => setEditValues(p => ({ ...p, status: e.target.value }))}>{STATUSES.map(x => <option key={x} value={x}>{x}</option>)}</select></FormField>
                <FormField label="Gender"><select className={inputCls} value={editValues.gender || ''} onChange={e => setEditValues(p => ({ ...p, gender: e.target.value }))}><option>Female</option><option>Male</option></select></FormField>
                <FormField label="Full name"><input className={inputCls} value={editValues.fullName || ''} onChange={e => setEditValues(p => ({ ...p, fullName: e.target.value }))} /></FormField>
                <FormField label="City"><input className={inputCls} value={editValues.city || ''} onChange={e => setEditValues(p => ({ ...p, city: e.target.value }))} /></FormField>
                <FormField label="Department">
                  <select className={inputCls} value={editValues.department || ''} onChange={e => setEditValues(p => ({ ...p, department: e.target.value }))}>
                    {AMB_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </FormField>
                <FormField label="Semester"><input className={inputCls} value={editValues.semester || ''} onChange={e => setEditValues(p => ({ ...p, semester: e.target.value }))} /></FormField>
                <FormField label="WhatsApp"><input className={inputCls} value={editValues.whatsapp || ''} onChange={e => setEditValues(p => ({ ...p, whatsapp: e.target.value }))} /></FormField>
                <FormField label="Email"><input className={inputCls} value={editValues.email || ''} onChange={e => setEditValues(p => ({ ...p, email: e.target.value }))} /></FormField>
                {editValues.plan !== undefined && (
                  <FormField label="Plan"><textarea rows={3} className={inputCls} value={editValues.plan || ''} onChange={e => setEditValues(p => ({ ...p, plan: e.target.value }))} /></FormField>
                )}
                <div className="flex gap-3 pt-3">
                  <AdminButton variant="ghost" className="flex-1" onClick={() => { setEditMode(false); setEditValues(detailRow) }}>Cancel</AdminButton>
                  <AdminButton variant="primary" className="flex-1" onClick={saveEdit} disabled={busyId === detailRow.id}>
                    <Save size={14} className="mr-1.5" /> {busyId === detailRow.id ? 'Saving…' : 'Save'}
                  </AdminButton>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      {/* Gate checklist / approve to ballot */}
      {gateRow && (
        <Modal title={`Gate checklist — ${gateRow.fullName}`} onClose={() => setGateRow(null)}>
          <div className="space-y-4">
            <p className="text-sm text-gray-500">All items must be ticked before this candidate can be approved to the ballot.</p>
            {GATE_ITEMS.map(g => (
              <label key={g.key} className="flex items-start gap-2.5 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!gateChecks[g.key]}
                  onChange={e => setGateChecks(prev => ({ ...prev, [g.key]: e.target.checked }))}
                  className="mt-0.5 accent-[#64ac37]"
                />
                <span>{g.label}</span>
              </label>
            ))}
            <div className="flex gap-3 pt-2">
              <AdminButton variant="ghost" className="flex-1" onClick={() => setGateRow(null)}>Cancel</AdminButton>
              <AdminButton variant="success" className="flex-1" onClick={confirmApproveToBallot} disabled={!allGateTicked || busyId === gateRow.id}>
                {busyId === gateRow.id ? 'Approving…' : 'Approve to ballot'}
              </AdminButton>
            </div>
          </div>
        </Modal>
      )}

      {/* Reject / Reject & blacklist */}
      {rejectTarget && (
        <Modal title={rejectTarget.blacklist ? 'Reject & Blacklist' : 'Reject Application'} onClose={() => setRejectTarget(null)}>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              {rejectTarget.blacklist
                ? <>This will reject <strong>{rejectTarget.row.fullName}</strong>'s application AND permanently block their email and WhatsApp from applying/voting again.</>
                : <>Rejecting <strong>{rejectTarget.row.fullName}</strong>'s application.</>}
            </p>
            <textarea
              className={inputCls} rows={3} value={rejectReason} onChange={e => setRejectReason(e.target.value)}
              placeholder="Reason for rejection"
            />
            <div className="flex gap-3">
              <AdminButton variant="ghost" className="flex-1" onClick={() => setRejectTarget(null)}>Cancel</AdminButton>
              <AdminButton variant="danger" className="flex-1" onClick={confirmReject} disabled={busyId === rejectTarget.row.id}>
                {busyId === rejectTarget.row.id ? 'Working…' : (rejectTarget.blacklist ? 'Reject & Blacklist' : 'Reject')}
              </AdminButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
