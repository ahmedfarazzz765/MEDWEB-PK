import { isCardIssued, isLetterIssued } from '../lib/ambassadorDocuments'
import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, MapPin, GraduationCap, BookOpen, CalendarDays, Star, ShieldCheck, Download, FileText, Lock, Linkedin, Instagram, Facebook, MessageCircle, CreditCard, CheckCircle2 } from 'lucide-react'
import { ambassadorsService, settingsService } from '../firebase/services'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import { downloadAmbassadorLetter, previewAmbassadorLetter } from '../lib/ambassadorLetterGenerator'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import CoverImage from '../components/CoverImage'

function normalizeCnic(v) {
  return String(v || '').replace(/[^0-9]/g, '')
}

// Cloudinary URLs are cross-origin, so a plain <a download> won't reliably
// force a save-as in every browser (the `download` attribute is only
// honored cross-origin in some browsers) — fetching the file as a blob and
// downloading that object URL works everywhere, same pattern the old
// canvas-generated card used for its own toBlob() download.
async function downloadImageFile(url, filename) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Could not fetch the card image')
  const blob = await res.blob()
  const blobUrl = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = blobUrl
  a.download = filename
  a.click()
  URL.revokeObjectURL(blobUrl)
}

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
  const [cnicInput, setCnicInput] = useState('')
  const [verifyState, setVerifyState] = useState('idle') // idle | error | verified
  const [verifyError, setVerifyError] = useState('')
  const [downloading, setDownloading] = useState('') // '' | 'card' | 'letter'
  const [downloadError, setDownloadError] = useState('')
  const [letterHead, setLetterHead] = useState('')
  const [letterPreview, setLetterPreview] = useState('')
  const [letterPreviewError, setLetterPreviewError] = useState('')
  const cardIssued = isCardIssued(ambassador)
  const letterIssued = isLetterIssued(ambassador)
  const anyIssued = cardIssued || letterIssued
  const verified = verifyState === 'verified'

  useEffect(() => {
    setLetterHead(''); setLetterPreview(''); setLetterPreviewError('')
    if (!letterIssued) return
    let cancelled = false
    settingsService.get().then(async settings => {
      if (cancelled) return
      const cfg = settings?.ambassadorLetter
      setLetterHead(cfg?.templateUrl || '')
      if (verified && cfg?.templateUrl) {
        const preview = await previewAmbassadorLetter(ambassador, cfg)
        if (!cancelled) setLetterPreview(preview)
      }
    }).catch(() => { if (!cancelled) setLetterPreviewError('Letter preview unavailable. You can still try downloading after verification.') })
    return () => { cancelled = true }
  }, [ambassador, letterIssued, verified])

  useEffect(() => {
    window.scrollTo(0, 0)
    setAmbassador(undefined); setVerifyState('idle'); setCnicInput('')
    return ambassadorsService.listenOne(id, setAmbassador, () => setAmbassador(null))
  }, [id])

  const handleVerify = () => {
    if (!cnicInput.trim()) { setVerifyState('error'); setVerifyError('Enter your CNIC.'); return }
    if (!ambassador.cnic) { setVerifyState('error'); setVerifyError('No CNIC on file for this ambassador yet — contact the MEDWEB team to add one.'); return }
    if (normalizeCnic(cnicInput) === normalizeCnic(ambassador.cnic)) {
      setVerifyState('verified')
      setVerifyError('')
    } else {
      setVerifyState('error')
      setVerifyError('That CNIC does not match our records. Please check and try again.')
    }
  }

  const handleDownloadCard = async () => {
    if (!isCardIssued(ambassador) || verifyState !== 'verified') return
    setDownloading('card'); setDownloadError('')
    try {
      const ext = ambassador.cardImageUrl.startsWith('data:image/jpeg') ? 'jpg' : (ambassador.cardImageUrl.match(/\.(png|jpe?g|webp)(?:[?#]|$)/i)?.[1] || 'png')
      await downloadImageFile(ambassador.cardImageUrl, `MEDWEB-Ambassador-Card-${(ambassador.name || 'ambassador').replace(/\s+/g, '-')}.${ext}`)
    }
    catch (e) { setDownloadError('Card download failed: ' + e.message) }
    finally { setDownloading('') }
  }

  const handleDownloadLetter = async () => {
    if (!isLetterIssued(ambassador) || verifyState !== 'verified') return
    setDownloading('letter'); setDownloadError('')
    try {
      const settings = await settingsService.get()
      await downloadAmbassadorLetter(ambassador, settings?.ambassadorLetter)
    } catch (e) { setDownloadError('Letter download failed: ' + e.message) }
    finally { setDownloading('') }
  }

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

  const documents = [
    {key:'card', label:'ID card', Icon:CreditCard, issued:cardIssued, preview:cardIssued ? ambassador.cardImageUrl : '', onDownload:handleDownloadCard},
    {key:'letter', label:'Appointment letter', Icon:FileText, issued:letterIssued, preview:letterIssued ? (verified ? letterPreview || letterHead : letterHead) : '', onDownload:handleDownloadLetter},
  ]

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
              <div className="w-40 sm:w-52 lg:w-64 shrink-0 aspect-[4/5] rounded-2xl border-4 border-white bg-[#1655c3] overflow-hidden shadow-xl">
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

        <div className={`max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-7 sm:py-10 grid gap-5 sm:gap-6 items-start ${anyIssued?'lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]':'lg:grid-cols-2'}`}>
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
            <h2 className="flex items-center gap-3 text-lg sm:text-xl font-bold text-[#0A1B3D] mb-5"><GraduationCap className="text-[#1655c3] shrink-0" size={24}/>Academic profile<span aria-hidden="true" className="h-px bg-[#c9a94e] flex-1 min-w-3"/></h2>
            <dl className={`grid gap-3 ${anyIssued?'grid-cols-1 sm:grid-cols-2 lg:grid-cols-1':'grid-cols-1 sm:grid-cols-2'}`}>
              {details.map(({label,value,Icon,color})=><div key={label} className="flex items-start gap-3 min-w-0 bg-[#f1f5f9] rounded-xl px-4 py-4">
                <Icon size={21} style={{color}} className="shrink-0 mt-1"/>
                <div className="min-w-0"><dt className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">{label}</dt><dd className="text-sm sm:text-base font-bold text-[#0A1B3D] mt-1 break-words">{value}</dd></div>
              </div>)}
            </dl>
          </section>
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
            <h2 className="flex items-center gap-3 text-lg sm:text-xl font-bold text-[#0A1B3D] mb-5"><ShieldCheck className="text-[#1655c3] shrink-0" size={24}/>Ambassador credentials<span aria-hidden="true" className="h-px bg-[#c9a94e] flex-1 min-w-3"/></h2>
            {anyIssued && !verified && <form onSubmit={e=>{e.preventDefault();handleVerify()}} className="mb-5 rounded-xl bg-[#edf3fc] p-3 sm:p-4">
              <p className="flex gap-2 items-center text-sm font-semibold text-[#0A1B3D] mb-3"><Lock size={16} className="shrink-0"/> Verify your identity to download issued documents.</p>
              <div className="flex flex-col sm:flex-row gap-2"><label className="sr-only" htmlFor="ambassador-cnic">CNIC</label>
                <input id="ambassador-cnic" type="text" inputMode="numeric" autoComplete="off" value={cnicInput} onChange={e=>{setCnicInput(e.target.value);setVerifyState('idle')}} placeholder="12345-1234567-1" className="min-w-0 w-full bg-white rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1655c3]" />
                <button type="submit" className="shrink-0 rounded-lg bg-[#1655c3] px-5 py-2.5 text-sm text-white font-bold hover:bg-[#123f8f]">Verify</button></div>
              {verifyState==='error' && <p role="alert" className="text-red-700 text-xs mt-2">{verifyError}</p>}
            </form>}
            {anyIssued && verified && <p role="status" className="flex items-center gap-2 bg-green-50 text-green-800 font-semibold text-sm rounded-xl p-3 mb-5"><CheckCircle2 size={17} className="shrink-0"/> Identity verified — your issued documents are ready to download.</p>}
            <div className={`grid gap-3 ${anyIssued?'grid-cols-1 md:grid-cols-2':''}`}>
              {documents.map(({key,label,Icon,issued,preview,onDownload})=>(issued
                ? <article key={key} className="flex flex-col min-w-0 rounded-xl bg-[#f1f5f9] border border-slate-200 p-3 sm:p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#0A1B3D] mb-3"><Icon size={19} className="text-[#1655c3] shrink-0"/>{label}</h3>
                    <div className="flex items-center justify-center min-h-[180px] sm:min-h-[230px] flex-1 rounded-lg">
                      {preview ? <img src={preview} alt={key==='card'?'Issued ambassador ID card':verified&&letterPreview?'Verified appointment letter preview':'Official MEDWEB letterhead preview'} loading="lazy" className={`object-contain block max-w-full w-full shadow-md ${key==='card'?'rounded-lg max-h-72':'max-h-64 w-auto border border-slate-200'}`}/>
                        : <div className="flex flex-col items-center gap-3 p-6 text-center text-slate-500"><Icon size={42} className="text-[#1655c3]"/><p className="text-xs">{label} preview unavailable</p></div>}
                    </div>
                    {key==='letter' && !verified && <p className="text-[11px] text-slate-500 mt-2 text-center">Official letterhead preview · full letter after verification</p>}
                    {key==='letter' && letterPreviewError && <p className="text-xs text-slate-600 mt-2">{letterPreviewError}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-4 mt-auto"><span className="inline-flex items-center gap-1 rounded-md bg-green-100 text-green-800 text-xs font-bold px-2 py-1"><CheckCircle2 size={14}/> Issued</span>
                      <button type="button" disabled={!verified||!!downloading} onClick={onDownload} className="flex items-center justify-center gap-2 border border-[#1655c3] rounded-lg text-[#1655c3] font-bold text-xs px-3 py-2 max-w-full hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"><Download size={15} className="shrink-0"/>{downloading===key?'Preparing…':key==='card'?'Download ID card':'Download letter'}</button>
                    </div>
                  </article>
                : <article key={key} className="flex items-center gap-3 min-w-0 rounded-xl bg-[#f1f5f9] px-4 py-5">
                    <Icon size={24} className="text-[#1655c3] shrink-0"/><h3 className="text-sm font-bold text-[#0A1B3D] min-w-0 break-words">{label}</h3><span className="ml-auto shrink-0 rounded-full bg-blue-100 text-[#164a99] px-3 py-1 text-xs font-bold">Pending</span>
                  </article>))}
            </div>
            {!anyIssued && <p className="mt-4 text-xs sm:text-sm text-slate-600">Documents become available once issued by MEDWEB.</p>}
            {downloadError && <p role="alert" className="text-red-700 text-sm mt-3">{downloadError}</p>}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
