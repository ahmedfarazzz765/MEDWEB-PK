import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import universities from '../data/pk-universities.json'
import { ambUniMapService, ambCustomUniversitiesService } from '../firebase/services'
import {
  universityMatchesQuery,
  suggestUniversities,
  resolveUniversityFromText,
  normalizeUniversityKey,
} from '../lib/universityMatch'

// Reusable searchable university picker used by every Ambassador Programme
// form (application, candidate ballot, voter) — docs/ambassador-spec.md,
// "University picker (used in EVERY form)". Search on top, list alphabetical
// by sortName, a sticky "Other (not listed)" row pinned at the bottom.
//
// Props:
//   value: { universityId, universityName, universityOther, universityOtherKey } | null
//   onChange(next)
export default function UniversitySelect({ value, onChange, placeholder = 'Select your university' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [otherText, setOtherText] = useState(value?.universityOther || '')
  const [customUnis, setCustomUnis] = useState([])
  const [uniMap, setUniMap] = useState({})
  const wrapRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    const unsubCustom = ambCustomUniversitiesService.listen(setCustomUnis)
    const unsubMap = ambUniMapService.listen(rows => {
      const map = {}
      rows.forEach(r => { map[r.id] = r })
      setUniMap(map)
    })
    return () => { unsubCustom?.(); unsubMap?.() }
  }, [])

  const allUniversities = useMemo(() => {
    const custom = customUnis.map(c => ({
      id: c.universityId || c.id,
      name: c.name,
      sortName: c.sortName || c.name,
      province: c.province || '',
      aliases: c.aliases || [],
    }))
    return [...universities, ...custom].sort((a, b) => a.sortName.localeCompare(b.sortName))
  }, [customUnis])

  const filtered = useMemo(() => {
    if (!query.trim()) return allUniversities
    return allUniversities.filter(u => universityMatchesQuery(u, query))
  }, [allUniversities, query])

  const suggestions = useMemo(() => {
    if (!otherText.trim() || otherText.trim().length < 3) return []
    return suggestUniversities(otherText, allUniversities, 5)
  }, [otherText, allUniversities])

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const isOther = !!value?.universityOther && !value?.universityId

  function selectUniversity(uni) {
    onChange({ universityId: uni.id, universityName: uni.name, universityOther: '', universityOtherKey: '' })
    setQuery('')
    setOtherText('')
    setOpen(false)
  }

  function selectOther() {
    onChange({ universityId: '', universityName: '', universityOther: '', universityOtherKey: '' })
    setOpen(false)
    setQuery('')
    // Keep the text box focused for entry.
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  function commitOtherText(text) {
    setOtherText(text)
    const key = normalizeUniversityKey(text)
    if (!text.trim()) {
      onChange({ universityId: '', universityName: '', universityOther: '', universityOtherKey: '' })
      return
    }
    const resolved = resolveUniversityFromText(text, allUniversities, uniMap)
    if (resolved) {
      const uni = allUniversities.find(u => u.id === resolved.universityId)
      onChange({
        universityId: resolved.universityId,
        universityName: uni?.name || text.trim(),
        universityOther: text.trim(),
        universityOtherKey: key,
      })
    } else {
      onChange({ universityId: '', universityName: '', universityOther: text.trim(), universityOtherKey: key })
    }
  }

  const selectedUni = value?.universityId ? allUniversities.find(u => u.id === value.universityId) : null
  const showOtherInput = value && !value.universityId && (value.universityOther !== undefined)
  const displayLabel = selectedUni?.name || value?.universityName || ''

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-left flex items-center justify-between bg-gray-50 focus:outline-none focus:ring-2 focus:ring-amb-green/30 focus:border-amb-green transition-all"
      >
        <span className={displayLabel || (isOther && otherText) ? 'text-gray-800' : 'text-gray-400'}>
          {displayLabel || (isOther && otherText) || placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-lg flex flex-col max-h-80 overflow-hidden">
          <div className="p-2 border-b border-gray-100 flex items-center gap-2 shrink-0">
            <Search className="w-4 h-4 text-gray-400 ml-1" />
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search university, NUST, IIUI, FAST..."
              className="flex-1 text-sm outline-none py-1.5"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="overflow-y-auto flex-1">
            {filtered.length === 0 && (
              <div className="px-4 py-6 text-center text-sm text-gray-400">No match, choose Other</div>
            )}
            {filtered.map(uni => (
              <button
                key={uni.id}
                type="button"
                onClick={() => selectUniversity(uni)}
                className={`w-full text-left px-4 py-2.5 text-sm hover:bg-amb-green/5 transition-colors flex items-center justify-between ${value?.universityId === uni.id ? 'bg-amb-green/10 text-amb-navy font-medium' : 'text-gray-700'}`}
              >
                <span>{uni.name}</span>
                {uni.province && <span className="text-xs text-gray-400 ml-2 shrink-0">{uni.province}</span>}
              </button>
            ))}
          </div>

          {/* Sticky "Other" row, always visible, pinned below the scroll area. */}
          <button
            type="button"
            onClick={selectOther}
            className="shrink-0 w-full text-left px-4 py-3 text-sm font-medium text-amb-navy bg-amb-gold/10 border-t border-amb-gold/30 hover:bg-amb-gold/20 transition-colors"
          >
            Other (not listed)
          </button>
        </div>
      )}

      {showOtherInput && (
        <div className="mt-2">
          <input
            ref={inputRef}
            value={otherText}
            onChange={e => commitOtherText(e.target.value)}
            minLength={3}
            placeholder="Type your university's name (min 3 characters)"
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amb-green/30 focus:border-amb-green transition-all bg-gray-50"
          />
          {value?.universityId && otherText && (
            <p className="mt-1.5 text-xs text-amb-green font-medium">
              Matched to: {allUniversities.find(u => u.id === value.universityId)?.name}
            </p>
          )}
          {!value?.universityId && suggestions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="text-xs text-gray-400 py-1">Did you mean:</span>
              {suggestions.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectUniversity(s)}
                  className="text-xs px-2.5 py-1 rounded-full border border-amb-green/40 text-amb-navy hover:bg-amb-green/10 transition-colors"
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
