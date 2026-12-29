import { useEffect, useState } from 'react'
import { coursesService } from '../firebase/services'
import { referralPartners } from '../firebase/referralPartners'
import { referralAmount, summarizeCredits } from '../lib/courseReferrals'
export default function CourseReferralPanel({ partner, kind = 'ambassador', preview = false, mode = '' }) {
  const [courses, setCourses] = useState([]), [credits, setCredits] = useState([]), [message, setMessage] = useState(''), [loading, setLoading] = useState(true)
  useEffect(() => {
    let live = true
    if (!partner?.authUid) { setCourses([]); setCredits([]); setLoading(false); return }
    setCourses([]); setCredits([]); setLoading(true); setMessage('')
    const load = () => Promise.all([coursesService.getActive(), referralPartners.credits(partner.authUid)]).then(([c,r]) => { if (live) { setCourses(c); setCredits(r.filter(x => x.partnerKind === kind && x.partnerId === partner.id)); setLoading(false) } }).catch(e => { if (live) { setMessage(e.message); setLoading(false) } })
    load()
    const interval = setInterval(load, 60000)
    return () => { live = false; clearInterval(interval) }
  }, [partner?.authUid, partner?.id, kind])
  const total = summarizeCredits(credits)
  const available = courses.filter(c => referralAmount(c,kind,partner.id) !== null)
  const visible = kind === 'ambassador' ? courses : courses.filter(c => (c.referralCollaboratorIds || []).includes(partner.id))
  const ids = new Set(mode==='referral-link'?available.map(c=>c.id):[...visible.map(c => c.id), ...credits.map(c => c.courseId)])
  return <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
    <div><h2 className="text-xl font-black text-[#0A1B3D]">Course Referrals</h2><p className="text-sm text-gray-500">Only admin-confirmed enrollments count. Earnings are not payment receipts.</p></div>
    <div className="grid grid-cols-2 gap-3"><div className="bg-blue-50 p-4 rounded-xl"><p className="text-xs text-gray-600">Confirmed enrollments</p><strong className="text-xl">{loading||message&&credits.length===0?'—':total.count}</strong></div><div className="bg-green-50 p-4 rounded-xl"><p className="text-xs text-gray-600">Earned commission</p><strong className="text-xl">{loading||message&&credits.length===0?'—':'PKR '+total.amount.toLocaleString()}</strong></div></div>
    {!partner?.authUid && <p className="text-sm text-gray-500">Account activation is pending; referrals are not available yet.</p>}
    {loading && <p className="text-sm text-gray-500">Loading courses…</p>}
    {!loading && partner?.authUid && !ids.size && <p className="text-sm text-gray-500">No referral-enabled courses yet.</p>}
    {message && <p role="status" className="text-sm text-gray-600">{message}</p>}
    {[...ids].map(id => {
      const c = available.find(x => x.id === id), course = visible.find(x => x.id === id), own = credits.filter(x => x.courseId === id), stats = summarizeCredits(own)
      const url = c ? window.location.origin + '/courses/' + encodeURIComponent(c.slug || c.id) + '?ref=' + encodeURIComponent((kind === 'ambassador' ? 'A.' : 'C.') + partner.id) : ''
      return <div key={id} className="border rounded-xl p-4 space-y-2"><div className="flex flex-wrap justify-between gap-2"><strong>{course?.title || own[0]?.courseTitle || 'Past course'}</strong>{c && <span className="text-sm text-green-700">PKR {referralAmount(c,kind,partner.id)} per confirmed enrollment</span>}</div><p className="text-sm text-gray-600">{stats.count} confirmed · PKR {stats.amount.toLocaleString()} earned</p>{!url && course && <p className="text-xs text-gray-500">Referral programme not enabled for this course. <a className="text-blue-700" href={'/courses/' + encodeURIComponent(course.slug || course.id)}>View course</a></p>}{url && mode!=='referrals' && <div className="flex flex-wrap gap-2 items-center"><input readOnly value={url} aria-label="Referral link" className="flex-1 min-w-0 border rounded-lg p-2 text-xs"/><button disabled={preview} className="disabled:opacity-50 bg-[#1655c3] text-white px-3 py-2 rounded-lg text-sm" onClick={async () => {try {await navigator.clipboard.writeText(url);setMessage('Referral link copied.')}catch(e){setMessage(e.message)}}}>Copy link</button>{!preview && <a target="_blank" rel="noreferrer" href={'https://wa.me/?text=' + encodeURIComponent('Register for ' + c.title + ': ' + url)} className="text-green-700 font-bold text-sm">Share on WhatsApp</a>}</div>}</div>
    })}
  </section>
}
