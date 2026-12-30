import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import useAdminPermissions from '../hooks/useAdminPermissions'
import { ambassadorsService } from '../../firebase/services'
import { AmbassadorDashboardView } from '../../pages/AmbassadorDashboard'
import usePerformanceProfile from '../../ambassador/usePerformanceProfile'

export default function AdminAmbassadorDashboardPreview() {
  const { id } = useParams()
  const { loading, isSuperAdmin } = useAdminPermissions()
  const [profile, setProfile] = useState(undefined)
  const [error, setError] = useState(false)
  const merged = usePerformanceProfile(profile)
  useEffect(() => {
    setProfile(undefined)
    setError(false)
    if (loading || !isSuperAdmin || !id) return
    return ambassadorsService.listenOne(id, setProfile, () => setError(true))
  }, [loading, isSuperAdmin, id])

  if (loading) return <p className="p-8">Checking admin permissions…</p>
  if (!isSuperAdmin) return <div className="p-8"><h1 className="font-bold">Access denied</h1><p>This preview is restricted to the super admin.</p><Link to="/admin">Return to admin panel</Link></div>
  return <div className="min-h-screen bg-[#f7f9fc] font-poppins">
    <header className="sticky top-0 z-40 bg-[#0A1B3D] text-white p-4 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div><div className="flex gap-2 items-center font-bold"><ShieldCheck size={19}/> Admin dashboard preview · Read-only</div><p className="text-xs text-white/75 mt-1">Your administrator session remains active. Student sign-in and sharing actions are disabled.</p></div>
        <Link className="px-4 py-2 border border-white/40 rounded-lg text-sm font-semibold" to="/admin/ambassadors">Back to Ambassadors</Link>
      </div>
    </header>
    {error ? <p role="alert" className="p-8">Could not load this ambassador profile. Refresh to retry.</p> : profile === undefined ? <p className="p-8">Loading dashboard…</p> : !profile ? <p className="p-8">Ambassador not found.</p> : <>
      {(!profile.authUid || profile.status !== 'Active') && <div className="max-w-6xl mx-auto px-4 pt-4 text-sm text-amber-800">This account is {profile.status !== 'Active' ? 'not active' : 'not activated yet'}. This is a preview of the saved profile and dashboard; the student cannot sign in until activation is complete.</div>}
      <AmbassadorDashboardView key={id} ambassador={merged} preview />
    </>}
  </div>
}
