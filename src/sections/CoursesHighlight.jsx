import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Star, Clock } from 'lucide-react'
import { courseEnrollmentsService } from '../firebase/services'
import { isRegistrationClosed } from '../lib/coursePricing'
import { useSiteSettings } from '../hooks/useSiteSettings'
import { useSiteData } from '../hooks/useSiteData'
import SectionHeading from '../components/SectionHeading'
import CardRowSkeleton from '../components/CardRowSkeleton'
import SectionEmptyState from '../components/SectionEmptyState'
import BrandWatermark from '../components/BrandWatermark'
import CoverImage from '../components/CoverImage'

const HEADING_DEFAULTS = {
  coursesHeading1: 'Featured',
  coursesHeading2: 'Courses',
  coursesSubtitle: 'Expert-designed programs to elevate your clinical knowledge and professional skills.',
}

const COLORS  = ['#d97706','#1655c3','#64ac37','#7c3aed']
const BGS     = ['linear-gradient(135deg,#fffbeb,#fef3c7)','linear-gradient(135deg,#eff6ff,#dbeafe)','linear-gradient(135deg,#f0fdf4,#dcfce7)','linear-gradient(135deg,#f5f3ff,#ede9fe)']

export function CourseCard({ c, i }) {
  const color = COLORS[i % COLORS.length]
  const bg    = BGS[i % BGS.length]
  // Thumbnail (imageUrl) is what the card always shows — posterImage is
  // a separate, full/uncropped image shown once on the detail page, not
  // a fallback meant for this fixed 16:9 box.
  const thumb = c.imageUrl || c.posterImage
  const [seatCount, setSeatCount] = useState(null)

  useEffect(() => {
    if (c.type !== 'Paid' || !c.seatLimit) return
    courseEnrollmentsService.getByCourse(c.id)
      .then(rows => setSeatCount(rows.filter(r => r.status !== 'Rejected').length))
      .catch(() => {})
  }, [c.id, c.type, c.seatLimit])

  const seatsFull = c.seatLimit > 0 && seatCount !== null && seatCount >= c.seatLimit
  const registrationOpen = c.type === 'Paid' && c.enrollmentOpen !== false && !seatsFull && !isRegistrationClosed(c)

  return (
    <div className="bg-white rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 flex flex-col group relative overflow-hidden h-full">
      <div className="relative aspect-video w-full">
        {thumb
          ? <CoverImage src={thumb} className="w-full h-full" alt={c.title} />
          : <div className="w-full h-full flex items-center justify-center" style={{ background: bg }}>
              <BookOpen size={32} style={{ color }} className="opacity-50" />
            </div>
        }
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1">
          {c.category === 'Workshop' && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white bg-amber-500">Workshop</span>}
          {c.type && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background:color }}>{c.type}</span>}
        </div>
      </div>
      <div className="p-5 sm:p-6 flex flex-col flex-1">
        <h3 className="font-bold text-[#1a1a1a] text-sm sm:text-base mb-2 leading-snug group-hover:text-[#1655c3] transition-colors">{c.title}</h3>
        <p className="text-gray-500 text-sm leading-relaxed line-clamp-2">{c.shortDescription || c.description || 'Expert-designed course for healthcare students.'}</p>
        <div className="flex items-center gap-3 mt-3 flex-wrap">
          {c.rating > 0 && (
            <div className="flex items-center gap-1 text-xs font-bold text-amber-500">
              <Star size={13} fill="currentColor" /> {c.rating}
            </div>
          )}
          {c.courseDuration && (
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <Clock size={12} /> {c.courseDuration}
            </div>
          )}
        </div>
        {Array.isArray(c.tags) && c.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {c.tags.slice(0, 3).map((tag, i) => (
              <span key={i} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{tag}</span>
            ))}
          </div>
        )}
        {c.id ? (
          <Link to={`/courses/${c.slug || c.id}${registrationOpen ? '#enroll' : ''}`} className="inline-flex items-center gap-1.5 text-sm font-semibold mt-5 group-hover:gap-3 transition-all duration-200" style={{ color }}>
            {registrationOpen ? 'Register Now' : 'Explore Course'} <ArrowRight size={15} />
          </Link>
        ) : (
          <Link to="/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold mt-5 group-hover:gap-3 transition-all duration-200" style={{ color }}>
            Explore Course <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </div>
  )
}

export default function CoursesHighlight() {
  const { courses: rawCourses, loading: coursesLoading } = useSiteData()
  const h = useSiteSettings(HEADING_DEFAULTS)

  // Show each public active course once, respecting the admin order within
  // featured and non-featured groups. Featured items are prioritized instead
  // of hiding every other course when just one has been featured.
  const courses = coursesLoading ? null : (() => {
    const seen = new Set()
    const eligible = (rawCourses || []).filter(c => {
      if (!c || (c.status && c.status !== 'Active')) return false
      const key = c.slug || c.id
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
    return [...eligible.filter(c => c.featured === true), ...eligible.filter(c => c.featured !== true)]
  })()

  return (
    <section id="courses-highlight" className="py-10 sm:py-12 px-4 bg-[#f7f9fc] relative overflow-hidden">
      <BrandWatermark seed={5} />
      <div className="max-w-7xl mx-auto relative z-10">
        <SectionHeading word1={h.coursesHeading1} word2={h.coursesHeading2}
          subtitle={h.coursesSubtitle}
          className="mb-4" />
        <div className="text-center mb-6 sm:mb-8">
          <Link to="/courses" className="inline-flex items-center gap-2 text-[#1655c3] font-semibold text-sm hover:gap-3 transition-all duration-200">
            See All <ArrowRight size={15} />
          </Link>
        </div>

        {courses === null ? (
          <CardRowSkeleton count={4} cardWidth={280} cardHeight={320} />
        ) : courses.length === 0 ? (
          <SectionEmptyState message="Courses will appear here once added in the admin panel." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {courses.map((course, index) => (
              <CourseCard key={course.id || course.slug} c={course} i={index} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
