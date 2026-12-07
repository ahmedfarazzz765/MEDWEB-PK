import { useEffect, useMemo, useState } from 'react'
import { Building2, Link2, Plus, Users, FileText, Check } from 'lucide-react'
import universities from '../../data/pk-universities.json'
import StatCard from '../components/StatCard'
import DataTable from '../components/DataTable'
import Modal from '../components/Modal'
import AdminButton from '../components/AdminButton'
import FormField, { inputCls } from '../components/FormField'
import useAdminPermissions from '../hooks/useAdminPermissions'
import { useToast } from '../components/Toast'
import {
  ambApplicationsService, ambUniMapService, ambCustomUniversitiesService,
} from '../../firebase/services'
import { normalizeUniversityKey, effectiveUniversityId, effectiveUniversityLabel } from '../../lib/universityMatch'

// docs/ambassador-spec.md, Admin panel #3 — "Universities & Other names":
// groups every free-text `universityOther` (from applications; votes will
// feed the same groups once /vote exists) by normalized key, shows counts
// per group, lets the admin map a group to a canonical university (or add
// a new one) in one click, and a summary table of applicants per
// university using the same effective-canonical-id logic the Applications
// filter uses.
export default function AdminAmbUniversities() {
  const { canWrite } = useAdminPermissions()
  const toast = useToast()

  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [customUnis, setCustomUnis] = useState([])
  const [uniMapRows, setUniMapRows] = useState([])

  const [mapTarget, setMapTarget] = useState(null) // { key, sample, count }
  const [mapChoice, setMapChoice] = useState('') // existing university id, or '__new__'
  const [newUniName, setNewUniName] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setLoading(true)
    ambApplicationsService.getAll().then(rows => { setApplications(rows); setLoading(false) }).catch(() => setLoading(false))
  }, [])

  useEffect(() => {
    const unsubCustom = ambCustomUniversitiesService.listen(setCustomUnis)
    const unsubMap = ambUniMapService.listen(setUniMapRows)
    return () => { unsubCustom?.(); unsubMap?.() }
  }, [])

  const uniMap = useMemo(() => {
    const map = {}
    uniMapRows.forEach(r => { map[r.id] = r })
    return map
  }, [uniMapRows])

  const allUniversities = useMemo(() => {
    const custom = customUnis.map(c => ({ id: c.universityId || c.id, name: c.name, sortName: c.sortName || c.name }))
    return [...universities, ...custom].sort((a, b) => a.sortName.localeCompare(b.sortName))
  }, [customUnis])

  // Group every application that typed a free-text "Other" university by
  // its normalized key — these are the "typo variants" the admin needs to
  // resolve. Already-mapped keys are shown with their current mapping so
  // the admin can see/change it, not just the unmapped backlog.
  const otherGroups = useMemo(() => {
    const groups = new Map()
    applications.forEach(app => {
      if (!app.universityOther) return
      const key = app.universityOtherKey || normalizeUniversityKey(app.universityOther)
      if (!key) return
      if (!groups.has(key)) groups.set(key, { key, samples: new Set(), count: 0 })
      const g = groups.get(key)
      g.samples.add(app.universityOther)
      g.count += 1
    })
    return Array.from(groups.values())
      .map(g => ({
        ...g,
        samples: Array.from(g.samples),
        mappedTo: uniMap[g.key]?.label || '',
        mappedId: uniMap[g.key]?.universityId || '',
      }))
      .sort((a, b) => b.count - a.count)
  }, [applications, uniMap])

  // Summary: applicants per university (by effective canonical id).
  const perUniversity = useMemo(() => {
    const counts = new Map()
    applications.forEach(app => {
      const id = effectiveUniversityId(app, uniMap)
      if (!id) return
      const label = effectiveUniversityLabel(app, uniMap, allUniversities)
      if (!counts.has(id)) counts.set(id, { id, label, applicants: 0, approved: 0 })
      const c = counts.get(id)
      c.applicants += 1
      if (app.status === 'approved') c.approved += 1
    })
    return Array.from(counts.values()).sort((a, b) => b.applicants - a.applicants)
  }, [applications, uniMap, allUniversities])

  const openMap = group => {
    setMapTarget(group)
    setMapChoice(group.mappedId || '')
    setNewUniName(group.samples[0] || '')
  }

  const confirmMap = async () => {
    if (!mapTarget) return
    setBusy(true)
    try {
      if (mapChoice === '__new__') {
        if (!newUniName.trim()) { toast.error('Enter a name for the new university.'); setBusy(false); return }
        const id = await ambCustomUniversitiesService.add({ name: newUniName.trim(), sortName: newUniName.trim() })
        await ambUniMapService.set(mapTarget.key, { universityId: id, label: newUniName.trim() })
        toast.success(`Added "${newUniName.trim()}" and mapped ${mapTarget.count} application(s) to it.`)
      } else if (mapChoice) {
        const uni = allUniversities.find(u => u.id === mapChoice)
        await ambUniMapService.set(mapTarget.key, { universityId: mapChoice, label: uni?.name || mapChoice })
        toast.success(`Mapped ${mapTarget.count} application(s) to ${uni?.name || mapChoice}.`)
      } else {
        toast.error('Choose a university or "Add as new".')
        setBusy(false)
        return
      }
      setMapTarget(null)
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setBusy(false) }
  }

  const groupColumns = [
    { key: 'samples', label: 'Typed as', render: v => <span className="text-sm text-gray-700">{v.slice(0, 3).join(', ')}{v.length > 3 ? '…' : ''}</span> },
    { key: 'count', label: 'Count', numeric: true, render: v => <span className="font-bold text-[#1655c3]">{v}</span> },
    { key: 'mappedTo', label: 'Mapped to', render: v => v
      ? <span className="inline-flex items-center gap-1 text-xs font-bold text-[#64ac37]"><Check size={12} /> {v}</span>
      : <span className="text-xs text-gray-400">Unmapped</span> },
    { key: 'actions', label: 'Actions', render: (v, row) => canWrite && (
      <button onClick={() => openMap(row)} className="text-xs font-bold text-[#1655c3] hover:underline flex items-center gap-1">
        <Link2 size={12} /> Map
      </button>
    )},
  ]

  const summaryColumns = [
    { key: 'label', label: 'University', render: v => <span className="font-semibold text-[#1a1a1a]">{v}</span> },
    { key: 'applicants', label: 'Applicants', numeric: true },
    { key: 'approved', label: 'Approved', numeric: true },
  ]

  return (
    <div className="p-4 sm:p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white bg-[#1655c3]"><Building2 size={20} /></div>
        <div>
          <h1 className="text-xl font-black text-[#1a1a1a]">Universities &amp; Other Names</h1>
          <p className="text-sm text-gray-500">Resolve typo/spelling variants of "Other" universities into one canonical entry.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <StatCard icon={FileText} label="Other-name groups" value={loading ? '…' : otherGroups.length} color="#d97706" bg="#fffbeb" />
        <StatCard icon={Check} label="Mapped" value={loading ? '…' : otherGroups.filter(g => g.mappedTo).length} color="#64ac37" bg="#f0fdf4" />
        <StatCard icon={Users} label="Universities with applicants" value={loading ? '…' : perUniversity.length} color="#1655c3" bg="#eff6ff" />
      </div>

      <h2 className="font-bold text-[#1a1a1a] mb-2">Free-text "Other" groups</h2>
      <DataTable columns={groupColumns} data={otherGroups} searchKey="samples" emptyMessage="No free-text university entries yet" />

      <h2 className="font-bold text-[#1a1a1a] mb-2 mt-8">Applicants per university (effective canonical id)</h2>
      <DataTable columns={summaryColumns} data={perUniversity} searchKey="label" emptyMessage="No applications yet" />

      {mapTarget && (
        <Modal title={`Map "${mapTarget.samples[0]}"`} onClose={() => setMapTarget(null)}>
          <div className="space-y-4">
            <p className="text-sm text-gray-500">{mapTarget.count} application(s) typed one of: {mapTarget.samples.join(', ')}</p>
            <FormField label="Map to existing university">
              <select className={inputCls} value={mapChoice === '__new__' ? '' : mapChoice} onChange={e => setMapChoice(e.target.value)}>
                <option value="">Select a university…</option>
                {allUniversities.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </FormField>
            <div className="text-center text-xs text-gray-400">— or —</div>
            <FormField label="Add as a new custom university">
              <div className="flex gap-2">
                <input className={inputCls} value={newUniName} onChange={e => setNewUniName(e.target.value)} placeholder="Canonical name" />
                <AdminButton variant="ghost" onClick={() => setMapChoice('__new__')} className={mapChoice === '__new__' ? 'border-[#1655c3] text-[#1655c3]' : ''}>
                  <Plus size={14} />
                </AdminButton>
              </div>
            </FormField>
            <div className="flex gap-3 pt-2">
              <AdminButton variant="ghost" className="flex-1" onClick={() => setMapTarget(null)}>Cancel</AdminButton>
              <AdminButton variant="primary" className="flex-1" onClick={confirmMap} disabled={busy}>
                {busy ? 'Saving…' : 'Save mapping'}
              </AdminButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
