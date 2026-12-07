import { Camera } from 'lucide-react'
import {
  AMB_REACH_OPTIONS, AMB_AMBASSADOR_TYPES, AMB_ACTIVITY_OPTIONS,
  AMB_WEEKLY_HOURS_OPTIONS, AMB_MEDIA_ROLE_TYPES,
} from '../../constants/ambassadorForms'

const inputCls = 'w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amb-green/30 focus:border-amb-green transition-all bg-gray-50'
const labelCls = 'block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5'

function Field({ label, children, hint, error }) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  )
}

function PillGroup({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(opt => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={`text-sm px-3.5 py-2 rounded-xl border transition-colors ${value === opt ? 'bg-amb-green text-white border-amb-green font-semibold' : 'border-gray-200 text-gray-600 hover:border-amb-green/50'}`}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}

function MultiPillGroup({ options, value, onChange }) {
  const list = Array.isArray(value) ? value : []
  const toggle = opt => onChange(list.includes(opt) ? list.filter(v => v !== opt) : [...list, opt])
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(opt => (
        <button
          key={opt}
          type="button"
          onClick={() => toggle(opt)}
          className={`text-sm px-3.5 py-2 rounded-xl border transition-colors ${list.includes(opt) ? 'bg-amb-green text-white border-amb-green font-semibold' : 'border-gray-200 text-gray-600 hover:border-amb-green/50'}`}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}

// The "Why we ask for your photo" reason text, verbatim from
// docs/ambassador-spec.md — shown beside the photo field on forms A/B/C.
export const PHOTO_REASON_TEXT = (
  <>
    <strong className="text-amb-navy">Why we ask for your photo.</strong> On the voting page, voters choose their
    candidate by recognising a face and name they know on campus. A clear photo prevents mix-ups between similar
    names. We understand some candidates, especially women, may feel hesitant: please upload any simple, formal
    photo you are comfortable with (a scarf/hijab or cultural dress is perfectly fine). Your photo is used only on
    the MEDWEB ballot, is not shown anywhere else without your permission, and is removed from the ballot after
    results unless you are elected and agreed to public display.
  </>
)

// Renders the role-specific "extra fields" block for role A–G (the table in
// docs/ambassador-spec.md). Used both for the applicant's primary role and,
// unchanged, for an optional second-choice role — hence `values`/`setValue`
// being handed in rather than owned here, so the parent wizard can namespace
// second-choice data separately.
export default function RoleFields({ roleKey, values, setValue, onPhotoFile, photoError, photoBusy }) {
  switch (roleKey) {
    case 'A':
    case 'B':
    case 'C':
      return (
        <div className="space-y-5">
          <Field label="Your plan if elected" hint="Max 700 characters.">
            <textarea
              rows={4}
              maxLength={700}
              value={values.plan || ''}
              onChange={e => setValue('plan', e.target.value)}
              className={inputCls}
              placeholder="What will you do in this role?"
            />
          </Field>
          {roleKey === 'B' && (
            <Field label="Records / communication experience">
              <textarea rows={3} value={values.recordsExperience || ''} onChange={e => setValue('recordsExperience', e.target.value)} className={inputCls} placeholder="Any relevant experience keeping records or coordinating communication" />
            </Field>
          )}
          {roleKey === 'A' && (
            <>
              <Field label="Relevant leadership experience">
                <textarea rows={3} value={values.experience || ''} onChange={e => setValue('experience', e.target.value)} className={inputCls} placeholder="Societies, clubs, prior leadership roles..." />
              </Field>
              <Field label="Estimated reach on your campus">
                <PillGroup options={AMB_REACH_OPTIONS} value={values.reachEstimate || ''} onChange={v => setValue('reachEstimate', v)} />
              </Field>
            </>
          )}
          <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
            <input type="checkbox" checked={!!values.fallbackGeneral} onChange={e => setValue('fallbackGeneral', e.target.checked)} className="mt-0.5 accent-amb-green" />
            <span>If I am not elected, make me a General Ambassador.</span>
          </label>

          <Field label="Your photo" error={photoError}>
            <label className="flex items-center gap-4 cursor-pointer">
              <div className="w-20 h-20 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                {values.photoDataUrl
                  ? <img src={values.photoDataUrl} alt="Preview" className="w-full h-full object-cover" />
                  : <Camera size={22} className="text-gray-400" />}
              </div>
              <span className="text-sm font-semibold text-amb-navy bg-amb-gold/15 border border-amb-gold/40 rounded-xl px-4 py-2.5">
                {photoBusy ? 'Processing…' : values.photoDataUrl ? 'Change photo' : 'Upload photo'}
              </span>
              <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={e => e.target.files?.[0] && onPhotoFile(e.target.files[0])} />
            </label>
            <p className="text-xs text-gray-500 leading-relaxed mt-3">{PHOTO_REASON_TEXT}</p>
          </Field>
        </div>
      )

    case 'D':
      return (
        <div className="space-y-5">
          <Field label="Ambassador type">
            <PillGroup options={AMB_AMBASSADOR_TYPES} value={values.ambassadorType || ''} onChange={v => setValue('ambassadorType', v)} />
          </Field>
          <Field label="Activities you're interested in">
            <MultiPillGroup options={AMB_ACTIVITY_OPTIONS} value={values.activitiesInterest} onChange={v => setValue('activitiesInterest', v)} />
          </Field>
          <Field label="Weekly hours you can commit">
            <PillGroup options={AMB_WEEKLY_HOURS_OPTIONS} value={values.weeklyHours || ''} onChange={v => setValue('weeklyHours', v)} />
          </Field>
        </div>
      )

    case 'E':
      return (
        <div className="space-y-5">
          <Field label="Your role type">
            <PillGroup options={AMB_MEDIA_ROLE_TYPES} value={values.mediaRoleType || ''} onChange={v => setValue('mediaRoleType', v)} />
          </Field>
          <Field label="Portfolio link" hint="Instagram, Behance, Drive folder, YouTube...">
            <input type="url" value={values.portfolioLink || ''} onChange={e => setValue('portfolioLink', e.target.value)} className={inputCls} placeholder="https://..." />
          </Field>
          <Field label="Tools you use">
            <input value={values.tools || ''} onChange={e => setValue('tools', e.target.value)} className={inputCls} placeholder="e.g. Premiere Pro, Photoshop, CapCut" />
          </Field>
        </div>
      )

    case 'F':
      return (
        <div className="space-y-5">
          <Field label="Writing sample" hint={`Max 150 words. (${(values.writingSample || '').trim().split(/\s+/).filter(Boolean).length}/150)`}>
            <textarea
              rows={5}
              value={values.writingSample || ''}
              onChange={e => {
                const words = e.target.value.trim().split(/\s+/).filter(Boolean)
                if (words.length <= 150) setValue('writingSample', e.target.value)
              }}
              className={inputCls}
              placeholder="A short sample of your writing (health, awareness, campus life...)"
            />
          </Field>
          <Field label="Languages you write in">
            <input value={values.languages || ''} onChange={e => setValue('languages', e.target.value)} className={inputCls} placeholder="e.g. English, Urdu" />
          </Field>
        </div>
      )

    case 'G':
      return (
        <div className="space-y-5">
          <Field label="Social media experience">
            <textarea rows={3} value={values.smExperience || ''} onChange={e => setValue('smExperience', e.target.value)} className={inputCls} placeholder="Pages/accounts you've grown or managed" />
          </Field>
          <Field label="Accounts you currently manage" hint="Optional">
            <input value={values.accountsManaged || ''} onChange={e => setValue('accountsManaged', e.target.value)} className={inputCls} placeholder="e.g. @yourclub on Instagram" />
          </Field>
          <Field label="3 content ideas for MEDWEB's socials">
            <textarea rows={3} value={values.threeIdeas || ''} onChange={e => setValue('threeIdeas', e.target.value)} className={inputCls} placeholder="1) ...  2) ...  3) ..." />
          </Field>
        </div>
      )

    default:
      return null
  }
}
