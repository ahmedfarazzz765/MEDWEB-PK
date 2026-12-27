import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, MapPin, GraduationCap, BookOpen, CalendarDays, Star, Linkedin, Instagram, Facebook, MessageCircle } from 'lucide-react'
import { ambassadorsService } from '../firebase/services'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import CoverImage from '../components/CoverImage'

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

export default function AmbassadorProfilePage() {
  const { id } = useParams()
  const [ambassador, setAmbassador] = useState(undefined) // undefined = loading, null = not found
  useEffect(() => {
    window.scrollTo(0, 0)
    setAmbassador(undefined)
    return ambassadorsService.listenOne(id, setAmbassador, () => setAmbassador(null))
  }, [id])

  if (ambassador === undefined) {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-24 text-center text-gray-400">Loading ambassador profile…</div>
        <Footer />
      </div>
    )
  }

  if (!ambassador || ambassador.status !== 'Active') {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-24 text-center">
          <h1 className="text-2xl font-black text-[#1a1a1a] mb-3">Ambassador Not Found</h1>
          <p className="text-gray-500 mb-6">This profile may have been removed or the link is incorrect.</p>
          <Link to="/#ambassadors" className="inline-flex items-center gap-2 text-white font-semibold px-6 py-3 rounded-full bg-[#1655c3] hover:bg-[#123f8f] transition-colors">
            <ArrowLeft size={16} /> Back to Ambassadors
          </Link>
        </div>
        <Footer />
      </div>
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
    <div className="font-poppins bg-[#f7f9fc] min-h-screen">
      <Navbar />
      <main>
        <section className="relative overflow-hidden bg-[#0A1B3D] text-white">
          <div aria-hidden="true" className="absolute inset-0" style={{background:'linear-gradient(110deg,#0a1b3d 0%,#102d55 74%,#153f65 100%)'}} />
          <div aria-hidden="true" className="absolute inset-y-0 right-0 w-[48%] opacity-75 hidden sm:block" style={{background:'linear-gradient(125deg,transparent 0%,transparent 38%,#1655a0 38%,#1655a0 56%,#236d65 56%,#236d65 76%,#64ac37 76%,#367b34 100%)'}} />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-5 sm:pt-8">
            <div className="flex justify-end">
              <Link to="/ambassadors" className="inline-flex items-center gap-2 rounded-lg border border-[#c9a94e]/70 px-3 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><ArrowLeft size={16}/> Back to ambassadors</Link>
            </div>
            <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5 sm:gap-9 py-7 sm:py-10 lg:py-12">
              <div className="w-40 sm:w-48 lg:w-52 shrink-0 aspect-square rounded-full border-4 border-white bg-[#1655c3] overflow-hidden shadow-xl">
                {ambassador.imageUrl
                    ? <CoverImage src={ambassador.imageUrl} alt={ambassador.name} bias="center 35%" loading="eager" className="w-full h-full" />
                    : <div className="w-full h-full flex items-center justify-center text-5xl font-bold">{ambassador.name?.charAt(0)}</div>}
              </div>
              <div className="min-w-0 max-w-full text-center sm:text-left">
                <p className="flex items-center justify-center sm:justify-start gap-3 text-xs sm:text-sm font-semibold text-white/85 mb-3"><span className="w-8 h-0.5 bg-[#c9a94e]" /> Ambassador profile</p>
                <h1 className="font-black text-3xl sm:text-5xl lg:text-6xl leading-[1.13] break-words">{ambassador.name}</h1>
                <div className="flex items-center justify-center sm:justify-start gap-x-4 gap-y-2 flex-wrap mt-4">
                  <span className="inline-flex items-center rounded-lg bg-[#397B26] border border-[#64ac37] px-3 py-1.5 text-sm sm:text-base font-bold max-w-full break-words">{displayAppointmentRole(ambassador)}</span>
                  <span className="inline-flex items-center gap-2 text-sm font-semibold"><span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[#83d64e]"/>Active</span>
                </div>
                {ambassador.ambCode && <p className="text-xs sm:text-sm tracking-wide mt-4 text-white/80 break-all">{ambassador.ambCode}</p>}
                {(stars > 0 || ambassador.points > 0) && <div className="flex flex-wrap justify-center sm:justify-start items-center gap-3 mt-4 text-xs text-white/80">
                  {stars > 0 && <span className="flex gap-1" aria-label={stars+' out of 5 stars'}>{[1,2,3,4,5].map(n=><Star key={n} size={15} className={n<=stars?'fill-[#e5bd56] text-[#e5bd56]':'text-white/35'}/>)}</span>}
                  {ambassador.points > 0 && <span>{Number(ambassador.points).toLocaleString()} points{ambassador.students > 0 ? ' · '+ambassador.students+' students referred':''}</span>}
                </div>}
                {filledSocials.length>0 && <div className="flex flex-wrap gap-2 justify-center sm:justify-start mt-4">{filledSocials.map(({key,Icon,label})=><a key={key} href={ambassador.socialLinks[key]} target="_blank" rel="noopener noreferrer" aria-label={label} className="w-9 h-9 rounded-lg border border-white/25 flex items-center justify-center text-white hover:bg-white/15"><Icon size={17}/></a>)}</div>}
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-7 sm:py-10">
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
            <h2 className="flex items-center gap-3 text-lg sm:text-xl font-bold text-[#0A1B3D] mb-5"><GraduationCap className="text-[#1655c3] shrink-0" size={24}/>Academic profile<span aria-hidden="true" className="h-px bg-[#c9a94e] flex-1 min-w-3"/></h2>
            <dl className="grid gap-3 grid-cols-1 sm:grid-cols-2">
              {details.map(({label,value,Icon,color})=><div key={label} className="flex items-start gap-3 min-w-0 bg-[#f1f5f9] rounded-xl px-4 py-4">
                <Icon size={21} style={{color}} className="shrink-0 mt-1"/>
                <div className="min-w-0"><dt className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">{label}</dt><dd className="text-sm sm:text-base font-bold text-[#0A1B3D] mt-1 break-words">{value}</dd></div>
              </div>)}
            </dl>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
