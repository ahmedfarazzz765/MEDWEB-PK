import { MessageCircle } from 'lucide-react'

// The 3 WhatsApp group buttons + the exact notice text, shown on the
// consent step AND again on the success screen (docs/ambassador-spec.md).
// `groups` is `ambConfig/election.whatsappGroups` — an array of exactly 3
// `{ label, link }`. `noticeText` lets a caller swap in the voting page's
// own wording ("...your vote will be rejected.") without duplicating this
// component — defaults to the application wizard's original text so every
// existing call site is unaffected.
export default function WhatsAppGroups({ groups, variant = 'default', noticeText }) {
  const list = Array.isArray(groups) ? groups.slice(0, 3) : []

  return (
    <div className={variant === 'success' ? 'bg-amb-green/5 border border-amb-green/20 rounded-2xl p-5' : 'bg-amb-gold/10 border border-amb-gold/30 rounded-2xl p-5'}>
      <p className="text-sm font-bold text-amb-navy mb-3">Join a MEDWEB WhatsApp group</p>
      {list.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          {list.map((g, i) => (
            <a
              key={i}
              href={g.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 text-xs font-semibold text-white bg-amb-green hover:bg-amb-green/90 transition-colors rounded-xl px-3 py-2.5 text-center"
            >
              <MessageCircle size={14} /> {g.label || `Group ${i + 1}`}
            </a>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-400 mb-4">Group links will appear here once configured.</p>
      )}
      <p className="text-xs text-gray-500 leading-relaxed">
        {noticeText || 'Already joined one of our groups? You can ignore this. If you have not joined, your application will be rejected.'}
      </p>
    </div>
  )
}
