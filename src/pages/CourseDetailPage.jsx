import { useEffect, useState } from 'react'
import { getCourseStage, validCourseDates } from '../lib/courseStage'
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, ExternalLink, Star, PlayCircle, Clock, ListChecks, Calendar, MapPin, Award, Banknote } from 'lucide-react'
import { coursesService } from '../firebase/services'
import { toOptimizedUrl } from '../firebase/cloudinary'
import { useSiteData } from '../hooks/useSiteData'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import CoverImage from '../components/CoverImage'
import CourseEnrollForm from '../components/CourseEnrollForm'
import CourseLinkedForm from '../components/CourseLinkedForm'
import CourseRegistrationGate from '../components/CourseRegistrationGate'
import PaymentInstructions from '../components/PaymentInstructions'
import CoursePriceTag from '../components/CoursePriceTag'
import { sanitizeCourseDescription, courseDescriptionClass } from '../lib/courseDescription'
import SEO, { SITE_URL } from '../components/SEO'

export default function CourseDetailPage() {
  // Route param is whatever was in the URL — could be the new shareable
  // slug or an old /courses/<doc-id> link shared before slugs existed.
  // Try slug first (the common case going forward), fall back to a plain
  // doc-id lookup so nothing already shared ever breaks.
  const { id: slugOrId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { courses: siteCourses, loading: siteDataLoading } = useSiteData()
  const [stageNow,setStageNow] = useState(Date.now)
  useEffect(() => { const timer=setInterval(() => setStageNow(Date.now()),30000); return () => clearInterval(timer) },[])
  const [course, setCourse] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { window.scrollTo(0, 0) }, [slugOrId])

  useEffect(() => {
    if (siteDataLoading) return
    // siteData.courses carries the full course doc (not a trimmed card
    // shape) — a cache hit here means zero extra reads. Only a course not
    // yet in the cache (just created/edited before the admin's rebuild
    // landed, or a non-Active course not included in the public cache at
    // all) falls back to a live fetch.
    const cached = siteCourses.find(c => c.slug === slugOrId || c.id === slugOrId)
    if (cached) { setCourse(cached); setLoading(false); return }
    let cancelled = false
    setLoading(true)
    coursesService.getBySlug(slugOrId)
      .then(c => c || coursesService.getOne(slugOrId))
      .then(c => { if (!cancelled) setCourse(c) })
      .catch(() => { if (!cancelled) setCourse(null) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [slugOrId, siteCourses, siteDataLoading])

  // Accessed by its raw doc ID (an old shared link) but the course now
  // has a slug — swap the address bar to the canonical slug URL so the
  // page settles on one indexable, shareable address instead of two.
  useEffect(() => {
    if (course?.slug && slugOrId !== course.slug) {
      navigate(`/courses/${course.slug}${location.search || ''}${location.hash || ''}`, { replace: true })
    }
  }, [course, slugOrId, navigate, location.search, location.hash])

  // A card's "Register Now" link arrives as /courses/<slug>#enroll — jump
  // to the form once the page (and its #enroll section) has actually
  // rendered, same pattern HomePage.jsx already uses for cross-page
  // anchor links.
  useEffect(() => {
    if (loading || location.hash !== '#enroll') return
    const raf = requestAnimationFrame(() => {
      document.getElementById('enroll')?.scrollIntoView({ behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(raf)
  }, [loading, location.hash])

  if (loading) {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-24 text-center text-gray-400">Loading course…</div>
        <Footer />
      </div>
    )
  }

  if (!course) {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-24 text-center">
          <h1 className="text-2xl font-black text-[#1a1a1a] mb-3">Course Not Found</h1>
          <p className="text-gray-500 mb-6">This course may have been removed or the link is incorrect.</p>
          <Link to="/" className="inline-flex items-center gap-2 text-white font-semibold px-6 py-3 rounded-full bg-[#1655c3] hover:bg-[#123f8f] transition-colors">
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </div>
        <Footer />
      </div>
    )
  }

  // Top banner (16:9, cropped) is the thumbnail, not the full poster —
  // mirrors the card's own `imageUrl` priority so the same image a
  // visitor saw on the card is what greets them here. `posterImage` is
  // shown separately, uncropped, inside the description below.
  const thumb = course.imageUrl || course.posterImage
  const lectures = Array.isArray(course.lectures) ? course.lectures : []
  const tags = Array.isArray(course.tags) ? course.tags : []
  const fullDescription = course.fullDescription || course.description
  const formattedDescription = sanitizeCourseDescription(course.fullDescriptionHtml)
  const faqs = Array.isArray(course.faqs) ? course.faqs.filter(f => typeof f?.question === 'string' && f.question.trim() && typeof f?.answer === 'string' && f.answer.trim()) : []
  const instructorInitials = (course.instructor || '?').replace(/^Dr\.?\s*/i, '').split(' ').map(n => n[0]).slice(0, 2).join('')

  const isWorkshop = course.category === 'Workshop'
  const canonicalPath = `/courses/${course.slug || course.id}`
  const seoDescription = course.seoDescription || fullDescription || `${course.title} — a MEDWEB-PK course for medical and pharmacy students.`

  // Workshop-type events carry a real date/time, so they're genuinely an
  // EducationEvent (startDate/endDate/location/offers all mean something
  // here); a plain self-paced Course has none of that and keeps the
  // original Course schema — same startDate-parsed-defensively approach
  // WebinarDetailPage.jsx already uses, so an unparseable/missing date
  // never emits invalid structured data.
  const parseIso = (dateStr, timeStr) => {
    if (!dateStr) return null
    const t = new Date(`${dateStr} ${timeStr || ''}`.trim())
    return isNaN(t.getTime()) ? null : t.toISOString()
  }
  const startIso = isWorkshop ? parseIso(course.eventDate, course.startTime) : null
  const endIso = isWorkshop ? parseIso(course.eventDate, course.endTime) : null

  // Thumbnail first (what a visitor actually saw on the card/search
  // result), then the full poster as a second, larger image candidate —
  // same priority SEO's own og:image above already uses for the first
  // slot, kept consistent rather than picked independently.
  const jsonLdImages = [course.ogImage || course.imageUrl, course.posterImage].filter(Boolean)

  const courseJsonLd = isWorkshop ? {
    '@context': 'https://schema.org',
    '@type': 'EducationEvent',
    name: course.title,
    description: seoDescription,
    ...(jsonLdImages.length ? { image: jsonLdImages } : {}),
    ...(startIso ? { startDate: startIso } : {}),
    ...(endIso ? { endDate: endIso } : {}),
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    location: { '@type': 'VirtualLocation', url: `${SITE_URL}${canonicalPath}` },
    organizer: { '@type': 'Organization', name: 'MEDWEB-PK', url: SITE_URL },
    ...(course.instructor ? { performer: { '@type': 'Person', name: course.instructor } } : {}),
    ...(course.type === 'Paid' && course.fee > 0 ? { offers: { '@type': 'Offer', price: course.fee, priceCurrency: 'PKR', url: `${SITE_URL}${canonicalPath}` } } : {}),
  } : {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: seoDescription,
    ...(jsonLdImages.length ? { image: jsonLdImages } : {}),
    provider: { '@type': 'Organization', name: 'MEDWEB-PK', sameAs: SITE_URL },
    ...(course.instructor ? { hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', instructor: { '@type': 'Person', name: course.instructor } } } : {}),
    ...(course.rating > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: course.rating, ratingCount: Math.max(course.students || 1, 1) } } : {}),
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Courses', item: `${SITE_URL}/courses` },
      { '@type': 'ListItem', position: 3, name: course.title, item: `${SITE_URL}${canonicalPath}` },
    ],
  }

  return (
    <div className="font-poppins bg-[#f7f9fc] min-h-screen">
      <SEO
        title={course.seoTitle || course.title}
        description={seoDescription}
        keywords={course.seoKeywords}
        path={canonicalPath}
        image={course.ogImage || course.imageUrl}
        type="article"
        jsonLd={[courseJsonLd, breadcrumbJsonLd]}
      />
      <Navbar />

      {/* Hero band */}
      <div className="px-4 pt-10 pb-20 sm:pt-14 sm:pb-28" style={{ background: 'linear-gradient(135deg, #1655c3, #64ac37)' }}>
        <div className="max-w-4xl mx-auto">
          <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-white/80 hover:text-white mb-6 transition-colors">
            <ArrowLeft size={16} /> Back
          </button>
          <div className="flex items-center gap-2 mb-4">
            {isWorkshop && <span className="inline-block text-[11px] font-bold text-white bg-amber-500 px-3 py-1 rounded-full">Workshop</span>}
            <span className="inline-block text-[11px] font-bold text-white bg-white/20 px-3 py-1 rounded-full">{getCourseStage(course,stageNow)}</span>
            {course.type && <span className="inline-block text-[11px] font-bold text-white bg-white/20 px-3 py-1 rounded-full">{course.type}</span>}
          </div>
          <h1 className="text-white font-black text-3xl sm:text-4xl lg:text-5xl leading-tight">{course.title}</h1>
          <div className="flex items-center gap-4 mt-4 text-white/85 text-sm flex-wrap">
            {course.rating > 0 && <span className="flex items-center gap-1"><Star size={14} className="fill-white" /> {course.rating}</span>}
            {validCourseDates(course.courseStartDate,course.courseEndDate) && <span className="flex items-center gap-1"><Calendar size={14} /> {course.courseStartDate} – {course.courseEndDate} (PKT)</span>}
            {course.courseDuration && <span className="flex items-center gap-1"><Clock size={14} /> {course.courseDuration}</span>}
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {tags.map((tag, i) => (
                <span key={i} className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/20 text-white">{tag}</span>
              ))}
            </div>
          )}
          {(course.type === 'Paid' || course.registrationFormId) && course.enrollmentOpen !== false && (
            <a href="#enroll" className="inline-flex items-center gap-2 text-[#1655c3] font-bold px-7 py-3 rounded-full bg-white hover:bg-gray-50 transition-colors text-sm mt-6 shadow-lg">
              Register Now →
            </a>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 -mt-12 sm:-mt-16 pb-16">
        <motion.div
          className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.06)] overflow-hidden"
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
        >
          {thumb && (
            <div className="w-full h-56 sm:h-72 overflow-hidden">
              <CoverImage src={thumb} alt={course.title} className="w-full h-full" onError={e => { e.target.style.display = 'none' }} />
            </div>
          )}

          <div className="p-6 sm:p-8 space-y-6">
            {course.instructor && (
              <div className="flex items-center gap-4 p-4 rounded-2xl border border-gray-100 bg-gray-50">
                <div className="w-20 h-20 rounded-2xl overflow-hidden flex-shrink-0 ring-2 ring-white shadow-sm bg-[#1655c3] flex items-center justify-center">
                  {course.instructorImage
                    ? <img src={toOptimizedUrl(course.instructorImage)} alt={course.instructor} className="w-full h-full object-contain" loading="lazy" />
                    : <div className="w-full h-full flex items-center justify-center text-white font-bold text-base">{instructorInitials}</div>}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Instructor</div>
                  <div className="font-bold text-[#1a1a1a] text-sm truncate">{course.instructor}</div>
                  {course.qualification && <div className="text-xs text-gray-500 truncate">{course.qualification}</div>}
                </div>
              </div>
            )}

            {course.posterImage && (
              <img
                src={toOptimizedUrl(course.posterImage)}
                alt={`${course.title}${course.instructor ? ` – ${course.instructor}` : ''} workshop poster`}
                loading="lazy"
                className="block mx-auto w-full h-auto object-contain rounded-2xl"
                style={{ maxWidth: 720 }}
              />
            )}

            {(course.eventDate || course.platform || (course.type === 'Paid' && course.fee > 0)) && (
              <div className="grid sm:grid-cols-2 gap-3">
                {course.eventDate && (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50">
                    <Calendar size={16} className="text-[#1655c3] shrink-0" />
                    <span className="text-sm text-gray-700">{course.eventDate}{(course.startTime || course.endTime) ? ` · ${[course.startTime, course.endTime].filter(Boolean).join(' – ')}` : ''}</span>
                  </div>
                )}
                {course.platform && (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50">
                    <MapPin size={16} className="text-[#1655c3] shrink-0" />
                    <span className="text-sm text-gray-700">{course.platform}</span>
                  </div>
                )}
                {course.type === 'Paid' && course.fee > 0 && (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50">
                    <Banknote size={16} className="text-[#1655c3] shrink-0" />
                    <CoursePriceTag course={course} />
                  </div>
                )}
              </div>
            )}

            {formattedDescription ? (
              <div className={courseDescriptionClass} dangerouslySetInnerHTML={{ __html: formattedDescription }} />
            ) : fullDescription ? (
              <p className="text-gray-600 text-sm sm:text-[15px] leading-relaxed whitespace-pre-line">{fullDescription}</p>
            ) : null}

            {course.certificateNote && (
              <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-100 bg-amber-50">
                <Award size={18} className="text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700">{course.certificateNote}</p>
              </div>
            )}

            {course.driveLink && (
              <a href={course.driveLink} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-white font-semibold px-6 py-3 rounded-full bg-[#1655c3] hover:bg-[#123f8f] transition-colors text-sm">
                Open Lecture Materials <ExternalLink size={15} />
              </a>
            )}

            {lectures.length > 0 && (
              <div>
                <h2 className="font-bold text-[#1a1a1a] text-lg mb-4 flex items-center gap-2">
                  <ListChecks size={18} className="text-[#1655c3]" /> Course Outline
                </h2>
                <div className="space-y-3">
                  {lectures.map((l, i) => (
                    <div key={i} className="flex items-start gap-3 p-4 rounded-xl border border-gray-100 bg-gray-50">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#1655c3] flex items-center justify-center flex-shrink-0">
                        <PlayCircle size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1a1a1a] text-sm">{l.title || `Lecture ${i + 1}`}</div>
                        {l.description && <div className="text-xs text-gray-500 mt-1 leading-relaxed">{l.description}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {faqs.length > 0 && (
              <section aria-labelledby="course-faq-heading" className="border-t border-gray-100 pt-6">
                <h2 id="course-faq-heading" className="font-bold text-[#1a1a1a] text-lg mb-4">Frequently Asked Questions</h2>
                <div className="space-y-2">
                  {faqs.map((faq, index) => (
                    <details key={index} className="group rounded-xl border border-gray-200 bg-white">
                      <summary className="cursor-pointer px-4 py-3 font-semibold text-sm text-[#1a1a1a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1655c3]">{faq.question}</summary>
                      <p className="px-4 pb-4 text-sm leading-relaxed text-gray-600 whitespace-pre-line">{faq.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}

            {(course.type === 'Paid' || course.registrationFormId) ? (
              <div id="enroll" className="border-t border-gray-100 pt-6">
                <h2 className="font-bold text-[#1a1a1a] text-lg mb-1">{course.title}</h2>
                <CoursePriceTag course={course} className="mb-4" />
                <CourseRegistrationGate course={course}>
                  <div className="space-y-5">
                    {course.type === 'Paid' && <PaymentInstructions course={course} />}
                    {course.registrationFormId ? <CourseLinkedForm course={course} /> : <CourseEnrollForm course={course} />}
                  </div>
                </CourseRegistrationGate>
              </div>
            ) : course.whatsapp && (
              <a
                href={`https://wa.me/${String(course.whatsapp).replace(/[^0-9]/g, '').replace(/^0/, '92')}?text=${encodeURIComponent('Assalam o Alaikum, I want to enroll in: ' + (course.title || 'a course'))}`}
                target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[#1655c3] font-semibold border-2 border-[#1655c3] px-6 py-3 rounded-full hover:bg-[#1655c3] hover:text-white transition-colors text-sm"
              >
                Enroll on WhatsApp
              </a>
            )}
          </div>
        </motion.div>
      </div>

      <Footer />
    </div>
  )
}

