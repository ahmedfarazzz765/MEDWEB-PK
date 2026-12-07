import { useEffect, useState } from 'react'
import { Vote, Save, CheckCircle, ImageOff, Upload, X, Image as ImageIcon } from 'lucide-react'
import FormField, { inputCls } from '../components/FormField'
import AdminButton from '../components/AdminButton'
import useAdminPermissions from '../hooks/useAdminPermissions'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import { ambConfigService, ambBallotService, activityLogService } from '../../firebase/services'
import { resizeImageToDataUrl } from '../../lib/imageResize'
import { AMB_ROLES } from '../../constants/ambassadorForms'

// docs/ambassador-spec.md, "Admin panel" #4 — all `ambConfig/election`
// fields (applications/voting window, the 3 WhatsApp groups, results
// toggle, electionId) plus the "Clear non-winner ballot photos" action.
// `roleThumbs` isn't in the spec text itself but lives on the same doc —
// one 16:9 landing-page thumbnail (data URL, same no-Storage approach as
// the applicant photo upload) per role key A–G.
const emptyConfig = () => ({
  applicationsOpen: '', applicationsClose: '', votingStart: '', votingEnd: '',
  whatsappGroups: [{ label: '', link: '' }, { label: '', link: '' }, { label: '', link: '' }],
  resultsPublished: false, electionId: '', roleThumbs: {},
})

// `datetime-local` inputs need "YYYY-MM-DDTHH:mm"; config stores plain ISO
// strings (parsed with `new Date(...)` by the public pages), so round-trip
// through Date here rather than assuming either side's exact string shape.
function toLocalInput(v) {
  if (!v) return ''
  const d = new Date(v)
  if (isNaN(d.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function AdminAmbElectionSettings() {
  const { canWrite } = useAdminPermissions()
  const toast = useToast()
  const confirmDialog = useConfirm()

  const [config, setConfig] = useState(emptyConfig())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [thumbBusy, setThumbBusy] = useState({})
  const [thumbError, setThumbError] = useState({})

  useEffect(() => {
    ambConfigService.get().then(cfg => {
      if (cfg) {
        setConfig({
          ...emptyConfig(),
          ...cfg,
          applicationsOpen: toLocalInput(cfg.applicationsOpen),
          applicationsClose: toLocalInput(cfg.applicationsClose),
          votingStart: toLocalInput(cfg.votingStart),
          votingEnd: toLocalInput(cfg.votingEnd),
          whatsappGroups: (cfg.whatsappGroups && cfg.whatsappGroups.length === 3) ? cfg.whatsappGroups : emptyConfig().whatsappGroups,
          roleThumbs: cfg.roleThumbs || {},
        })
      }
    }).finally(() => setLoading(false))
  }, [])

  const setField = (k, v) => setConfig(prev => ({ ...prev, [k]: v }))
  const setGroupField = (i, k, v) => setConfig(prev => {
    const groups = [...prev.whatsappGroups]
    groups[i] = { ...groups[i], [k]: v }
    return { ...prev, whatsappGroups: groups }
  })

  async function handleThumbFile(roleKey, file) {
    setThumbError(prev => ({ ...prev, [roleKey]: '' }))
    setThumbBusy(prev => ({ ...prev, [roleKey]: true }))
    try {
      // 16:9 landing-page card thumbnails — bigger than the 512px
      // applicant-photo default, since these are shown full-width on the
      // card, but still a plain data URL (Spark plan, no Storage).
      const dataUrl = await resizeImageToDataUrl(file, { maxDim: 800, quality: 0.82, maxBytes: 300 * 1024 })
      setConfig(prev => ({ ...prev, roleThumbs: { ...prev.roleThumbs, [roleKey]: dataUrl } }))
    } catch (e) {
      setThumbError(prev => ({ ...prev, [roleKey]: e?.message || 'Could not process that image.' }))
    } finally {
      setThumbBusy(prev => ({ ...prev, [roleKey]: false }))
    }
  }

  function removeThumb(roleKey) {
    setConfig(prev => {
      const roleThumbs = { ...prev.roleThumbs }
      delete roleThumbs[roleKey]
      return { ...prev, roleThumbs }
    })
  }

  const handleSave = async () => {
    setSaving(true); setSaved(false)
    try {
      await ambConfigService.set({
        ...config,
        applicationsOpen: config.applicationsOpen ? new Date(config.applicationsOpen).toISOString() : '',
        applicationsClose: config.applicationsClose ? new Date(config.applicationsClose).toISOString() : '',
        votingStart: config.votingStart ? new Date(config.votingStart).toISOString() : '',
        votingEnd: config.votingEnd ? new Date(config.votingEnd).toISOString() : '',
      })
      activityLogService.log('amb_election_settings_saved', {})
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (e) {
      toast.error('Failed to save: ' + e.message)
    } finally { setSaving(false) }
  }

  const handleClearPhotos = async () => {
    if (!await confirmDialog('Clear ballot photos for every non-winner candidate? This cannot be undone — do this only after results are finalized.')) return
    setClearing(true)
    try {
      const n = await ambBallotService.clearNonWinnerPhotos()
      activityLogService.log('amb_ballot_photos_cleared', { count: n })
      toast.success(`Cleared ${n} photo(s).`)
    } catch (e) {
      toast.error('Error: ' + e.message)
    } finally { setClearing(false) }
  }

  if (loading) return <div className="p-6 text-gray-400">Loading election settings…</div>

  return (
    <div className="p-4 sm:p-6 max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white bg-[#1655c3]"><Vote size={20} /></div>
        <div>
          <h1 className="text-xl font-black text-[#1a1a1a]">Election Settings</h1>
          <p className="text-sm text-gray-500">Applications/voting windows, WhatsApp groups, results — all dates are admin-configurable.</p>
        </div>
      </div>

      <div className="glass-solid p-5 sm:p-6 space-y-5">
        <FormField label="Election ID">
          <input className={inputCls} value={config.electionId} onChange={e => setField('electionId', e.target.value)} placeholder="e.g. 2027-s1" />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Applications open">
            <input type="datetime-local" className={inputCls} value={config.applicationsOpen} onChange={e => setField('applicationsOpen', e.target.value)} />
          </FormField>
          <FormField label="Applications close">
            <input type="datetime-local" className={inputCls} value={config.applicationsClose} onChange={e => setField('applicationsClose', e.target.value)} />
          </FormField>
          <FormField label="Voting start">
            <input type="datetime-local" className={inputCls} value={config.votingStart} onChange={e => setField('votingStart', e.target.value)} />
          </FormField>
          <FormField label="Voting end">
            <input type="datetime-local" className={inputCls} value={config.votingEnd} onChange={e => setField('votingEnd', e.target.value)} />
          </FormField>
        </div>

        <FormField label="WhatsApp groups (exactly 3)">
          <div className="space-y-2">
            {config.whatsappGroups.map((g, i) => (
              <div key={i} className="grid grid-cols-2 gap-2">
                <input className={inputCls} value={g.label} onChange={e => setGroupField(i, 'label', e.target.value)} placeholder={`Group ${i + 1} label`} />
                <input className={inputCls} value={g.link} onChange={e => setGroupField(i, 'link', e.target.value)} placeholder="https://chat.whatsapp.com/..." />
              </div>
            ))}
          </div>
        </FormField>

        <FormField label="Landing page thumbnails (A–G)">
          <p className="text-xs text-gray-400 mb-2 -mt-1">16:9 image shown on each role card at /ambassador. Leave empty for a brand-gradient placeholder.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AMB_ROLES.map(role => {
              const src = config.roleThumbs?.[role.key]
              const busy = !!thumbBusy[role.key]
              return (
                <div key={role.key} className="border border-gray-200 rounded-xl p-3 flex items-center gap-3">
                  <div className="w-24 h-14 rounded-lg overflow-hidden shrink-0 bg-amb-navy flex items-center justify-center">
                    {src
                      ? <img src={src} alt={role.title} className="w-full h-full object-cover" />
                      : <ImageIcon size={18} className="text-white/50" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-gray-700 truncate">Form {role.key} — {role.title}</p>
                    {thumbError[role.key] && <p className="text-[11px] text-red-500">{thumbError[role.key]}</p>}
                    <div className="flex items-center gap-2 mt-1.5">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amb-navy bg-amb-gold/15 border border-amb-gold/40 rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-amb-gold/25 transition-colors">
                        <Upload size={12} /> {busy ? 'Processing…' : src ? 'Replace' : 'Upload'}
                        <input
                          type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy}
                          onChange={e => e.target.files?.[0] && handleThumbFile(role.key, e.target.files[0])}
                        />
                      </label>
                      {src && (
                        <button type="button" onClick={() => removeThumb(role.key)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-500 hover:text-red-600">
                          <X size={12} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </FormField>

        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input type="checkbox" checked={!!config.resultsPublished} onChange={e => setField('resultsPublished', e.target.checked)} className="w-4 h-4 accent-[#1655c3]" />
          <span className="text-sm font-semibold text-gray-700">Results published (shows winners on the public results page)</span>
        </label>

        {canWrite && (
          <AdminButton variant={saved ? 'success' : 'primary'} className="w-full" onClick={handleSave} disabled={saving}>
            {saved ? <><CheckCircle size={16} className="mr-2" /> Saved!</> : <><Save size={16} className="mr-2" /> {saving ? 'Saving…' : 'Save Settings'}</>}
          </AdminButton>
        )}
      </div>

      <div className="glass-solid p-5 sm:p-6 mt-5">
        <h3 className="font-bold text-[#1a1a1a] mb-1">Clear non-winner ballot photos</h3>
        <p className="text-xs text-gray-500 mb-3">
          After results are finalized, blank the `photo` field on every ballot doc that isn't a winner. Winners' photos are left untouched.
        </p>
        {canWrite && (
          <AdminButton variant="danger" onClick={handleClearPhotos} disabled={clearing}>
            <ImageOff size={14} className="mr-1.5" /> {clearing ? 'Clearing…' : 'Clear non-winner ballot photos'}
          </AdminButton>
        )}
      </div>
    </div>
  )
}
