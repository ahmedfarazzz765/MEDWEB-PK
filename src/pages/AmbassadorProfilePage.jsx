import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, MapPin, GraduationCap, BookOpen, CalendarDays, Star, Linkedin, Instagram, Facebook, MessageCircle } from 'lucide-react'
import { ambassadorsService } from '../firebase/services'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import { ProfileRing } from '../components/ShowcasePortrait'

// Returns 0 (no real rating yet) instead of defaulting to 1 star — see
// the same fix/comment in sections/Ambassadors.jsx.
function pointsToStars(points) {
  const p = Number(points) || 0
  if (p >= 15000) return 5
  if (p >= 10000) return 4
  if (p >= 5000)  return 3
  if (p >= 1000)  return 2
  if (p > 0)      return 1
  return 0
}

// Only rendered for platforms that actually have a value — empty/unset
// platforms are skipped entirely rather than shown greyed-out or broken.
const SOCIAL_PLATFORMS = [
  { key: 'linkedin',  Icon: Linkedin,      label: 'LinkedIn' },
  { key: 'instagram', Icon: Instagram,     label: 'Instagram' },
  { key: 'facebook',  Icon: Facebook,      label: 'Facebook' },
  { key: 'whatsapp',  Icon: MessageCircle, label: 'WhatsApp' },
]

// Same card shell as TeamMemberProfile (Executive/Advisory) in TeamListPage.jsx;
// the core-member-profile class also gives ProfileRing its larger size.
function ProfileCard({ children }) {
  return (
    <div className="font-poppins bg-[#f7f9fc] min-h-screen flex flex-col justify-between">
      <div>
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 pt-10 pb-16">
          <div className="max-w-3xl mx-auto">
            <Link to="/ambassadors" className="inline-flex items-center gap-2 text-sm font-semibold text-[#1655c3] mb-6"><ArrowLeft size={16} /> Back to ambassadors</Link>
            <article className="core-member-profile rounded-3xl border border-blue-100 bg-white overflow-hidden shadow-sm">
              <div className="h-3" style={{ background: 'linear-gradient(125deg,#64ac37 49%,#1655c3 49%)' }} />
              <div className="p-6 sm:p-10 text-center">{children}</div>
            </article>
          </div>
        </main>
      </div>
      <Footer />
    </div>
  )
}

export default function AmbassadorProfilePage() {
  const { id } = useParams()
  const [ambassador, setAmbassador] = useState(undefined) // undefined = loading, null = not found
  useEffect(() => {
    window.scrollTo(0, 0)
    setAmbassador(undefined)
    return ambassadorsService.listenOne(id, setAmbassador, () => setAmbassador(null))
  }, [id])

  if (ambassador === undefined) {
    return <ProfileCard><p className="py-10 text-gray-400">Loading ambassador profile…</p></ProfileCard>
  }

  if (!ambassador || ambassador.status !== 'Active') {
    return (
      <ProfileCard>
        <h1 className="text-2xl sm:text-3xl font-black text-[#0a1b3d] mb-3">Ambassador Not Found</h1>
        <p className="text-sm text-slate-600">This profile may have been removed or the link is incorrect.</p>
      </ProfileCard>
    )
  }

  // Ranking is now an explicit admin-set 1-5 value, distinct from Points;
  // pointsToStars only backfills the display for older records saved
  // before the Ranking field existed.
  const stars = ambassador.ranking || pointsToStars(ambassador.points)
  const filledSocials = SOCIAL_PLATFORMS.filter(p => ambassador.socialLinks?.[p.key])

  const details = [
    {label:'University', value:ambassador.university, Icon:GraduationCap, color:'#1655c3'},
    {label:'City', value:ambassador.city, Icon:MapPin, color:'#64ac37'},
    {label:'Degree program', value:ambassador.degreeProgram, Icon:BookOpen, color:'#1655c3'},
    {label:'Semester', value:ambassador.semester, Icon:CalendarDays, color:'#64ac37'},
  ].filter(item => item.value !== undefined && item.value !== null && item.value !== '')

  return (
    <ProfileCard>
      <ProfileRing key={ambassador.id} member={ambassador} />
      <h1 className="text-2xl sm:text-3xl font-black text-[#0a1b3d] break-words">{ambassador.name}</h1>
      <p className="mt-2 text-sm font-bold text-[#1655c3] break-words">{displayAppointmentRole(ambassador)}</p>
      <p className="mt-3 text-xs font-semibold inline-block rounded-full bg-green-50 px-3 py-1 text-green-800">Active Ambassador</p>
      {ambassador.ambCode && <p className="mt-3 text-xs font-mono text-slate-500 break-all">{ambassador.ambCode}</p>}
      {stars > 0 && (
        <div className="mt-4 flex justify-center gap-1" role="img" aria-label={stars + ' out of 5 stars'}>
          {[1, 2, 3, 4, 5].map(n => <Star key={n} size={17} className={n <= stars ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'} />)}
        </div>
      )}
      {ambassador.points > 0 && (
        <p className="mt-2 text-sm text-slate-600">
          <span className="font-black text-[#1655c3]">{Number(ambassador.points).toLocaleString()}</span> points
          {ambassador.students > 0 && <> · <span className="font-black text-[#64ac37]">{ambassador.students}</span> students referred</>}
        </p>
      )}
      {details.length > 0 && (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <h2 className="text-lg font-bold text-[#0a1b3d] mb-3">Academic profile</h2>
          <dl className="grid gap-3 grid-cols-1 sm:grid-cols-2">
            {details.map(({ label, value, Icon, color }) => (
              <div key={label} className="min-w-0 rounded-xl bg-[#f1f5f9] px-4 py-4">
                <Icon size={20} style={{ color }} className="mx-auto mb-2" />
                <dt className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">{label}</dt>
                <dd className="mt-1 text-sm font-bold text-[#0a1b3d] break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {filledSocials.length > 0 && (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {filledSocials.map(({ key, Icon, label }) => (
            <a key={key} href={ambassador.socialLinks[key]} target="_blank" rel="noopener noreferrer" aria-label={label}
              className="w-10 h-10 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center text-[#1655c3] hover:border-[#1655c3] transition-colors">
              <Icon size={18} />
            </a>
          ))}
        </div>
      )}
    </ProfileCard>
  )
}
