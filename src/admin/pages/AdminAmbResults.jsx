import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3, Download, Upload, ShieldCheck, AlertTriangle, Crown,
  CheckCircle, XCircle, Vote as VoteIcon, Globe, EyeOff,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import StatCard from '../components/StatCard'
import DataTable from '../components/DataTable'
import AdminButton from '../components/AdminButton'
import { inputCls } from '../components/FormField'
import useAdminPermissions from '../hooks/useAdminPermissions'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import {
  ambVotesService, ambBallotService, ambApplicationsService, ambUniMapService,
  ambConfigService, ambResultsService, activityLogService,
} from '../../firebase/services'
import {
  unionGroupNumbers, classifyVotes, computeResults, hourlyBuckets,
  buildPublicWinners, REASON_LABELS,
} from '../../lib/ambResults'

const CHART_AXIS = { fontSize: 10, fill: 'var(--admin-text-secondary)' }
const CHART_TOOLTIP_STYLE = { background: 'var(--admin-card)', border: '1px solid var(--admin-border)', borderRadius: 12, fontSize: 12, color: 'var(--admin-text)' }

function downloadCsv(filename, header, rows) {
  const csv = [header, ...rows]
    .map(line => line.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
}

function fmtHour(iso) {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit' })
}

// A post slot in the per-university winners card — `res` is a pickWinner()
// result ({ winner, singleCandidate, tied, votes, contenders }).
function PostRow({ label, res }) {
  if (!res || (!res.winner && !res.tied && (!res.contenders || res.contenders.length === 0))) {
    return (
      <div className="flex items-center justify-between py-2 border-b admin-border last:border-0">
        <span className="text-xs font-bold admin-text-secondary uppercase tracking-wide">{label}</span>
        <span className="text-xs admin-text-secondary">No candidates</span>
      </div>
    )
  }
  if (res.tied) {
    return (
      <div className="flex items-center justify-between py-2 border-b admin-border last:border-0">
        <span className="text-xs font-bold admin-text-secondary uppercase tracking-wide">{label}</span>
        <span className="text-xs font-bold text-amber-500 flex items-center gap-1">
          <AlertTriangle size={12} /> Tied ({res.contenders.map(c => c.name).join(', ')}) — flag for CEO decision
        </span>
      </div>
    )
  }
  if (!res.winner) {
    return (
      <div className="flex items-center justify-between py-2 border-b admin-border last:border-0">
        <span className="text-xs font-bold admin-text-secondary uppercase tracking-wide">{label}</span>
        <span className="text-xs admin-text-secondary">—</span>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-between py-2 border-b admin-border last:border-0 gap-3">
      <span className="text-xs font-bold admin-text-secondary uppercase tracking-wide shrink-0">{label}</span>
      <div className="flex items-center gap-2 min-w-0">
        {res.winner.photo
          ? <img src={res.winner.photo} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
          : <div className="w-7 h-7 rounded-full bg-gray-100 shrink-0" />}
        <div className="min-w-0">
          <p className="text-sm font-semibold admin-text truncate">{res.winner.name}</p>
          <p className="text-[10px] admin-text-secondary truncate">
            {res.winner.candidateId} · {res.singleCandidate ? 'Appointed (single candidate)' : `${res.votes} vote${res.votes === 1 ? '' : 's'}`}
            {res.tieBrokenByDept ? ' · tie broken by department diversity' : ''}
          </p>
        </div>
      </div>
    </div>
  )
}

export default function AdminAmbResults() {
  const { canWrite } = useAdminPermissions()
  const toast = useToast()
  const confirmDialog = useConfirm()

  const [votes, setVotes] = useState([])
  const [ballot, setBallot] = useState([])
  const [applications, setApplications] = useState([])
  const [uniMapRows, setUniMapRows] = useState([])
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [publishing, setPublishing] = useState(false)

  const [groupTexts, setGroupTexts] = useState(['', '', ''])

  useEffect(() => {
    setLoading(true)
    Promise.all([
      ambVotesService.getAll(),
      ambBallotService.getAll(),
      ambApplicationsService.getAll(),
      ambUniMapService.getAll(),
      ambConfigService.get(),
    ]).then(([v, b, a, u, c]) => {
      setVotes(v); setBallot(b); setApplications(a); setUniMapRows(u); setConfig(c)
    }).finally(() => setLoading(false))
  }, [])

  const uniMap = useMemo(() => {
    const map = {}
    uniMapRows.forEach(r => { map[r.id] = r })
    return map
  }, [uniMapRows])

  const ballotByCandidateId = useMemo(() => {
    const map = new Map()
    ballot.forEach(c => map.set(c.candidateId, c))
    return map
  }, [ballot])

  const groupNumbers = useMemo(() => unionGroupNumbers(groupTexts), [groupTexts])
  const groupNumbersCount = groupNumbers.size

  const { verified, rejected, reasonCounts } = useMemo(
    () => classifyVotes({ votes, ballotByCandidateId, uniMap, groupNumbers, config }),
    [votes, ballotByCandidateId, uniMap, groupNumbers, config]
  )

  const results = useMemo(() => computeResults(ballot, applications, verified), [ballot, applications, verified])

  const candidateTotalsRows = useMemo(() => {
    const totals = new Map()
    verified.forEach(v => totals.set(v.candidateId, (totals.get(v.candidateId) || 0) + 1))
    return ballot.map(c => ({
      id: c.id,
      candidateId: c.candidateId,
      name: c.name,
      pool: c.pool,
      universityName: c.universityName,
      departmentLabel: c.departmentLabel || c.departmentKey || '',
      votes: totals.get(c.candidateId) || 0,
      _search: [c.name, c.candidateId, c.universityName].filter(Boolean).join(' '),
    })).sort((a, b) => b.votes - a.votes)
  }, [ballot, verified])

  const hourlyAll = useMemo(() => hourlyBuckets(votes).map(h => ({ ...h, label: fmtHour(h.hour) })), [votes])
  const hourlyVerified = useMemo(() => hourlyBuckets(verified), [verified])
  const hourlyChartData = useMemo(() => {
    const verifiedByHour = new Map(hourlyVerified.map(h => [h.hour, h.count]))
    return hourlyAll.map(h => ({ ...h, verified: verifiedByHour.get(h.hour) || 0 }))
  }, [hourlyAll, hourlyVerified])

  const reasonChartData = useMemo(
    () => Object.entries(reasonCounts).map(([key, count]) => ({ key, label: REASON_LABELS[key] || key, count })),
    [reasonCounts]
  )

  const publicWinners = useMemo(() => buildPublicWinners(results), [results])

  const setGroupText = (i, v) => setGroupTexts(prev => { const next = [...prev]; next[i] = v; return next })
  const handleFileUpload = (i, file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setGroupText(i, String(reader.result || ''))
    reader.readAsText(file)
  }

  const exportCsv = () => {
    const rows = []
    rows.push(['=== Per-candidate verified totals ==='])
    rows.push(['Candidate ID', 'Name', 'Pool', 'University', 'Department', 'Verified votes'])
    candidateTotalsRows.forEach(r => rows.push([r.candidateId, r.name, r.pool, r.universityName, r.departmentLabel, r.votes]))
    rows.push([])
    rows.push(['=== Rejection breakdown ==='])
    rows.push(['Reason', 'Count'])
    reasonChartData.forEach(r => rows.push([r.label, r.count]))
    rows.push([])
    rows.push(['=== Winners ==='])
    rows.push(['University', 'Post', 'Candidate ID', 'Name'])
    publicWinners.forEach(w => rows.push([w.universityName, w.post, w.candidateId, w.name]))
    const header = rows.shift()
    downloadCsv('ambassador_results.csv', header, rows)
  }

  const handlePublish = async () => {
    if (!await confirmDialog(`Publish results? This writes ${publicWinners.length} winner(s) to the public results page and turns on "Results published".`)) return
    setPublishing(true)
    try {
      await ambResultsService.publish(config?.electionId, publicWinners)
      await ambConfigService.set({ resultsPublished: true })
      setConfig(prev => ({ ...prev, resultsPublished: true }))
      activityLogService.log('amb_results_published', { winners: publicWinners.length })
      toast.success('Results published.')
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setPublishing(false) }
  }

  const handleUnpublish = async () => {
    if (!await confirmDialog('Unpublish results? The public results page will stop showing winners.')) return
    setPublishing(true)
    try {
      await ambConfigService.set({ resultsPublished: false })
      setConfig(prev => ({ ...prev, resultsPublished: false }))
      activityLogService.log('amb_results_unpublished', {})
      toast.success('Results unpublished.')
    } catch (e) { toast.error('Error: ' + e.message) }
    finally { setPublishing(false) }
  }

  const totalsColumns = [
    { key: 'name', label: 'Candidate', render: (v, row) => (
      <div>
        <span className="font-semibold admin-text">{v}</span>
        <span className="block text-[10px] admin-text-secondary">{row.candidateId}</span>
      </div>
    )},
    { key: 'pool', label: 'Pool', render: v => <span className="text-xs font-bold text-[#1655c3] uppercase">{v}</span> },
    { key: 'universityName', label: 'University', render: v => <span className="text-sm admin-text-secondary">{v}</span> },
    { key: 'departmentLabel', label: 'Department', render: v => <span className="text-xs admin-text-secondary">{v}</span> },
    { key: 'votes', label: 'Verified votes', render: v => <span className="font-bold admin-text">{v}</span> },
  ]

  return (
    <div className="p-4 sm:p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white bg-[#1655c3]"><BarChart3 size={20} /></div>
        <div>
          <h1 className="text-xl font-black admin-text">Election Results</h1>
          <p className="text-sm admin-text-secondary">Verify votes against the WhatsApp groups, compute winners, and publish results.</p>
        </div>
      </div>

      {/* Step 1: WhatsApp group member numbers */}
      <div className="admin-card p-5 sm:p-6 mb-5">
        <h3 className="font-bold admin-text mb-1">Step 1 — WhatsApp group member numbers</h3>
        <p className="text-xs admin-text-secondary mb-4">
          Paste or upload the member list for each of the 3 WhatsApp groups (one number per line, 03XX/92XX/+92XX all accepted).
          A vote is verified against the UNION of all 3 groups.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[0, 1, 2].map(i => (
            <div key={i}>
              <label className="text-xs font-bold admin-text-secondary uppercase tracking-wider mb-1.5 block">
                Group {i + 1} {config?.whatsappGroups?.[i]?.label ? `— ${config.whatsappGroups[i].label}` : ''}
              </label>
              <textarea
                className={`${inputCls} h-32 font-mono text-xs`}
                placeholder={'0300-1234567\n0301-7654321\n...'}
                value={groupTexts[i]}
                onChange={e => setGroupText(i, e.target.value)}
              />
              <label className="mt-1.5 flex items-center gap-1.5 text-xs text-[#1655c3] font-semibold cursor-pointer">
                <Upload size={12} /> Upload .txt/.csv
                <input type="file" accept=".txt,.csv" className="hidden" onChange={e => handleFileUpload(i, e.target.files?.[0])} />
              </label>
            </div>
          ))}
        </div>
        <p className="text-xs admin-text-secondary mt-3">
          {groupNumbersCount} unique number(s) loaded across all 3 groups.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <StatCard icon={VoteIcon} label="Total votes" value={loading ? '…' : votes.length} color="#1655c3" bg="#eff6ff" />
        <StatCard icon={CheckCircle} label="Verified" value={loading ? '…' : verified.length} color="#64ac37" bg="#f0fdf4" />
        <StatCard icon={XCircle} label="Rejected" value={loading ? '…' : rejected.length} color="#ef4444" bg="#fef2f2" />
        <StatCard icon={ShieldCheck} label="Group numbers loaded" value={groupNumbersCount} color="#d97706" bg="#fffbeb" />
      </div>

      {/* Rejection breakdown */}
      <div className="admin-card p-5 sm:p-6 mb-5">
        <h3 className="font-bold admin-text mb-3">Rejection breakdown</h3>
        {rejected.length === 0 ? (
          <p className="text-sm admin-text-secondary">No rejected votes.</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              {reasonChartData.map(r => (
                <div key={r.key} className="flex items-center justify-between text-sm">
                  <span className="admin-text-secondary">{r.label}</span>
                  <span className="font-bold admin-text">{r.count}</span>
                </div>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={reasonChartData} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--admin-border)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={CHART_AXIS} />
                <YAxis type="category" dataKey="label" width={120} tick={CHART_AXIS} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="count" fill="#ef4444" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Hourly chart */}
      <div className="admin-card p-5 sm:p-6 mb-5">
        <h3 className="font-bold admin-text mb-1">Hourly vote counts (spike detection)</h3>
        <p className="text-xs admin-text-secondary mb-3">All votes vs verified votes, bucketed by hour.</p>
        {hourlyChartData.length === 0 ? (
          <p className="text-sm admin-text-secondary">No votes yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={hourlyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--admin-border)" />
              <XAxis dataKey="label" tick={CHART_AXIS} interval={Math.max(0, Math.floor(hourlyChartData.length / 12))} />
              <YAxis allowDecimals={false} tick={CHART_AXIS} />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Bar dataKey="count" name="All votes" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="verified" name="Verified" fill="#64ac37" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Per-candidate totals */}
      <div className="admin-card p-5 sm:p-6 mb-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold admin-text">Per-candidate verified totals</h3>
          <AdminButton variant="ghost" size="sm" onClick={exportCsv} disabled={!ballot.length}>
            <Download size={13} className="mr-1.5" /> Export CSV
          </AdminButton>
        </div>
        <DataTable columns={totalsColumns} data={candidateTotalsRows} searchKey="_search" emptyMessage="No candidates on the ballot yet" />
      </div>

      {/* Winners per university */}
      <div className="admin-card p-5 sm:p-6 mb-5">
        <h3 className="font-bold admin-text mb-1">Computed winners</h3>
        <p className="text-xs admin-text-secondary mb-4">President / VP = same Leadership pool, VP prefers the opposite gender. GS and Department Heads are per campus.</p>
        {results.length === 0 ? (
          <p className="text-sm admin-text-secondary">No candidates on the ballot yet.</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {results.map(r => (
              <div key={r.universityId} className="rounded-xl border admin-border p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Crown size={14} className="text-amber-500" />
                  <h4 className="font-bold admin-text text-sm">{r.universityName}</h4>
                </div>
                <PostRow label="President" res={r.president} />
                <PostRow label="Vice President" res={r.vp} />
                <PostRow label="General Secretary" res={r.gs} />
                {r.departmentHeads.map(dh => (
                  <PostRow key={dh.departmentKey} label={`Dept. Head — ${dh.departmentLabel}`} res={dh} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Publish */}
      <div className="admin-card p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-2">
          {config?.resultsPublished ? <Globe size={16} className="text-[#64ac37]" /> : <EyeOff size={16} className="admin-text-secondary" />}
          <h3 className="font-bold admin-text">
            Results are currently {config?.resultsPublished ? 'PUBLISHED' : 'not published'}
          </h3>
        </div>
        <p className="text-xs admin-text-secondary mb-4">
          Publishing writes only the winners' name, photo, candidate ID, post and university to the public results page — never vote counts or rejection reasons.
          {publicWinners.length === 0 && ' No winners are computed yet.'}
        </p>
        {canWrite && (
          <div className="flex gap-3">
            <AdminButton variant="success" onClick={handlePublish} disabled={publishing || publicWinners.length === 0}>
              {publishing ? 'Working…' : `Publish results (${publicWinners.length} winner${publicWinners.length === 1 ? '' : 's'})`}
            </AdminButton>
            {config?.resultsPublished && (
              <AdminButton variant="ghost" onClick={handleUnpublish} disabled={publishing}>
                Unpublish
              </AdminButton>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
