import { useState, useEffect } from 'react'
import ImageUpload from './ImageUpload'
import FormField from './FormField'
import LetterBodyRichEditor from './LetterBodyRichEditor'
import LetterPositionEditor, { DEFAULT_BODY_POS, DEFAULT_DATE_POS } from './LetterPositionEditor'
import { APPOINTMENT_ROLES } from '../../lib/ambassadorAppointments'
import { getRoleLetterTemplate, saveRoleLetterTemplate, getSharedLetterTemplate, saveSharedLetterTemplate } from '../../firebase/ambassadorCredentialStore'
import { useToast } from './Toast'

const DEFAULT_BODY_TEXT =
`<p>Dear {name},</p>
<p>This is to certify that <strong>{name}</strong> is a recognized Ambassador of MEDWEB-PK, currently representing {university} as a {role}.</p>
<p>Ambassador Code: <strong>{code}</strong></p>
<p>We appreciate their continued dedication to advancing medical education and student engagement, and look forward to their continued contribution to the MEDWEB community.</p>
<p>Issued on {date}.</p>`

// Settings saved before this rich-text/resizable upgrade stored bodyText as
// plain text and bodyPos with no heightPct, with xPct meaning the box's
// *horizontal center* (the old preview centered it via a CSS transform).
// react-rnd positions by top-left corner instead, so an old xPct has to be
// converted to a left edge, and a sane default height/HTML wrapper added —
// otherwise an admin who already configured this would see their box jump
// to the wrong spot and their plain text silently vanish (dangerouslySetInnerHTML
// would render literal text fine, but the rich toolbar couldn't edit it as
// paragraphs). Runs once, transparently, on load.
function migrateLegacyConfig(cfg) {
  let { bodyText, bodyPos } = cfg
  let wasLegacy = false
  if (bodyPos && bodyPos.heightPct == null) {
    wasLegacy = true
    bodyPos = {
      ...bodyPos,
      xPct: Math.max(0, bodyPos.xPct - (bodyPos.widthPct || 0) / 2),
      heightPct: 40,
    }
  }
  if (typeof bodyText === 'string' && bodyText.trim() && !/^\s*</.test(bodyText)) {
    wasLegacy = true
    bodyText = bodyText.split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('\n')
  }
  return { cfg: { ...cfg, bodyText, bodyPos }, wasLegacy }
}

// Kept in sync with the same key set fillTokens() substitutes in
// ambassadorLetterGenerator.js — every ambassador field available to the
// admin while writing the letter body.
export const LETTER_PLACEHOLDERS = [
  { token: '{name}', label: 'Full name' },
  { token: '{code}', label: 'Ambassador Code' },
  { token: '{university}', label: 'University' },
  { token: '{role}', label: 'Rank / role' },
  { token: '{degreeProgram}', label: 'Degree Program' },
  { token: '{semester}', label: 'Semester' },
  { token: '{city}', label: 'City' },
  { token: '{status}', label: 'Status' },
  { token: '{points}', label: 'Points' },
  { token: '{date}', label: "Today's date" },
]

const emptyCfg = () => ({
  templateUrl: '',
  bodyText: DEFAULT_BODY_TEXT,
  bodyPos: DEFAULT_BODY_POS,
  datePos: DEFAULT_DATE_POS,
})

// Global (not per-ambassador) settings for the downloadable Ambassador
// Letter — one shared letterhead template + boilerplate text + text
// positions, reused by src/lib/ambassadorLetterGenerator.js for every
// ambassador's download.
export default function AmbassadorLetterSettings({ roles = [] }) {
  const toast = useToast()
  const [cfg,setCfg] = useState(emptyCfg())
  const [base,setBase] = useState(emptyCfg())
  const [role,setRole] = useState('')
  const [saved,setSaved] = useState(false)
  const [loaded,setLoaded] = useState(false)
  const [busy,setBusy] = useState(false)
  const [exists,setExists] = useState(false)

  useEffect(() => {
    getSharedLetterTemplate().then(s=>{
      const cfg=migrateLegacyConfig({...emptyCfg(),...(s||{})}).cfg
      setBase(cfg);setCfg(cfg);setLoaded(true)
    }).catch(e=>{toast.error(e.message);setLoaded(true)})
  },[])
  useEffect(()=>{
    if(!loaded)return
    let cancelled=false
    setSaved(false);setBusy(true)
    if(!role){setCfg(base);setExists(true);setBusy(false);return}
    getRoleLetterTemplate(role).then(template=>{
      if(cancelled)return
      setExists(!!template)
      setCfg(template?migrateLegacyConfig({...emptyCfg(),...template}).cfg:{...base})
    }).catch(e=>{if(!cancelled)toast.error(e.message)}).finally(()=>{if(!cancelled)setBusy(false)})
    return ()=>{cancelled=true}
  },[role,loaded])
  const save = async () => {
    if(busy)return
    if(!cfg.templateUrl||!cfg.bodyText?.trim()){toast.error('Upload the letterhead and enter the letter body.');return}
    setBusy(true)
    try{
      if(role)await saveRoleLetterTemplate(role,cfg)
      else{await saveSharedLetterTemplate(cfg);setBase(cfg)}
      setSaved(true);setExists(true)
    }catch(e){toast.error(e.message)}finally{setBusy(false)}
  }

  if (!loaded) return null

  return (
    <div className="glass-solid p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-black text-[#1a1a1a] text-sm">Ambassador Letter Settings</h3>
        {saved && <span className="text-xs font-bold text-green-600">Saved ✓</span>}
      </div>
      <p className="text-xs text-gray-500 mb-3">
        Select a designation, customize its full letter and save. The original shared letterhead is the starting point. Each issued letter retains the exact template and ambassador details from issuance.
      </p>

      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="flex-1 min-w-[200px] text-xs font-semibold">Designation
          <select value={role} disabled={busy} onChange={e=>setRole(e.target.value)} className="block w-full mt-1 border border-gray-200 rounded-lg p-2"><option value="">Shared letterhead / starting template</option>{[...new Set([...APPOINTMENT_ROLES,...roles,"General Manager"])].map(r=><option key={r}>{r}</option>)}</select>
        </label>
        <button type="button" onClick={save} disabled={busy} className="bg-[#1655c3] text-white rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50">Save {role||'shared'} template</button>
      </div>
      {role&&!exists&&!busy&&<p className="mb-3 text-xs text-amber-700">New designation template. Edit the inherited text and save before issuing a letter for this role.</p>}
      {busy?<p className="text-sm text-gray-500">Loading or saving template…</p>:<>
      <div className="flex flex-wrap gap-1.5 mb-4">
        {LETTER_PLACEHOLDERS.map(p => (
          <span key={p.token} className="text-[11px] bg-gray-50 border border-gray-200 rounded-lg px-2 py-1" title={p.label}>
            <code className="font-bold text-[#1655c3]">{p.token}</code> <span className="text-gray-400">{p.label}</span>
          </span>
        ))}
      </div>

      <ImageUpload label="Letterhead Template" folder="medweb/ambassadors/letterhead" value={cfg.templateUrl} onChange={v => setCfg(p=>({...p,templateUrl:v}))} />

      <div className="mt-4">
        <FormField label="Letter Body (write the full letter — use the placeholders above wherever you want an ambassador's data inserted)">
          <LetterBodyRichEditor
            key={role || 'shared'}
            value={cfg.bodyText}
            onChange={html => setCfg(p => ({ ...p, bodyText: html }))}
            onBlur={html => setCfg(p=>({...p,bodyText:html}))}
          />
        </FormField>
      </div>

      {cfg.templateUrl && (
        <div className="mt-4">
          <p className="text-xs font-bold text-gray-500 mb-2">Live Preview — drag or resize the blue box to position/size the letter body, and drag the green box for the date; formatting is shown exactly as typed (placeholders are not substituted here)</p>
          <LetterPositionEditor
            bodyHtml={cfg.bodyText}
            imageUrl={cfg.templateUrl}
            bodyPos={cfg.bodyPos}
            datePos={cfg.datePos}
            onChange={({ bodyPos, datePos }) => setCfg(p=>({...p,bodyPos,datePos}))}
          />
        </div>
      )}
      </>}
    </div>
  )
}
