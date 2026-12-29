import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowRight, Trophy, Users, Star } from 'lucide-react'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import { splitStudentProfiles } from '../lib/teamShowcase'
import { useSiteData } from '../hooks/useSiteData'
import { ambassadorsService } from '../firebase/services'
import SectionHeading from '../components/SectionHeading'
import AmbassadorShowcase, { AmbassadorDivider, AmbassadorWatermarks } from './AmbassadorShowcase'
import CardRowSkeleton from '../components/CardRowSkeleton'
import Skeleton from '../components/Skeleton'
import CoverImage from '../components/CoverImage'

// Returns 0 (no real rating yet) instead of defaulting to 1 star for an
// ambassador with no ranking and no points — the old fallback showed a
// fabricated "1 star" for literally everyone until they'd earned enough
// points to cross the first real threshold, which reads as a real (if
// low) rating rather than "not rated yet".
function pointsToStars(points) {
  const p = Number(points) || 0
  if (p >= 15000) return 5
  if (p >= 10000) return 4
  if (p >= 5000)  return 3
  if (p >= 1000)  return 2
  if (p > 0)      return 1
  return 0
}

function StarRating({ count }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} size={14} className={n <= count ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'} />
      ))}
    </div>
  )
}

export function AmbassadorCard({ a }) {
  const navigate = useNavigate()
  const [imgError, setImgError] = useState(false)
  const [photo,setPhoto]=useState(a.imageUrl||'')
  useEffect(()=>{setPhoto(a.imageUrl||'');return ambassadorsService.listenOne(a.id,p=>{if(p)setPhoto(p.imageUrl||'')},()=>{})},[a.id,a.imageUrl])
  useEffect(()=>setImgError(false),[photo])
  const showImage = photo && !imgError
  const stars = a.ranking || pointsToStars(a.points)
  return (
    <div className="bg-white rounded-2xl border border-[#1655c3]/20 shadow-sm hover:shadow-lg transition-all duration-300 p-5 pb-5 flex flex-col items-center text-center h-full relative overflow-hidden">
      <div aria-hidden="true" className="absolute top-0 inset-x-0 h-24" style={{background:"linear-gradient(125deg,#0A1B3D 0%,#0A1B3D 42%,#1655c3 42%,#1655c3 72%,#fff 72%,#fff 74%,#64ac37 74%)"}} />
      <div className="relative">
      {showImage
        ? <CoverImage src={photo} bias="center 25%" className="w-24 h-24 rounded-full ring-4 ring-white shadow-md border-2 border-[#1655c3]" alt={a.name} onError={() => setImgError(true)} />
        : <div className="w-24 h-24 rounded-full bg-[#1655c3] flex items-center justify-center text-white font-bold text-2xl ring-4 ring-white shadow-md border-2 border-[#1655c3]">{a.name?.charAt(0)}</div>
      }
      </div>
      <h3 className="mt-4 text-base font-bold text-[#0A1B3D]">{a.name}</h3>
      <p className="text-xs font-semibold text-[#1655c3] mt-1">{displayAppointmentRole(a)}</p>{a.university&&<p className="text-xs text-gray-500 mt-0.5">{a.university}</p>}
      {stars > 0 && (
        <div className="mt-3">
          <StarRating count={stars} />
        </div>
      )}
      {a.points > 0 && (
        <div className="mt-2 text-sm font-black text-[#1655c3]">
          {Number(a.points).toLocaleString()} <span className="text-xs font-semibold text-gray-400">pts</span>
        </div>
      )}
      <div className="h-4 flex-1" />
      <button
        onClick={() => navigate(`/ambassadors/${a.id}`)}
        className="mt-auto w-full text-xs font-semibold py-2.5 rounded-xl bg-[#0A1B3D] text-white hover:bg-[#1655c3] transition-colors"
      >
        View Profile
      </button>
    </div>
  )
}

export default function Ambassadors() {
  const navigate = useNavigate()
  const [applyEnabled, setApplyEnabled] = useState(true)
  const [applyFormId, setApplyFormId] = useState('')
  const [applyLink, setApplyLink] = useState('')
  const [heading1, setHeading1] = useState('Ambassadors &')
  const [heading2, setHeading2] = useState('Student Community')
  const [subtitle, setSubtitle] = useState('Join our growing network of student leaders representing MEDWEB across Pakistan.')

  const { site, ambassadors: rawAmbassadors, loading: ambassadorsLoading } = useSiteData()
  // siteData.ambassadors is already Active-only and public-fields-only.
  // Use the same public projection as the Core Team and All Ambassadors pages.
  // A separate raw collection listener can return an empty or stale snapshot.
  const ambassadors = ambassadorsLoading ? null : rawAmbassadors

  useEffect(() => {
    if (!site) return
    if (typeof site.ambassadorApplyEnabled === 'boolean') setApplyEnabled(site.ambassadorApplyEnabled)
    setApplyFormId(site.ambassadorApplyFormId || '')
    setApplyLink(site.ambassadorApplyLink || '')
    if (site.ambassadorsHeading1) setHeading1(site.ambassadorsHeading1)
    if (site.ambassadorsHeading2) setHeading2(site.ambassadorsHeading2)
    if (site.ambassadorsSubtitle) setSubtitle(site.ambassadorsSubtitle)
  }, [site])

  const handleApply = () => {
    if (applyLink) window.open(applyLink, '_blank', 'noopener,noreferrer')
    else if (applyFormId) navigate(`/form/${applyFormId}`)
    else navigate('/form/ambassador')
  }

  const loading = ambassadors === null
  const empty = ambassadors !== null && ambassadors.length === 0

  const { council, community }=splitStudentProfiles(ambassadors || [])
  const cities = !loading && !empty ? new Set(ambassadors.map(a => a.city).filter(Boolean)).size : 0
  const universities = !loading && !empty ? new Set(ambassadors.map(a => a.university).filter(Boolean)).size : 0

  return (
    <section id="ambassadors" className="amb-section bg-white relative overflow-hidden">
      <AmbassadorDivider />
      <AmbassadorWatermarks />
      <div className="max-w-7xl mx-auto relative z-10 py-10 sm:py-12 px-4">
        <SectionHeading word1={heading1} word2={heading2}
          subtitle={subtitle}
          className="mb-4" />
        <div className="text-center mb-6 sm:mb-8">
          <Link to="/ambassadors" className="inline-flex items-center gap-2 text-[#1655c3] font-semibold text-sm hover:gap-3 transition-all duration-200">
            See All <ArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <>
            <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 sm:h-24" />)}
            </div>
            <CardRowSkeleton count={4} cardWidth={260} cardHeight={300} />
          </>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
              {[
                { icon:Users,  label:'Active Ambassadors',  value: `${ambassadors.length}${ambassadors.length ? '+' : ''}`, color:'#1655c3', bg:'#eff6ff' },
                { icon:Trophy, label:'Universities Covered', value: `${universities}${universities ? '+' : ''}`,        color:'#64ac37', bg:'#f0fdf4' },
                { icon:Star,   label:'Cities Represented',  value: `${cities}${cities ? '+' : ''}`,               color:'#1655c3', bg:'#eff6ff' },
              ].map(({ icon:Icon, label, value, color, bg }, i) => (
                <div key={i} className="text-center rounded-xl sm:rounded-2xl p-3 sm:p-5" style={{ background: bg }}>
                  <Icon size={18} style={{ color }} className="mx-auto mb-1.5" />
                  <div className="text-xl sm:text-2xl font-black" style={{ color }}>{value}</div>
                  <div className="text-[10px] sm:text-xs text-gray-500 font-medium mt-0.5">{label}</div>
                </div>
              ))}
            </div>

            {empty&&<p className="text-center text-sm text-slate-500">Ambassador profiles will appear here when approved and published.</p>}
            {council.length>0&&<div className="mb-4 sm:mb-6"><h3 className="profile-section-title">Student Leadership Council</h3><AmbassadorShowcase items={council} label="Student leadership council"/></div>}
            {community.length>0&&<div><h3 className="profile-section-title">Student Community</h3><AmbassadorShowcase items={community} label="Student community" compact/></div>}
          </>
        )}

        {applyEnabled && (
          <div className="text-center mt-8">
            <button onClick={handleApply}
              className="inline-flex items-center gap-2 text-white font-semibold px-7 py-3.5 rounded-full hover:-translate-y-1 transition-all duration-300 text-sm bg-[#1655c3] hover:bg-[#123f8f]"
              style={{ boxShadow:'0 6px 20px rgba(22,85,195,0.3)' }}>
              Apply as Ambassador <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
      <AmbassadorDivider />
    </section>
  )
}

