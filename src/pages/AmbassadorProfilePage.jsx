import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, MapPin, GraduationCap, BookOpen, CalendarDays, Star, BarChart3, Linkedin, Instagram, Facebook, MessageCircle } from 'lucide-react'
import { ambassadorsService } from '../firebase/services'
import { listenPublicPoints, listenPublicRating } from '../firebase/ambassadorPerformance'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import logo from '../assets/ambassadorWatermark'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import CoverImage from '../components/CoverImage'
import './ambassadorProfile.css'

// Only rendered for platforms that actually have a value — empty/unset
// platforms are skipped entirely rather than shown greyed-out or broken.
const SOCIAL_PLATFORMS = [
  { key: 'linkedin',  Icon: Linkedin,      label: 'LinkedIn' },
  { key: 'instagram', Icon: Instagram,     label: 'Instagram' },
  { key: 'facebook',  Icon: Facebook,      label: 'Facebook' },
  { key: 'whatsapp',  Icon: MessageCircle, label: 'WhatsApp' },
]

// [left %, top %, size px, rotation deg]
const PAGE_MARKS = [[-4, 40, 190, -24], [40, 46, 110, 18], [82, 40, 130, -14], [58, 76, 120, 26], [3, 82, 100, 14], [88, 84, 170, -30]]

function ProfileShell({ children }) {
  return (
    <div className="font-poppins bg-[#f7f9fc] min-h-screen flex flex-col justify-between">
      <div>
        <Navbar />
        <main className="max-w-5xl mx-auto px-3 sm:px-4 pt-8 pb-14">
          <Link to="/ambassadors" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#1655c3] mb-3"><ArrowLeft size={16} /> Back to ambassadors</Link>
          <article className="ap-card">
            <div className="ap-accent" />
            <div className="ap-body">{children}</div>
          </article>
        </main>
      </div>
      <Footer />
    </div>
  )
}

function SectionTitle({ children }) {
  return (
    <div className="relative border-b-2 border-slate-200 pb-3 mb-2">
      <h2 className="text-xl sm:text-2xl font-black text-[#0a1b3d]">{children}</h2>
      <span aria-hidden="true" className="absolute left-0 -bottom-[3px] h-1 w-12 rounded-full bg-[#64ac37]" />
    </div>
  )
}

function Stars({ rating }) {
  const row = filled => [1, 2, 3, 4, 5].map(n => <Star key={n} size={18} className={'shrink-0 ' + (filled ? 'fill-[#64ac37] text-[#64ac37]' : 'fill-slate-200 text-slate-200')} />)
  return (
    <span className="relative inline-flex" role="img" aria-label={rating + ' out of 5 stars'}>
      <span className="flex">{row(false)}</span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden" style={{ width: (rating / 5) * 100 + '%' }}>{row(true)}</span>
    </span>
  )
}

export default function AmbassadorProfilePage() {
  const { id } = useParams()
  const [ambassador, setAmbassador] = useState(undefined) // undefined = loading, null = not found
  const [points, setPoints] = useState(null) // null = not publicly shown
  const [rating, setRating] = useState(null)

  useEffect(() => {
    window.scrollTo(0, 0)
    setAmbassador(undefined); setPoints(null); setRating(null)
    const stop = [
      ambassadorsService.listenOne(id, setAmbassador, () => setAmbassador(null)),
      listenPublicPoints(id, setPoints),
      listenPublicRating(id, setRating),
    ]
    return () => stop.forEach(unsubscribe => unsubscribe())
  }, [id])

  if (ambassador === undefined) {
    return <ProfileShell><p className="py-16 text-center text-gray-400">Loading ambassador profile…</p></ProfileShell>
  }

  if (!ambassador || ambassador.status !== 'Active') {
    return (
      <ProfileShell>
        <div className="py-12 text-center">
          <h1 className="text-2xl font-black text-[#0a1b3d] mb-3">Ambassador Not Found</h1>
          <p className="text-sm text-slate-600">This profile may have been removed or the link is incorrect.</p>
        </div>
      </ProfileShell>
    )
  }

  const socials = SOCIAL_PLATFORMS.filter(p => ambassador.socialLinks?.[p.key])
  const details = [
    { label: 'University', value: ambassador.university, Icon: GraduationCap, color: '#1655c3' },
    { label: 'City', value: ambassador.city, Icon: MapPin, color: '#64ac37' },
    { label: 'Degree program', value: ambassador.degreeProgram, Icon: BookOpen, color: '#1655c3' },
    { label: 'Semester', value: ambassador.semester, Icon: CalendarDays, color: '#64ac37' },
  ].filter(item => String(item.value ?? '').trim())
  const hasPoints = typeof points === 'number', hasRating = typeof rating === 'number'
  const showPerformance = hasPoints || hasRating

  return (
    <ProfileShell>
      {PAGE_MARKS.map(([left, top, size, rotate], i) => (
        <img key={i} src={logo} alt="" aria-hidden="true" className="ap-mark" decoding="async"
          style={{ left: left + '%', top: top + '%', width: size, height: size, transform: 'rotate(' + rotate + 'deg)' }} />
      ))}

      <header className="ap-banner">
        {/* Diagonal brand stripes sit in the middle of the banner; both sides stay white. */}
        <svg aria-hidden="true" className="ap-stripes ap-stripes-wide" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="47,100 53,100 69,0 63,0" fill="#1655c3" />
          <polygon points="54,100 58.5,100 74.5,0 70,0" fill="#64ac37" />
        </svg>
        <svg aria-hidden="true" className="ap-stripes ap-stripes-narrow" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="30,100 47,100 67,0 50,0" fill="#1655c3" />
          <polygon points="50,100 61,100 81,0 70,0" fill="#64ac37" />
        </svg>
        <img src={logo} alt="" aria-hidden="true" className="ap-logo" decoding="async" />

        <div className="ap-identity">
          <div className="ap-ring">
            <div>
              {ambassador.imageUrl
                ? <CoverImage src={ambassador.imageUrl} alt={ambassador.name} bias="center 30%" loading="eager" className="w-full h-full" />
                : <span>{ambassador.name?.charAt(0)}</span>}
            </div>
          </div>
          <div className="min-w-0 max-w-full">
            <h1 className="text-3xl xl:text-4xl font-black leading-tight text-[#0a1b3d] break-words">{ambassador.name}</h1>
            <p className="mt-2 inline-block border-l-4 border-[#64ac37] pl-3 text-lg font-bold text-[#1655c3] break-words">{displayAppointmentRole(ambassador)}</p>
            <div className="mt-2"><span className="inline-block rounded-full bg-[#eaf7e3] px-4 py-1.5 text-sm font-bold text-[#2f6b1c]">Active Ambassador</span></div>
            {ambassador.ambCode && <p className="mt-3 text-xs tracking-wide text-slate-500 break-all">{ambassador.ambCode}</p>}
          </div>
        </div>
      </header>

      <div className={'grid gap-8 px-2 sm:px-5 pt-7 ' + (showPerformance ? 'md:grid-cols-[1.15fr_1fr]' : '')}>
        <section className="min-w-0">
          <SectionTitle>Academic profile</SectionTitle>
          <dl className={'grid grid-cols-1 min-[400px]:grid-cols-2 gap-x-4 ' + (showPerformance ? '' : 'lg:grid-cols-4')}>
            {details.map(({ label, value, Icon, color }) => (
              <div key={label} className="flex min-w-0 items-start gap-3 border-b border-slate-100 py-4">
                <Icon size={26} style={{ color }} className="shrink-0" />
                <div className="min-w-0">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
                  <dd className="mt-1 text-base font-bold text-[#0a1b3d] break-words">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        {showPerformance && (
          <section className="min-w-0 md:border-l md:border-slate-200 md:pl-8">
            <SectionTitle>Performance</SectionTitle>
            {hasPoints && (
              <div className="flex items-center gap-3 border-b border-slate-100 py-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#1655c3]"><BarChart3 size={24} /></span>
                <span className="flex-1 text-sm font-bold text-slate-600">Points</span>
                <span className="text-3xl font-black text-[#1655c3] break-all">{points.toLocaleString()}</span>
              </div>
            )}
            {hasRating && (
              <div className="flex flex-wrap items-center gap-3 py-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-green-50 text-[#64ac37]"><Star size={24} /></span>
                <span className="flex-1 text-sm font-bold text-slate-600">Performance Rating</span>
                <span className="ml-auto text-right">
                  <span className="block text-3xl font-black text-[#1655c3]">{rating} / 5</span>
                  <Stars rating={rating} />
                </span>
              </div>
            )}
          </section>
        )}
      </div>

      {socials.length > 0 && (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {socials.map(({ key, Icon, label }) => (
            <a key={key} href={ambassador.socialLinks[key]} target="_blank" rel="noopener noreferrer" aria-label={label}
              className="grid h-11 w-11 place-items-center rounded-full border border-slate-200 bg-white text-[#1655c3] hover:border-[#1655c3]">
              <Icon size={18} />
            </a>
          ))}
        </div>
      )}

      <p className="mt-6 mb-2 flex items-center justify-center gap-3 text-sm font-semibold italic text-slate-500">
        <span aria-hidden="true" className="h-0.5 w-8 bg-[#64ac37]" />Connecting Medical Minds<span aria-hidden="true" className="h-0.5 w-8 bg-[#64ac37]" />
      </p>
    </ProfileShell>
  )
}
