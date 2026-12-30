import { useEffect, useState } from 'react'
import { savePerformance, savePerformanceConfig, listenPerformanceConfig } from '../../firebase/ambassadorPerformance'
import { getPrivateProfile } from '../../firebase/ambassadorProfileStore'
import { sendAmbassadorPointsUpdateEmail } from '../../firebase/email'
import { useToast } from './Toast'

const input = 'mt-1 w-full min-h-[44px] rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm text-gray-800'
function Toggle({ label, checked, onChange, disabled }) {
  return <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm font-semibold">
    <span>{label}</span>
    <input type="checkbox" role="switch" className="h-5 w-5 accent-[#1655c3]" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
  </label>
}

function useGlobalMetrics() {
  const [config, setConfig] = useState(null)
  useEffect(() => listenPerformanceConfig(setConfig, () => setConfig({ showPoints: false, showRating: false })), [])
  return config
}

export default function AmbassadorPerformanceSettings({ row, canWrite }) {
  const toast = useToast()
  const config = useGlobalMetrics()
  const initial = () => ({ points: String(row.points ?? 0), rating: String(row.ranking ?? 0), showPoints: !!row.showPoints, showRating: !!row.showRating })
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  useEffect(() => setForm(initial()), [row.points, row.ranking, row.showPoints, row.showRating])
  const set = key => value => setForm(old => ({ ...old, [key]: value }))

  async function save() {
    setBusy(true)
    try {
      const saved = await savePerformance(row.id, form)
      toast.success('Performance settings saved.')
      if (saved.points !== Number(row.points || 0)) {
        const email = (await getPrivateProfile(row.id).catch(() => null))?.email || row.email
        if (email) sendAmbassadorPointsUpdateEmail({ name: row.name, email, points: saved.points }).catch(() => {})
      }
    } catch (e) { toast.error(e.message) }
    finally { setBusy(false) }
  }

  const disabled = !canWrite || busy
  return <section>
    <h4>Performance settings</h4>
    <div className="grid grid-cols-2 gap-3">
      <label className="text-xs font-bold">Total points<input className={input} type="number" min="0" step="1" value={form.points} disabled={disabled} onChange={e => set('points')(e.target.value)} /></label>
      <label className="text-xs font-bold">Rating (0–5)<input className={input} type="number" min="0" max="5" step="0.1" value={form.rating} disabled={disabled} onChange={e => set('rating')(e.target.value)} /></label>
    </div>
    <div className="my-2">
      <Toggle label="Show points on public profile" checked={form.showPoints} onChange={set('showPoints')} disabled={disabled} />
      <Toggle label="Show rating on public profile" checked={form.showRating} onChange={set('showRating')} disabled={disabled} />
    </div>
    {config && (form.showPoints && !config.showPoints || form.showRating && !config.showRating) &&
      <p className="ad-note">Still hidden: also turn this metric on for all ambassadors under Ambassadors → Settings.</p>}
    {canWrite && <button type="button" className="ad-outline min-h-[44px] w-full" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>}
  </section>
}

export function AmbassadorPublicMetricsSettings({ canWrite }) {
  const toast = useToast()
  const config = useGlobalMetrics()
  const save = async patch => {
    try { await savePerformanceConfig({ ...config, ...patch }) } catch (e) { toast.error(e.message) }
  }
  return <div className="glass-solid p-5">
    <h3 className="font-black text-[#1a1a1a] text-sm mb-1">Public performance display</h3>
    <p className="text-xs text-gray-500 mb-2">Applies to all ambassadors. A value appears only when it is on here and on for that ambassador.</p>
    <div className="max-w-sm">
      <Toggle label="Allow public points display" checked={!!config?.showPoints} disabled={!canWrite || !config} onChange={v => save({ showPoints: v })} />
      <Toggle label="Allow public performance ratings" checked={!!config?.showRating} disabled={!canWrite || !config} onChange={v => save({ showRating: v })} />
    </div>
  </div>
}
