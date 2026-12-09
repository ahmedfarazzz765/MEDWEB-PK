import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { formatKarachiDisplay } from '../../lib/karachiTime'

// "Opening soon" launch hero: big centered glowing date + live countdown.
// openMs = epoch ms of applicationsOpen.
function parts(ms) {
  const t = Math.max(0, ms)
  return [
    ['Days', Math.floor(t / 86400000)],
    ['Hours', Math.floor(t / 3600000) % 24],
    ['Mins', Math.floor(t / 60000) % 60],
    ['Secs', Math.floor(t / 1000) % 60],
  ]
}

export default function LaunchCountdown({ openMs }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="relative overflow-hidden rounded-3xl text-center px-4 py-10 sm:py-14 mb-8"
      style={{ background: 'radial-gradient(circle at 50% 30%, #123a66, #0A1B3D 70%)' }}>
      <style>{`
        @keyframes ambBloom {
          0%,100% { text-shadow: 0 0 8px #C9A94E, 0 0 18px #C9A94E, 0 0 36px #64AC37; transform: scale(1); }
          50% { text-shadow: 0 0 16px #fff, 0 0 38px #C9A94E, 0 0 80px #64AC37, 0 0 120px #64AC37; transform: scale(1.04); }
        }
        @keyframes ambPulseRing { 0% { transform: scale(.8); opacity: .6 } 100% { transform: scale(1.8); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { .amb-bloom { animation: none !important } .amb-ring { display: none } }
      `}</style>
      <span className="amb-ring absolute left-1/2 top-1/2 -ml-40 -mt-40 w-80 h-80 rounded-full border-2 border-amb-green/60 pointer-events-none" style={{ animation: 'ambPulseRing 2.8s ease-out infinite' }} />
      <span className="amb-ring absolute left-1/2 top-1/2 -ml-40 -mt-40 w-80 h-80 rounded-full border-2 border-amb-gold/50 pointer-events-none" style={{ animation: 'ambPulseRing 2.8s ease-out 1.4s infinite' }} />

      <motion.p initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
        className="relative text-amb-gold font-bold tracking-[0.35em] text-xs sm:text-sm mb-3">OPENING SOON</motion.p>
      <h2 className="relative amb-bloom text-white leading-tight px-2"
        style={{ fontFamily: "'Bungee', 'Poppins', sans-serif", fontSize: 'clamp(1.6rem, 6vw, 3.4rem)', animation: 'ambBloom 2.4s ease-in-out infinite' }}>
        Applications open
      </h2>
      <p className="relative amb-bloom mt-2 text-amb-gold"
        style={{ fontFamily: "'Bungee', 'Poppins', sans-serif", fontSize: 'clamp(1.2rem, 4.6vw, 2.4rem)', animation: 'ambBloom 2.4s ease-in-out .4s infinite' }}>
        {formatKarachiDisplay(new Date(openMs).toISOString())}
      </p>

      <div className="relative flex justify-center gap-2.5 sm:gap-4 mt-7">
        {parts(openMs - now).map(([label, v]) => (
          <div key={label} className="w-16 sm:w-20 rounded-2xl bg-white/10 border border-white/15 backdrop-blur py-3">
            <div className="text-white font-black text-2xl sm:text-3xl tabular-nums">{String(v).padStart(2, '0')}</div>
            <div className="text-white/60 text-[10px] sm:text-xs font-semibold uppercase tracking-wide">{label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
