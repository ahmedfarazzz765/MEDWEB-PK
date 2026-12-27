import AdminCoursePartners from './AdminCoursePartners'
import { COURSE_STAGES, getCourseStage, validCourseDates } from '../../lib/courseStage'
import CourseDescriptionEditor from '../components/CourseDescriptionEditor'
import { referralPartners } from '../../firebase/referralPartners'
import { useState, useEffect } from 'react'
import { BookOpen, Users, Star, Plus, X, Inbox, ExternalLink, Copy } from 'lucide-react'
import TagInput from '../components/TagInput'
import StatCard    from '../components/StatCard'
import DataTable   from '../components/DataTable'
import Modal       from '../components/Modal'
import FormField, { inputCls } from '../components/FormField'
import ImageUpload from '../components/ImageUpload'
import AdminButton from '../components/AdminButton'
import ActionButtons from '../components/ActionButtons'
import CoverImage from '../../components/CoverImage'
import SortableGrid, { SortableItem } from '../components/SortableGrid'
import AdminCourseEnrollments from './AdminCourseEnrollments'
import useAdminPermissions from '../hooks/useAdminPermissions'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import { coursesService, courseJoiningLinksService, formsService, mockTestsService } from '../../firebase/services'
import { karachiLocalToIso, karachiLocalToMs, isoToKarachiLocal } from '../../lib/karachiTime'

const emptyForm = () => ({
  title: '', instructor: '', instructorImage: '', qualification: '', type: 'Free', status: 'Active',
  category: 'Course', courseStage: 'Upcoming', courseStageMode: 'automatic', courseStartDate: '', courseEndDate: '', fee: 0, ambassadorReferralAmount: '', collaboratorReferralAmount: '', referralCollaboratorIds: [],
  description: '', shortDescription: '', fullDescription: '', fullDescriptionHtml: '',
  students: 0, revenue: 'PKR 0', rating: 0, imageUrl: '',
  whatsapp: '03291692899', courseDuration: '', tags: [], featured: false,
  posterImage: '', driveLink: '', lectures: [], faqs: [],
  // Form Builder link — same field name/pattern as webinars'
  // registrationFormId, empty = built-in enrollment form fallback.
  registrationFormId: '',
  // Workshop/event details
  eventDate: '', startTime: '', endTime: '', platform: '', joiningLink: '',
  // WhatsApp community — unlike joiningLink, this IS meant to be public
  // (shown in the approval email, fine to sit in the public courses doc/
  // public/siteData too).
  communityLink: '', communityName: '',
  // Payment instructions (manual verification — no payment gateway)
  paymentBankName: '', paymentAccountTitle: '', paymentAccountNumber: '', paymentIban: '', paymentJazzcashEasypaisa: '',
  certificateNote: '',
  enrollmentOpen: true, seatLimit: 0,
  // Early-bird pricing — `fee` is kept in sync with `originalPrice` on
  // every save (see handleSave) purely for backward compatibility with
  // every existing read of `course.fee` (cards, JSON-LD offers, etc.);
  // originalPrice is the one actually edited here going forward.
  originalPrice: 0, discountPrice: '', discountEndsAt: '', registrationClosesAt: '',
  // SEO
  slug: '', seoTitle: '', seoDescription: '', seoKeywords: '', ogImage: '',
  // Homepage popup
  popupEnabled: false, popupStartDate: '', popupEndDate: '',
  // Mock Test — manual activation only, and only a Ready test can ever be
  // selected here (the dropdown itself only lists Ready ones), so this
  // can never end up enabled against a Draft/non-existent test.
  mockTestEnabled: false, mockTestId: '',
})

function makeColumns(openEdit, handleDelete, openEnrollments, stageNow) {
  return [
    { key: 'imageUrl',   label: '',          render: (v, row) => v ? <CoverImage src={v} alt={row.title || ''} className="w-8 h-8 rounded-lg" /> : <div className="w-8 h-8 rounded-lg bg-blue-50" /> },
    { key: 'title',      label: 'Title',     render: (v, row) => (
      <span className="font-semibold text-[#1a1a1a] flex items-center gap-1.5">
        {v}
        {row.category === 'Workshop' && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-600">Workshop</span>}
      </span>
    )},
    { key: 'instructor', label: 'Instructor',render: v => <span className="text-gray-500 text-xs">{v}</span> },
    { key: 'type',       label: 'Type',      render: (v, row) => (
      <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: v === 'Free' ? '#dcfce7' : '#dbeafe', color: v === 'Free' ? '#16a34a' : '#1655c3' }}>
        {v}{v === 'Paid' && row.fee > 0 ? ` · PKR ${Number(row.fee).toLocaleString()}` : ''}
      </span>
    )},
    { key: 'students',   label: 'Students',  render: v => <span className="font-bold text-[#1655c3]">{(v || 0).toLocaleString()}</span> },
    { key: 'rating',     label: 'Rating',    render: v => v > 0 ? <span className="text-amber-500 font-bold">⭐ {v}</span> : <span className="text-gray-300 text-xs">—</span> },
    { key: 'courseStage', label: 'Delivery stage', render: (_, row) => <div><span className="text-xs font-bold text-[#1655c3]">{getCourseStage(row,stageNow)}</span><div className="text-[10px] text-gray-500">{row.courseStageMode === 'manual' || !validCourseDates(row.courseStartDate, row.courseEndDate) ? 'Manual' : 'Automatic'}</div></div> },
    { key: 'status',     label: 'Status',    render: v => {
      const m = { Active: 'bg-green-50 text-green-600', Draft: 'bg-yellow-50 text-yellow-600', Archived: 'bg-gray-100 text-gray-500' }
      return <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${m[v]}`}>{v}</span>
    }},
    { key: 'id', label: 'Actions', render: (v, row) => (
      <div className="flex items-center gap-1.5">
        {row.type === 'Paid' && (
          <button onClick={() => openEnrollments(row)} className="p-1.5 rounded-lg hover:bg-blue-50 text-[#1655c3]" title="View enrollments">
            <Inbox size={14} />
          </button>
        )}
        <ActionButtons onEdit={() => openEdit(row)} onDelete={() => handleDelete(v)} />
      </div>
    )},
  ]
}

export default function AdminCourses() {
  const { canWrite } = useAdminPermissions()
  const toast = useToast()
  const confirmDialog = useConfirm()
  const [stageNow,setStageNow] = useState(Date.now)
  useEffect(() => { const timer=setInterval(() => setStageNow(Date.now()),30000); return () => clearInterval(timer) },[])
  const [data,    setData]    = useState([])
  const [loading, setLoading] = useState(true)
  const [modal,   setModal]   = useState(false)
  const [form,    setForm]    = useState(emptyForm)
  const [editId,  setEditId]  = useState(null)
  const [saving,  setSaving]  = useState(false)
  const [enrollmentsFor, setEnrollmentsFor] = useState(null) // course row, or null
  const [readyMockTests, setReadyMockTests] = useState([])
  const [slugTouched, setSlugTouched] = useState(false)
  const [partners, setPartners] = useState([])
  const refreshPartners = () => referralPartners.list().then(setPartners).catch(e => toast.error(e.message))
  useEffect(() => { refreshPartners() }, [])
  const [forms, setForms] = useState([]) // Form Builder forms — same list Add Webinar's selector uses

  useEffect(() => {
    const unsub = coursesService.listen(rows => { setData(rows); setLoading(false) })
    const unsub2 = formsService.listen(rows => setForms(rows))
    mockTestsService.getReady().then(setReadyMockTests).catch(() => setReadyMockTests([]))
    return () => { unsub(); unsub2() }
  }, [])

  // Backfill: any course saved before drag-reorder existed gets an `order`
  // matching its current position (already createdAt-desc, so nothing's
  // visual order changes) the next time this admin list loads.
  useEffect(() => {
    if (loading) return
    const missing = data.filter(c => c.order === undefined || c.order === null)
    if (missing.length === 0) return
    missing.forEach(c => {
      const idx = data.findIndex(x => x.id === c.id)
      coursesService.update(c.id, { order: idx }).catch(() => {})
    })
  }, [data, loading])

  const handleReorder = reordered => {
    setData(reordered) // optimistic
    coursesService.reorder(reordered).catch(e => toast.error('Error saving order: ' + e.message))
  }

  const openAdd  = () => { setForm(emptyForm()); setEditId(null); setSlugTouched(false); setModal('add') }
  const openEdit = row => {
    setForm({
      title: row.title, instructor: row.instructor, instructorImage: row.instructorImage || '', qualification: row.qualification || '', type: row.type, status: row.status,
      description: row.description || '', shortDescription: row.shortDescription || '', fullDescription: row.fullDescription || '', fullDescriptionHtml: row.fullDescriptionHtml || '',
      students: row.students || 0, revenue: row.revenue || 'PKR 0', rating: row.rating || 0,
      imageUrl: row.imageUrl || '', whatsapp: row.whatsapp || '03291692899',
      courseDuration: row.courseDuration || '', tags: Array.isArray(row.tags) ? row.tags : [], featured: !!row.featured,
      posterImage: row.posterImage || '', driveLink: row.driveLink || '', lectures: Array.isArray(row.lectures) ? row.lectures : [],
      faqs: Array.isArray(row.faqs) ? row.faqs.map(f => ({ question: String(f?.question || ''), answer: String(f?.answer || '') })) : [],
      category: row.category === 'Workshop' ? 'Workshop' : 'Course', courseStage: row.courseStage || getCourseStage(row), courseStageMode: row.courseStageMode || (validCourseDates(row.courseStartDate, row.courseEndDate) ? 'automatic' : 'manual'), courseStartDate: row.courseStartDate || '', courseEndDate: row.courseEndDate || '', fee: row.fee || 0,
      ambassadorReferralAmount: row.ambassadorReferralAmount ?? '', collaboratorReferralAmount: row.collaboratorReferralAmount ?? '', referralCollaboratorIds: row.referralCollaboratorIds || [],
      registrationFormId: row.registrationFormId || '',
      eventDate: row.eventDate || '', startTime: row.startTime || '', endTime: row.endTime || '', platform: row.platform || '', joiningLink: '',
      communityLink: row.communityLink || '', communityName: row.communityName || '',
      paymentBankName: row.paymentBankName || '', paymentAccountTitle: row.paymentAccountTitle || '', paymentAccountNumber: row.paymentAccountNumber || '',
      paymentIban: row.paymentIban || '', paymentJazzcashEasypaisa: row.paymentJazzcashEasypaisa || '',
      certificateNote: row.certificateNote || '',
      enrollmentOpen: row.enrollmentOpen !== false, seatLimit: row.seatLimit || 0,
      originalPrice: row.originalPrice || row.fee || 0, discountPrice: row.discountPrice || '',
      discountEndsAt: isoToKarachiLocal(row.discountEndsAt), registrationClosesAt: isoToKarachiLocal(row.registrationClosesAt),
      slug: row.slug || '', seoTitle: row.seoTitle || '', seoDescription: row.seoDescription || '', seoKeywords: row.seoKeywords || '', ogImage: row.ogImage || '',
      popupEnabled: !!row.popupEnabled, popupStartDate: row.popupStartDate || '', popupEndDate: row.popupEndDate || '',
      mockTestEnabled: !!row.mockTestEnabled, mockTestId: row.mockTestId || '',
    })
    setEditId(row.id); setSlugTouched(!!row.slug); setModal('edit')
    // Joining link lives in its own admin-only-readable doc (see
    // courseJoiningLinksService in services.js) — never on the course
    // doc itself, so it has to be fetched separately rather than read
    // off `row`.
    courseJoiningLinksService.get(row.id).then(doc => {
      setForm(prev => ({ ...prev, joiningLink: doc?.joiningLink || '' }))
    }).catch(() => {})
  }
  const closeModal = () => { setModal(false); setEditId(null) }
  const set = field => e => setForm(prev => ({ ...prev, [field]: e.target.value }))
  const setNum = field => e => setForm(prev => ({ ...prev, [field]: parseFloat(e.target.value) || 0 }))
  const setCheck = field => e => setForm(prev => ({ ...prev, [field]: e.target.checked }))
  const setImg = url => setForm(prev => ({ ...prev, imageUrl: url }))
  const setInstructorImg = url => setForm(prev => ({ ...prev, instructorImage: url }))
  const setPoster = url => setForm(prev => ({ ...prev, posterImage: url }))
  const setOgImage = url => setForm(prev => ({ ...prev, ogImage: url }))
  const setTags = tags => setForm(prev => ({ ...prev, tags }))

  // Auto-fills a URL-safe slug from the title the first time it's typed,
  // same "convenience default the admin can still override" pattern as
  // blog/news slugs elsewhere in this admin — never overwrites one the
  // admin already edited by hand (or one already saved on this course).
  const setTitle = e => {
    const title = e.target.value
    setForm(prev => ({
      ...prev, title,
      slug: slugTouched ? prev.slug : title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    }))
  }
  const setSlug = e => { setSlugTouched(true); setForm(prev => ({ ...prev, slug: e.target.value })) }

  const addLecture = () => setForm(prev => ({ ...prev, lectures: [...prev.lectures, { title: '', description: '' }] }))
  const removeLecture = i => setForm(prev => ({ ...prev, lectures: prev.lectures.filter((_, idx) => idx !== i) }))
  const setLecture = (i, field) => e => setForm(prev => ({
    ...prev, lectures: prev.lectures.map((l, idx) => idx === i ? { ...l, [field]: e.target.value } : l),
  }))

  const addFaq = () => setForm(prev => ({ ...prev, faqs: [...prev.faqs, { question: '', answer: '' }] }))
  const removeFaq = index => setForm(prev => ({ ...prev, faqs: prev.faqs.filter((_, i) => i !== index) }))
  const setFaq = (index, field) => e => setForm(prev => ({
    ...prev, faqs: prev.faqs.map((faq, i) => i === index ? { ...faq, [field]: e.target.value } : faq),
  }))

  const handleSave = async () => {
    if (!form.title.trim()) return
    if ((form.courseStartDate || form.courseEndDate || form.courseStageMode === 'automatic') && !validCourseDates(form.courseStartDate, form.courseEndDate)) {
      toast.error('Enter valid start and end dates (end must be on or after start), or choose manual mode without dates.'); return
    }
    const faqs = form.faqs.map(f => ({ question: f.question.trim(), answer: f.answer.trim() }))
      .filter(f => f.question || f.answer)
    if (faqs.some(f => !f.question || !f.answer)) {
      toast.error('Complete both the question and answer for every FAQ.'); return
    }
    const previous = data.find(c => c.id === editId)
    const isLaunch = modal === 'add' || previous?.status !== 'Active'
    if (form.status === 'Active' && !faqs.length && (isLaunch || (previous?.faqs || []).length > 0)) {
      toast.error('Add at least one complete FAQ before publishing a course.'); return
    }
    if ([form.ambassadorReferralAmount, form.collaboratorReferralAmount].some(v => v !== '' && v != null && (!Number.isSafeInteger(Number(v)) || Number(v) < 0))) { toast.error('Referral amounts must be non-negative whole PKR values.'); return }
    setSaving(true)
    try {
      // joiningLink never goes into the public `courses` doc — see
      // courseJoiningLinksService's own comment for why — written to its
      // own doc right after, keyed by the course's id.
      const { joiningLink, discountEndsAt, registrationClosesAt, ...rest } = form
      const coursePayload = {
        ...rest,
        faqs,
        // originalPrice/discountPrice stored as real numbers — discountPrice's
        // own input binds to a plain string (so an empty box means "no
        // discount" rather than coercing to 0 on every keystroke), so this is
        // the one place it actually gets converted before saving.
        ambassadorReferralAmount: form.type === 'Paid' && form.ambassadorReferralAmount !== '' && form.ambassadorReferralAmount != null ? Number(form.ambassadorReferralAmount) : null,
        collaboratorReferralAmount: form.type === 'Paid' && form.collaboratorReferralAmount !== '' && form.collaboratorReferralAmount != null ? Number(form.collaboratorReferralAmount) : null,
        referralCollaboratorIds: form.type === 'Paid' ? (form.referralCollaboratorIds || []) : [],
        originalPrice: Number(form.originalPrice) || 0,
        // 0 (not '') means "no discount" — getCoursePricing already
        // treats any non-positive discount as inactive, so this loses
        // no information while keeping the field a real number.
        discountPrice: Number(form.discountPrice) || 0,
        // `fee` kept mirrored to `originalPrice` for backward
        // compatibility — every pre-existing read of course.fee (cards,
        // JSON-LD offers, the event-details block) keeps working
        // unchanged; originalPrice is what this form actually edits now.
        fee: Number(form.originalPrice) || 0,
        discountEndsAt: karachiLocalToIso(discountEndsAt),
        registrationClosesAt: karachiLocalToIso(registrationClosesAt),
        // Epoch-ms twins of the two ISO fields above — a Firestore rule
        // can't parse an ISO string into a comparable time, only compare
        // numbers against `request.time.toMillis()`, so these exist
        // purely for rules to read. 0 when the picker is empty (never ''
        // — a rule comparing a string to a number would never match).
        discountEndsAtMs: karachiLocalToMs(discountEndsAt),
        registrationClosesAtMs: karachiLocalToMs(registrationClosesAt),
      }
      let courseId = editId
      if (modal === 'add') courseId = await coursesService.add(coursePayload)
      else                 await coursesService.update(editId, coursePayload)
      if (joiningLink.trim()) await courseJoiningLinksService.set(courseId, joiningLink.trim())
      closeModal()
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setSaving(false) }
  }

  const handleDelete = async id => {
    if (!await confirmDialog('Delete this course?')) return
    try { await coursesService.delete(id) } catch (e) { toast.error('Error: ' + e.message) }
  }

  const columns   = makeColumns(openEdit, handleDelete, setEnrollmentsFor, stageNow)
  const active    = data.filter(c => c.status === 'Active').length
  const totalStu  = data.reduce((a, c) => a + (c.students || 0), 0)
  const rated     = data.filter(c => c.rating > 0)
  const avgRating = rated.length ? (rated.reduce((a, c) => a + c.rating, 0) / rated.length).toFixed(1) : 'N/A'
  const colors    = ['#1655c3','#64ac37','#2563eb','#16a34a','#0ea5e9']

  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={BookOpen} label="Total Courses"  value={loading ? '…' : data.length}                  color="#1655c3" bg="#eff6ff" />
        <StatCard icon={BookOpen} label="Active"         value={loading ? '…' : active}                       color="#64ac37" bg="#f0fdf4" />
        <StatCard icon={Users}    label="Enrollments"    value={loading ? '…' : totalStu.toLocaleString()}     color="#1655c3" bg="#eff6ff" />
        <StatCard icon={Star}     label="Avg Rating"     value={loading ? '…' : avgRating}                    color="#64ac37" bg="#f0fdf4" />
      </div>

      <p className="text-xs text-gray-400 -mb-2">Drag the <span className="font-semibold text-gray-500">⠿</span> handle on a card to reorder — this is the order shown on the public Courses section.</p>
      <SortableGrid items={data} onReorder={handleReorder} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.map((c, i) => {
          const col = colors[i % colors.length]
          return (
            <SortableItem key={c.id || i} id={c.id || i} className="glass-solid p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start gap-3 mb-3">
                {c.imageUrl
                  ? <CoverImage src={c.imageUrl} alt={c.title || ""} className="w-12 h-12 rounded-xl shrink-0" />
                  : <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-base shrink-0" style={{ background: col }}>{c.title?.charAt(0)}</div>
                }
                <div className="flex-1 min-w-0 pr-6">
                  <div className="font-bold text-[#1a1a1a] text-sm truncate">{c.title}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{c.instructor}</div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                  style={{ background: c.status === 'Active' ? '#dcfce7' : '#fef9c3', color: c.status === 'Active' ? '#16a34a' : '#92400e' }}>
                  {c.status}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span><span className="font-bold text-[#1655c3]">{(c.students || 0).toLocaleString()}</span> students</span>
                {c.rating > 0 && <span className="font-bold text-amber-500">⭐ {c.rating}</span>}
              </div>
            </SortableItem>
          )
        })}
      </SortableGrid>

      <AdminCoursePartners partners={partners} courses={data} refresh={refreshPartners} canWrite={canWrite} />
      <DataTable title="All Courses" columns={columns} data={data} searchKey="title" emptyMessage="No courses yet — click Add Course to create one"
        actions={canWrite && <AdminButton size="sm" onClick={openAdd}>+ Add Course</AdminButton>}
      />

      {modal && (
        <Modal title={modal === 'add' ? 'Add Course' : 'Edit Course'} onClose={closeModal} wide>
          <div className="space-y-4">
            <ImageUpload value={form.imageUrl} onChange={setImg} folder="medweb/courses" label="Course Thumbnail" />
            <FormField label="Course Title">
              <input className={inputCls} value={form.title} onChange={setTitle} placeholder="Clinical Pharmacy Masterclass" />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Instructor">
                <input className={inputCls} value={form.instructor} onChange={set('instructor')} placeholder="Dr. Sara Malik" />
              </FormField>
              <FormField label="Instructor Qualification">
                <input className={inputCls} value={form.qualification} onChange={set('qualification')} placeholder="Pharm-D, PMDC Registered" />
              </FormField>
            </div>
            <ImageUpload value={form.instructorImage} onChange={setInstructorImg} folder="medweb/instructors" label="Instructor Image" />
            <div className="grid grid-cols-3 gap-4">
              <FormField label="Category">
                <select className={inputCls} value={form.category} onChange={set('category')}>
                  <option>Course</option><option>Workshop</option>
                </select>
              </FormField>
              <FormField label="Type">
                <select className={inputCls} value={form.type} onChange={set('type')}>
                  <option>Free</option><option>Paid</option>
                </select>
              </FormField>
              {form.type === 'Paid' && (
                <FormField label="Fee (PKR)">
                  <input className={inputCls} type="number" min="0" value={form.originalPrice} onChange={setNum('originalPrice')} placeholder="300" />
                </FormField>
              )}
            </div>
            <FormField label="WhatsApp Number (shown on Free courses only — Paid courses use the enrollment form below)">
              <input className={inputCls} value={form.whatsapp} onChange={set('whatsapp')} placeholder="03XXXXXXXXX" />
            </FormField>

            <div className="border-t border-gray-100 pt-4 mt-2">
              <h4 className="font-bold text-[#1a1a1a] text-sm mb-1">Registration Form</h4>
              <p className="text-[11px] text-gray-400 mb-3">Same Form Builder forms Add Webinar uses. Leave as "Default built-in enrollment form" to keep the fixed name/email/WhatsApp/payment fields below.</p>
              <FormField label="Registration — attach a Form Builder form (optional)">
                <select className={inputCls} value={form.registrationFormId} onChange={set('registrationFormId')}>
                  <option value="">Default built-in enrollment form</option>
                  {forms.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
                </select>
              </FormField>
              {form.registrationFormId && (
                <p className="text-xs text-gray-500 flex items-center gap-2 -mt-1">
                  Using: <span className="font-semibold text-[#1a1a1a]">{forms.find(f => f.id === form.registrationFormId)?.title || '…'}</span>
                  <a href={`/form/${form.registrationFormId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#1655c3] font-semibold hover:underline">
                    Preview <ExternalLink size={11} />
                  </a>
                </p>
              )}
            </div>

            {form.type === 'Paid' && (
              <div className="border-t border-gray-100 pt-4 mt-2">
                <h4 className="font-bold text-[#1a1a1a] text-sm mb-1">Early-Bird Pricing (optional)</h4>
                <p className="text-[11px] text-gray-400 mb-3">Dates/times are Asia/Karachi (PKT). Leave Discount Price blank to disable early-bird pricing.</p>
                <div className="grid grid-cols-2 gap-4">
                  <FormField label="Discount Price (PKR)">
                    <input className={inputCls} type="number" min="0" value={form.discountPrice} onChange={set('discountPrice')} placeholder="e.g. 200" />
                  </FormField>
                  <FormField label="Discount Ends At (PKT)">
                    <input className={inputCls} type="datetime-local" value={form.discountEndsAt} onChange={set('discountEndsAt')} />
                  </FormField>
                </div>
                <FormField label="Registration Closes At (PKT, optional)">
                  <input className={inputCls} type="datetime-local" value={form.registrationClosesAt} onChange={set('registrationClosesAt')} />
                </FormField>
              </div>
            )}
            <FormField label="Description (legacy — used only if Short/Full Description below are empty)">
              <textarea className={inputCls} rows={2} value={form.description} onChange={set('description')} placeholder="Course description…" />
            </FormField>
            <FormField label="Short Description (shown on the course card)">
              <textarea className={inputCls} rows={2} value={form.shortDescription} onChange={set('shortDescription')} placeholder="One or two lines shown on the course card…" />
            </FormField>
            <FormField label="Full Description (shown on the Course Detail Page)">
              <CourseDescriptionEditor key={editId || 'new'} value={form.fullDescriptionHtml} plainText={form.fullDescription || form.description}
                 onChange={(html, plain) => setForm(prev => ({ ...prev, fullDescriptionHtml: html, fullDescription: plain }))} />
            </FormField>
            <section className="border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h4 className="font-bold text-sm">Frequently Asked Questions (FAQs)</h4>
                <button type="button" onClick={addFaq} className="inline-flex items-center gap-1 text-sm font-semibold text-[#1655c3]">
                  <Plus size={16} /> Add FAQ
                </button>
              </div>
              <p className="text-xs text-gray-500">Add course-specific questions and answers. At least one complete FAQ is required for new active courses.</p>
              {form.faqs.map((faq, index) => (
                <div key={index} className="border border-gray-100 rounded-lg p-3 space-y-2 bg-gray-50">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">FAQ {index + 1}</span>
                    <button type="button" aria-label={`Remove FAQ ${index + 1}`} onClick={() => removeFaq(index)}
                      className="text-red-500 hover:text-red-700"><X size={16} /></button>
                  </div>
                  <FormField label="Question">
                    <input className={inputCls} value={faq.question} onChange={setFaq(index, 'question')} placeholder="e.g. Who can enroll?" maxLength={250} />
                  </FormField>
                  <FormField label="Answer">
                    <textarea className={inputCls} rows={3} value={faq.answer} onChange={setFaq(index, 'answer')} placeholder="Provide a clear answer" maxLength={1500} />
                  </FormField>
                </div>
              ))}
            </section>
            <div className="grid grid-cols-3 gap-4">
              <FormField label="Status">
                <select className={inputCls} value={form.status} onChange={set('status')}>
                  <option>Active</option><option>Draft</option><option>Archived</option>
                </select>
              </FormField>
              <FormField label="Revenue">
                <input className={inputCls} value={form.revenue} onChange={set('revenue')} placeholder="PKR 0" />
              </FormField>
              <FormField label="Rating (0–5)">
                <input className={inputCls} type="number" min="0" max="5" step="0.1" value={form.rating} onChange={setNum('rating')} />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-4 items-end">
              <FormField label="Course Duration">
                <input className={inputCls} value={form.courseDuration} onChange={set('courseDuration')} placeholder="e.g. 6 weeks / 3 hours" />
              </FormField>
              <label className="flex items-center gap-3 cursor-pointer select-none pb-2.5">
                <input type="checkbox" checked={form.featured} onChange={e => setForm(prev => ({ ...prev, featured: e.target.checked }))} className="w-4 h-4 accent-[#1655c3]" />
                <span className="text-sm font-semibold text-gray-700">Featured Course</span>
              </label>
            </div>
            <section className="border rounded-xl p-4 space-y-3">
              <h3 className="font-bold">Course dates & delivery stage</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <FormField label="Start date (PKT)"><input type="date" className={inputCls} value={form.courseStartDate} onChange={set('courseStartDate')} /></FormField>
                <FormField label="End date (PKT)"><input type="date" min={form.courseStartDate || undefined} className={inputCls} value={form.courseEndDate} onChange={set('courseEndDate')} /></FormField>
              </div>
              <FormField label="Status control">
                <select className={inputCls} value={form.courseStageMode} onChange={set('courseStageMode')}> <option value="automatic">Automatic — based on dates</option><option value="manual">Manual override</option></select>
              </FormField>
              {form.courseStageMode === 'manual' && <FormField label="Manual delivery stage"><select className={inputCls} value={form.courseStage} onChange={set('courseStage')}>{COURSE_STAGES.map(stage => <option key={stage}>{stage}</option>)}</select></FormField>}
              <p className="text-sm font-semibold text-[#1655c3]">Current stage: {form.courseStageMode === 'automatic' && !validCourseDates(form.courseStartDate, form.courseEndDate) ? 'Set both dates' : getCourseStage(form,stageNow)}</p>
              <p className="text-xs text-gray-500">Automatic stage uses Pakistan time; the end date is inclusive. Upcoming and in-progress courses stay pinned; completed courses move in the carousel. Publication and enrollment remain independent.</p>
            </section>
            {form.type === 'Paid' && <section className="border rounded-xl p-4 space-y-3">
              <h3 className="font-bold">Course referral programme</h3><p className="text-xs text-gray-500">Leave amount blank to disable; 0 tracks enrollments without commission.</p>
              <FormField label="Ambassador commission (PKR per confirmed enrollment)"><input className={inputCls} type="number" min="0" step="1" value={form.ambassadorReferralAmount ?? ''} onChange={set('ambassadorReferralAmount')}/></FormField>
              <FormField label="Collaborator commission (PKR per confirmed enrollment)"><input className={inputCls} type="number" min="0" step="1" value={form.collaboratorReferralAmount ?? ''} onChange={set('collaboratorReferralAmount')}/></FormField>
              <FormField label="Assigned collaborators">{partners.map(p => <label key={p.id} className="flex items-center gap-2 text-sm py-1"><input type="checkbox" checked={(form.referralCollaboratorIds || []).includes(p.id)} onChange={e=>setForm(prev=>({...prev, referralCollaboratorIds:e.target.checked?[...(prev.referralCollaboratorIds||[]),p.id]:(prev.referralCollaboratorIds||[]).filter(id=>id!==p.id)}))}/>{p.name}</label>)}</FormField>
            </section>}
            <TagInput value={form.tags} onChange={setTags} label="Tags" placeholder="e.g. Pharmacology, Free, Certificate — press Enter" />

            <div className="border-t border-gray-100 pt-4 mt-2">
              <h4 className="font-bold text-[#1a1a1a] text-sm mb-3">Mock Test</h4>
              <label className="flex items-center gap-3 cursor-pointer select-none mb-3">
                <input
                  type="checkbox"
                  checked={form.mockTestEnabled}
                  disabled={!form.mockTestId}
                  onChange={e => setForm(prev => ({ ...prev, mockTestEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-[#1655c3]"
                />
                <span className="text-sm font-semibold text-gray-700">Enable Mock Test for this course</span>
              </label>
              <FormField label="Mock Test">
                <select
                  className={inputCls}
                  value={form.mockTestId}
                  onChange={e => setForm(prev => ({ ...prev, mockTestId: e.target.value, mockTestEnabled: e.target.value ? prev.mockTestEnabled : false }))}
                >
                  <option value="">— None —</option>
                  {readyMockTests.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </FormField>
              {readyMockTests.length === 0 && (
                <p className="text-xs text-gray-400 mt-1.5">No mock tests are marked Ready yet — create one under Programs → Mock Tests first.</p>
              )}
              {form.mockTestEnabled && form.mockTestId && (
                <div className="mt-3 flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2.5">
                  <span className="text-xs text-gray-500 flex-1 truncate font-mono">
                    {form.slug ? `https://medwebpk.com/mock-test/${form.slug}` : 'Set a URL Slug below to get a shareable link.'}
                  </span>
                  {form.slug && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`https://medwebpk.com/mock-test/${form.slug}`)
                        toast.success('Link copied.')
                      }}
                      className="p-1.5 rounded-lg hover:bg-blue-100 text-[#1655c3] shrink-0"
                    >
                      <Copy size={14} />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-gray-100 pt-4 mt-2">
              <h4 className="font-bold text-[#1a1a1a] text-sm mb-3">Course Detail Page</h4>
              <ImageUpload value={form.posterImage} onChange={setPoster} folder="medweb/courses" label="Poster Image" />
              <FormField label="Google Drive Link (lecture materials)">
                <input className={inputCls} value={form.driveLink} onChange={set('driveLink')} placeholder="https://drive.google.com/..." />
              </FormField>

              <div className="mt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-gray-600">Lectures</span>
                  <button type="button" onClick={addLecture} className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-dashed border-[#1655c3]/40 text-[#1655c3] hover:bg-blue-50">
                    <Plus size={13} /> Add Lecture
                  </button>
                </div>
                <div className="space-y-2">
                  {form.lectures.map((l, i) => (
                    <div key={i} className="flex items-start gap-2 bg-gray-50 rounded-lg p-2.5">
                      <div className="flex-1 space-y-1.5">
                        <input className={inputCls} value={l.title} onChange={setLecture(i, 'title')} placeholder={`Lecture ${i + 1} title`} />
                        <textarea className={inputCls} rows={2} value={l.description} onChange={setLecture(i, 'description')} placeholder="Short description…" />
                      </div>
                      <button type="button" onClick={() => removeLecture(i)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 shrink-0"><X size={14} /></button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {form.type === 'Paid' && (
              <>
                <div className="border-t border-gray-100 pt-4 mt-2">
                  <h4 className="font-bold text-[#1a1a1a] text-sm mb-3">{form.category === 'Workshop' ? 'Workshop' : 'Event'} Details</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField label="Event Date">
                      <input className={inputCls} value={form.eventDate} onChange={set('eventDate')} placeholder="Friday, 20 November 2026" />
                    </FormField>
                    <FormField label="Platform">
                      <input className={inputCls} value={form.platform} onChange={set('platform')} placeholder="Online via Google Meet" />
                    </FormField>
                    <FormField label="Start Time">
                      <input className={inputCls} value={form.startTime} onChange={set('startTime')} placeholder="8:00 PM PKT" />
                    </FormField>
                    <FormField label="End Time">
                      <input className={inputCls} value={form.endTime} onChange={set('endTime')} placeholder="9:30 PM PKT" />
                    </FormField>
                  </div>
                  <FormField label="Joining Link (Google Meet — admin only, never shown publicly, sent only in the approval email)">
                    <input className={inputCls} value={form.joiningLink} onChange={set('joiningLink')} placeholder="https://meet.google.com/..." />
                  </FormField>
                  <FormField label="Certificate Note">
                    <textarea className={inputCls} rows={2} value={form.certificateNote} onChange={set('certificateNote')} placeholder="e.g. Mock test + certificate. Certificate for scores above 70%." />
                  </FormField>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField label="WhatsApp Community Name">
                      <input className={inputCls} value={form.communityName} onChange={set('communityName')} placeholder="e.g. AMR Revolution Workshop" />
                    </FormField>
                    <FormField label="WhatsApp Community Link (shown in the approval email — all workshop updates and the Meet link are shared there)">
                      <input className={inputCls} value={form.communityLink} onChange={set('communityLink')} placeholder="https://chat.whatsapp.com/..." />
                    </FormField>
                  </div>
                </div>

                <div className="border-t border-gray-100 pt-4 mt-2">
                  <h4 className="font-bold text-[#1a1a1a] text-sm mb-3">Payment Instructions (shown to students before they enroll)</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField label="Bank Name">
                      <input className={inputCls} value={form.paymentBankName} onChange={set('paymentBankName')} placeholder="e.g. Meezan Bank" />
                    </FormField>
                    <FormField label="Account Title">
                      <input className={inputCls} value={form.paymentAccountTitle} onChange={set('paymentAccountTitle')} />
                    </FormField>
                    <FormField label="Account Number">
                      <input className={inputCls} value={form.paymentAccountNumber} onChange={set('paymentAccountNumber')} />
                    </FormField>
                    <FormField label="IBAN">
                      <input className={inputCls} value={form.paymentIban} onChange={set('paymentIban')} />
                    </FormField>
                    <FormField label="JazzCash / Easypaisa Number">
                      <input className={inputCls} value={form.paymentJazzcashEasypaisa} onChange={set('paymentJazzcashEasypaisa')} placeholder="03XXXXXXXXX" />
                    </FormField>
                  </div>
                </div>

                <div className="border-t border-gray-100 pt-4 mt-2">
                  <h4 className="font-bold text-[#1a1a1a] text-sm mb-3">Enrollment</h4>
                  <div className="grid grid-cols-2 gap-4 items-end">
                    <label className="flex items-center gap-3 cursor-pointer select-none pb-2.5">
                      <input type="checkbox" checked={form.enrollmentOpen} onChange={setCheck('enrollmentOpen')} className="w-4 h-4 accent-[#1655c3]" />
                      <span className="text-sm font-semibold text-gray-700">Enrollment Open</span>
                    </label>
                    <FormField label="Seat Limit (0 = unlimited)">
                      <input className={inputCls} type="number" min="0" value={form.seatLimit} onChange={setNum('seatLimit')} />
                    </FormField>
                  </div>
                </div>
              </>
            )}

            <div className="border-t border-gray-100 pt-4 mt-2">
              <h4 className="font-bold text-[#1a1a1a] text-sm mb-3">SEO & Sharing</h4>
              <FormField label="Slug (used in the shareable link medwebpk.com/courses/…)">
                <input className={inputCls} value={form.slug} onChange={setSlug} placeholder="amr-revolution-workshop" />
              </FormField>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="SEO Title">
                  <input className={inputCls} value={form.seoTitle} onChange={set('seoTitle')} placeholder="Leave blank to use Course Title" />
                </FormField>
                <FormField label="Keywords (comma-separated)">
                  <input className={inputCls} value={form.seoKeywords} onChange={set('seoKeywords')} placeholder="antimicrobial resistance workshop, ..." />
                </FormField>
              </div>
              <FormField label="Meta Description">
                <textarea className={inputCls} rows={2} value={form.seoDescription} onChange={set('seoDescription')} placeholder="Leave blank to use Full Description" />
              </FormField>
              <ImageUpload value={form.ogImage} onChange={setOgImage} folder="medweb/courses" label="OG Image (leave blank to use the Poster Image)" />
            </div>

            <div className="border-t border-gray-100 pt-4 mt-2">
              <h4 className="font-bold text-[#1a1a1a] text-sm mb-3">Homepage Popup</h4>
              <label className="flex items-center gap-3 cursor-pointer select-none mb-3">
                <input type="checkbox" checked={form.popupEnabled} onChange={setCheck('popupEnabled')} className="w-4 h-4 accent-[#1655c3]" />
                <span className="text-sm font-semibold text-gray-700">Show as a homepage popup</span>
              </label>
              {form.popupEnabled && (
                <div className="grid grid-cols-2 gap-4">
                  <FormField label="Popup Start Date">
                    <input className={inputCls} type="date" value={form.popupStartDate} onChange={set('popupStartDate')} />
                  </FormField>
                  <FormField label="Popup End Date">
                    <input className={inputCls} type="date" value={form.popupEndDate} onChange={set('popupEndDate')} />
                  </FormField>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <AdminButton variant="ghost" className="flex-1" onClick={closeModal}>Cancel</AdminButton>
              <AdminButton variant="primary" className="flex-1" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : modal === 'add' ? 'Add Course' : 'Save Changes'}
              </AdminButton>
            </div>
          </div>
        </Modal>
      )}

      {enrollmentsFor && (
        <AdminCourseEnrollments course={enrollmentsFor} onClose={() => setEnrollmentsFor(null)} />
      )}
    </div>
  )
}

