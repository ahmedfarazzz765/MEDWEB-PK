import { MessageCircle, AlertTriangle } from 'lucide-react'

export default function WhatsAppGroups({ groups, variant = 'default', title, noticeText }) {
  const list = Array.isArray(groups) ? groups.slice(0, 3) : []
  const urgent = variant === 'urgent'
  const containerCls = urgent
    ? 'bg-red-50 border-2 border-red-300 rounded-2xl p-5'
    : variant === 'success'
      ? 'bg-amb-green/5 border border-amb-green/20 rounded-2xl p-5'
      : 'bg-amb-gold/10 border border-amb-gold/30 rounded-2xl p-5'

  return (
    <div className={containerCls}>
      <p className={`flex items-center gap-1.5 font-bold mb-3 ${urgent ? 'text-sm text-red-700' : 'text-sm text-amb-navy'}`}>
        {urgent && <AlertTriangle size={15} />}
        {title || 'Join a MEDWEB WhatsApp group'}
      </p>
      {list.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          {list.map((g, i) => (
            <a
              key={i} href={g.link} target="_blank" rel="noopener noreferrer"
              className={`flex items-center justify-center gap-2 font-semibold text-white bg-amb-green hover:bg-amb-green/90 transition-colors rounded-xl text-center ${urgent ? 'text-sm px-4 py-3' : 'text-xs px-3 py-2.5'}`}
            >
              <MessageCircle size={urgent ? 16 : 14} /> {g.label || `Group ${i + 1}`}
            </a>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-400 mb-4">Group links will appear here once configured.</p>
      )}
      <p className={`leading-relaxed ${urgent ? 'text-xs text-red-600 font-semibold' : 'text-xs text-gray-500'}`}>
        {noticeText || 'Already joined one of our groups? You can ignore this. If you have not joined, your application will be rejected.'}
      </p>
    </div>
  )
}
