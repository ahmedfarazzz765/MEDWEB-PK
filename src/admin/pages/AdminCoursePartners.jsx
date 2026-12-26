import { useState } from 'react'
import { referralPartners } from '../../firebase/referralPartners'
import { collaboratorCampaignLink, collaboratorCampaignMessage } from '../../lib/courseReferrals'

export default function AdminCoursePartners({ partners, courses = [], refresh, canWrite }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function create(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await referralPartners.create(name, email)
      setMessage('Collaborator created. Assign them to a paid course to get their campaign link.')
      setName('')
      setEmail('')
      await refresh()
    } catch (e) {
      setMessage(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function copy(value, success) {
    try {
      await navigator.clipboard.writeText(value)
      setMessage(success)
    } catch {
      setMessage('Clipboard access failed. Select and copy the campaign link manually.')
    }
  }

  return (
    <section className="glass-solid p-5 space-y-4">
      <h2 className="text-lg font-black">Course collaborators</h2>
      <p className="text-sm text-gray-500">Assign a collaborator to a paid course and enable its collaborator referral amount to get their unique public campaign link. Login invitations are separate and private.</p>
      {canWrite && (
        <form onSubmit={create} className="flex gap-2 flex-wrap">
          <input required placeholder="Collaborator name" value={name} onChange={e => setName(e.target.value)} className="border rounded-lg p-2" />
          <input required type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className="border rounded-lg p-2" />
          <button disabled={busy} className="bg-[#1655c3] rounded-lg text-white px-4 py-2">Create collaborator</button>
        </form>
      )}
      {message && <p role="status" className="text-sm">{message}</p>}
      {partners.map(p => {
        const assigned = courses.filter(c => Array.isArray(c.referralCollaboratorIds) && c.referralCollaboratorIds.includes(p.id))
        return (
          <div key={p.id} className="border rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1">
                <strong>{p.name}</strong>
                <p className="text-xs text-gray-500">{p.email} · {p.authUid ? 'Account linked' : 'Awaiting activation'}</p>
              </div>
              {canWrite && !p.authUid && p.inviteToken && (
                <button type="button" className="border rounded-lg px-3 py-2 text-xs" onClick={() => copy(window.location.origin + '/collaborator/invite/' + p.inviteToken, 'Private login invitation copied. Share only with this collaborator.')}>Copy private login invite</button>
              )}
            </div>
            {p.status !== 'Active' && <p className="text-xs text-gray-500">Collaborator is inactive. Campaign links are disabled.</p>}
            {p.status === 'Active' && !assigned.length && <p className="text-sm text-gray-500">No assigned courses. Edit a paid course and select this collaborator under the referral programme.</p>}
            {p.status === 'Active' && !p.authUid && assigned.length > 0 && <p className="text-xs text-amber-800 bg-amber-50 rounded-lg p-2">Account activation is pending. You can share the campaign link now, but the collaborator must activate before enrollment approval for commission to be credited.</p>}
            {assigned.map(c => {
              const url = collaboratorCampaignLink(c, p)
              const campaignMessage = url ? collaboratorCampaignMessage(c, p, url) : ''
              return (
                <div key={c.id} className="rounded-lg bg-slate-50 p-3 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="text-sm">{c.title}</strong>
                    {url && <span className="text-xs text-green-700">PKR {Number(c.collaboratorReferralAmount).toLocaleString()} / confirmed enrollment</span>}
                  </div>
                  {url ? (
                    <>
                      <label className="block text-xs font-semibold text-gray-600">Public campaign link
                        <input readOnly value={url} onFocus={e => e.target.select()} className="mt-1 block w-full border rounded-lg p-2 text-xs bg-white" />
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <button type="button" className="bg-[#1655c3] text-white rounded-lg px-3 py-2 text-sm" onClick={() => copy(url, 'Campaign link copied.')}>Copy link</button>
                        <button type="button" className="border rounded-lg px-3 py-2 text-sm" onClick={() => copy(campaignMessage, 'Personalized campaign message copied.')}>Copy campaign message</button>
                        <a className="text-sm font-semibold text-green-700 px-2 py-2" href={'https://wa.me/?text=' + encodeURIComponent(campaignMessage)} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
                      </div>
                    </>
                  ) : <p className="text-xs text-gray-500">Campaign link not available. Course must be active, paid and have a valid collaborator referral amount (0 is allowed).</p>}
                </div>
              )
            })}
          </div>
        )
      })}
    </section>
  )
}
