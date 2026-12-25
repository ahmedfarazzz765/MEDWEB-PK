import { useEffect, useState } from 'react'
import { listDrafts, syncAmbassadorDrafts, activateDraft } from '../../firebase/ambassadorDrafts'
import { makeAmbassadorCard } from '../../lib/ambassadorCard'
import { downloadAmbassadorLetter } from '../../lib/ambassadorLetterGenerator'
import { settingsService, ambApplicationsService } from '../../firebase/services'
import { sendAmbassadorLoginInviteEmail } from '../../firebase/email'
import { useConfirm } from '../components/ConfirmDialog'
const ranks = ['Head Ambassador', 'Regional Ambassador', 'Campus Ambassador', 'Male Head Ambassador', 'Female Head Ambassador', 'Ambassador']
export default function AdminAmbassadorDrafts({ canWrite }) {
  const [rows, setRows] = useState([]), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [selected, setSelected] = useState({})
  const confirm = useConfirm()
  const refresh = () => listDrafts().then(setRows).catch(e => setMessage(e.message))
  useEffect(() => { refresh() }, [])
  async function sync() {
    setBusy(true)
    try { const n = await syncAmbassadorDrafts(); setMessage(n + ' new drafts staged. No public profiles created.'); await refresh() }
    catch (e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function approve(row) {
    const rank = selected[row.id] || row.application?.roleTitle || 'Ambassador'
    if (!await confirm('Activate this ambassador, publish their profile, issue card and letter, and create a login invitation?')) return
    setBusy(true)
    try {
      const cfg = await settingsService.get()
      if (!cfg?.ambassadorLetter?.templateUrl) throw new Error('Configure the ambassador letterhead first.')
      if (!row.application.displayConsent) throw new Error('Public display consent is required before activation.')
      const card = await makeAmbassadorCard(row.application, rank, row.profileId)
      const result = await activateDraft(row.id, rank, card)
      setMessage('Profile activated. Copy the login invitation below; letter is available to download.')
      const link = window.location.origin + '/ambassador/invite/' + result.token
      sendAmbassadorLoginInviteEmail({ name: row.application.fullName, email: row.application.email, link })
        .then(r => { if (!r?.sent) setMessage('Profile activated. Email was not sent; copy and send the private login invite manually.') })
        .catch(() => setMessage('Profile activated. Email was not sent; copy and send the private login invite manually.'))
      await refresh()
      try { await downloadAmbassadorLetter(result.profile, cfg?.ambassadorLetter) }
      catch (e) { setMessage('Profile activated; letter download failed: ' + e.message + '. Retry from the ambassador profile or portal.') }
    } catch (e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function recordConsent(row) {
    if (!await confirm('Only confirm if you have obtained explicit permission from this applicant to publish their name and photo. Record consent?')) return
    setBusy(true)
    try { await ambApplicationsService.update(row.id, { displayConsent: true, displayConsentRecordedAt: new Date().toISOString() }); await refresh() }
    catch (e) { setMessage(e.message) } finally { setBusy(false) }
  }
  return <section className="glass-solid p-5 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-black text-lg">Ambassador approval drafts</h2><p className="text-xs text-gray-500">Private applications, grouped by their original category. Final approval publishes the profile.</p></div>{canWrite && <button className="bg-[#1655c3] text-white rounded-xl px-4 py-2 text-sm font-bold" disabled={busy} onClick={sync}>Sync applications into drafts</button>}</div>
    {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
    {!rows.length && <p className="text-sm text-gray-500">No drafts yet.</p>}
    {rows.sort((a,b) => String(a.application?.role || '').localeCompare(String(b.application?.role || ''))).map(row => <div key={row.id} className="border rounded-xl p-3 flex flex-wrap items-center gap-3">
      <div className="flex-1 min-w-[200px]"><strong>{row.application?.fullName || 'Application unavailable'}</strong><p className="text-xs text-gray-500">{row.application?.roleTitle} · {row.application?.universityName || row.application?.universityOther} · {row.application?.email}</p><p className="text-xs">{row.status}{row.application?.displayConsent !== true ? ' · Public display consent needed' : ''}</p></div>
      {row.status === 'Draft' && row.application && row.application.displayConsent !== true && canWrite && <button disabled={busy} className="border rounded-lg px-3 py-2 text-sm" onClick={() => recordConsent(row)}>Record consent obtained</button>}
      {row.status === 'Draft' && row.application && canWrite && <><select className="border rounded-lg p-2 text-sm" value={selected[row.id] || row.application.roleTitle || 'Ambassador'} onChange={e => setSelected(p => ({ ...p, [row.id]: e.target.value }))}>{[...new Set([row.application.roleTitle || 'Ambassador', ...ranks])].map(r => <option key={r}>{r}</option>)}</select><button className="bg-green-700 text-white px-3 py-2 rounded-lg text-sm" disabled={busy} onClick={() => approve(row)}>Final approve</button></>}
      {row.status === 'Active' && row.inviteToken && canWrite && <button className="border rounded-lg px-3 py-2 text-sm" onClick={async () => { try { await navigator.clipboard.writeText(window.location.origin + '/ambassador/invite/' + row.inviteToken); setMessage('Invitation copied. Share privately with the applicant.') } catch(e) { setMessage(e.message) } }}>Copy login invite</button>}
    </div>)}
  </section>
}
