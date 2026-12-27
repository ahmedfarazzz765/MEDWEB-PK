import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Star, Clock, Pause, Play } from 'lucide-react'
import { courseEnrollmentsService } from '../firebase/services'
import { isRegistrationClosed } from '../lib/coursePricing'
import { useSiteSettings } from '../hooks/useSiteSettings'
import { useSiteData } from '../hooks/useSiteData'
import SectionHeading from '../components/SectionHeading'
import CardRowSkeleton from '../components/CardRowSkeleton'
import SectionEmptyState from '../components/SectionEmptyState'
import BrandWatermark from '../components/BrandWatermark'
import CoverImage from '../components/CoverImage'
import { getCourseStage, partitionHomepageCourses } from '../lib/courseStage'

const HEADING_DEFAULTS = {
  coursesHeading1: 'Featured',
  coursesHeading2: 'Courses',
  coursesSubtitle: 'Expert-designed programs to elevate your clinical knowledge and professional skills.',
}

const COLORS  = ['#d97706','#1655c3','#64ac37','#7c3aed']
const BGS     = ['linear-gradient(135deg,#fffbeb,#fef3c7)','linear-gradient(135deg,#eff6ff,#dbeafe)','linear-gradient(135deg,#f0fdf4,#dcfce7)','linear-gradient(135deg,#f5f3ff,#ede9fe)']

export function CourseCard({ c, i, stage, clone = false }) {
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
  const registrationOpen = stage !== 'Completed' && c.type === 'Paid' && c.enrollmentOpen !== false && !seatsFull && !isRegistrationClosed(c)

  return (
    <div className="bg-white rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 flex flex-col group relative overflow-hidden h-full">
      <div className="relative aspect-video w-full">
        {thumb
          ? <CoverImage src={thumb} className="w-full h-full" alt={c.title} />
          : <div className="w-full h-full flex items-center justify-center" style={{ background: bg }}>
              <BookOpen size={32} style={{ color }} className="opacity-50" />
            </div>
        }
        {stage && <span className={`course-stage-badge absolute top-3 left-3 ${stage === 'Completed' ? 'course-stage-completed' : 'course-stage-current'}`}>
          {stage !== 'Completed' && <span className="course-stage-dot" aria-hidden="true" />}
          {stage === 'In progress' ? 'IN PROGRESS' : stage === 'Upcoming' ? 'UPCOMING' : 'COMPLETED'}
        </span>}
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
          <Link tabIndex={clone ? -1 : undefined} to={`/courses/${c.slug || c.id}${registrationOpen ? '#enroll' : ''}`} className="inline-flex items-center gap-1.5 text-sm font-semibold mt-5 group-hover:gap-3 transition-all duration-200" style={{ color }}>
            {registrationOpen ? 'Register Now' : 'Explore Course'} <ArrowRight size={15} />
          </Link>
        ) : (
          <Link tabIndex={clone ? -1 : undefined} to="/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold mt-5 group-hover:gap-3 transition-all duration-200" style={{ color }}>
            Explore Course <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </div>
  )
}

// Only completed courses are in this independently clipped moving track.
// Duplicated visual group is hidden from assistive technology and keyboard
// navigation; pausing returns to one scrollable, accessible group.
function CompletedCarousel({ courses, slots }) {
  const [paused, setPaused] = useState(false)
  if (!courses.length) return null
  const running = courses.length > 1 && !paused
  const single = courses.length === 1
  return (
    <div className={`course-archive min-w-0 relative ${running ? 'course-archive-running' : 'course-archive-paused'} ${single ? 'course-archive-single' : ''}`}
      style={{ '--course-slots': Math.min(slots, courses.length), '--course-loop-duration': `${Math.max(12, courses.length * 9)}s` }}>
      {courses.length > 1 && <button type="button" aria-label={paused ? 'Play completed courses' : 'Pause completed courses'}
        onClick={() => setPaused(value => !value)}
        className="course-archive-toggle absolute z-20 right-2 bottom-2 flex items-center gap-1.5 rounded-full bg-white/95 border border-gray-200 shadow-sm px-3 py-1.5 text-xs font-medium text-[#1655c3]">
        {paused ? <Play size={13} /> : <Pause size={13} />}{paused ? 'Play' : 'Pause'}
      </button>}
      <div className="course-archive-viewport" aria-label="Completed courses">
        <div className="course-archive-track">
          {[false, true].filter(clone => !clone || running).map(clone => (
            <div key={clone ? 'loop' : 'original'} className={`course-archive-group ${clone ? 'course-archive-copy' : ''}`} aria-hidden={clone || undefined}>
              {courses.map((course, index) => (
                <div className="course-archive-card" key={course.id || course.slug}>
                  <CourseCard c={course} i={index+1} stage="Completed" clone={clone} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function CoursesHighlight() {
  const { courses: rawCourses, loading: coursesLoading } = useSiteData()
  const h = useSiteSettings(HEADING_DEFAULTS)
  const [stageNow, setStageNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setStageNow(Date.now()), 30000); return () => clearInterval(timer) }, [])
  const { spotlight, completed } = partitionHomepageCourses(rawCourses || [], stageNow)
  const count = spotlight.length + completed.length
  const hasArchive = completed.length > 0
  const sideBySide = hasArchive && spotlight.length > 0 && spotlight.length < 3
  const pinClass = sideBySide ? (spotlight.length === 1 ? 'lg:col-span-1' : 'lg:col-span-2') : 'lg:col-span-3'
  const archiveClass = sideBySide ? (spotlight.length === 1 ? 'lg:col-span-2' : 'lg:col-span-1') : 'lg:col-span-3'
  const slots = sideBySide ? 3 - spotlight.length : 3

  return (
    <section id="courses-highlight" className="py-10 sm:py-12 px-4 bg-[#f7f9fc] relative overflow-hidden">
      <BrandWatermark seed={5} />
      <div className="max-w-7xl mx-auto relative z-10">
        <SectionHeading word1={h.coursesHeading1} word2={h.coursesHeading2} subtitle={h.coursesSubtitle} className="mb-4" />
        <div className="text-center mb-6 sm:mb-8">
          <Link to="/courses" className="inline-flex items-center gap-2 text-[#1655c3] font-semibold text-sm hover:gap-3 transition-all duration-200">
            See All <ArrowRight size={15} />
          </Link>
        </div>
        {coursesLoading ? (
          <CardRowSkeleton count={3} cardWidth={280} cardHeight={320} />
        ) : count === 0 ? (
          <SectionEmptyState message="Courses will appear here once added in the admin panel." />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {spotlight.length > 0 && <div className={`relative z-10 min-w-0 ${pinClass} grid gap-5 ${spotlight.length === 1 ? 'grid-cols-1' : spotlight.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
              {spotlight.map((course, index) => (
                <div key={course.id || course.slug} className="course-spotlight-frame relative rounded-[19px]">
                  <div className="relative z-10 h-full rounded-2xl">
                    <CourseCard c={course} i={index} stage={getCourseStage(course, stageNow)} />
                  </div>
                </div>
              ))}
            </div>}
            {hasArchive && <div className={archiveClass + ' min-w-0'}>
              <CompletedCarousel courses={completed} slots={slots} />
            </div>}
          </div>
        )}
      </div>
    </section>
  )
}

