// Role-wise rules shown BEFORE an applicant sees the form (AmbassadorRules.jsx).
// Sourced from docs/ambassador-spec.md and the approved Ambassador Programme
// Guide — keep in sync if selection/voting rules change.

export const AMB_COMMON_RULES = [
  'Applications are accepted only through this website, and only inside the application window shown on the Ambassador page.',
  'Every post is an unpaid, volunteer position. You must accept the volunteer agreement and code of conduct when you submit.',
  'You must join at least one of the MEDWEB WhatsApp groups before applying. If you have not joined, your application will be rejected.',
  'One application per person (checked by email and WhatsApp number). Duplicate or fake applications are rejected.',
  'All information must be true and accurate. False information leads to cancellation of your application and you may be barred from future MEDWEB programmes.',
  'There are no interviews. Your post is decided only by the method written for that post below.',
  'You may add an optional second-choice role in the form. Your name and photo are shown publicly only if you give consent.',
]

const LEADERSHIP_EXTRA = [
  'You must NOT currently hold an ambassador, representative or office-bearer post with any other platform or organisation. If you do, your application cannot proceed; if this is found false later, your candidacy is cancelled.',
  'A clear, formal photo is required for review and, with your consent, your ambassador profile.',
  'You must write a short plan (max 700 characters) about what you will do for MEDWEB on your campus.',
  'MEDWEB reviews eligibility, application details, declarations, WhatsApp membership, plans and prior violations before final admin approval.',
]

export const AMB_ROLE_RULES = {
  'campus-leadership': {
    heading: 'How Campus President / Vice President is selected',
    points: [
      ...LEADERSHIP_EXTRA,
      'You can tick the option "If I am not selected, make me a General Ambassador" in the form.',
    ],
  },
  'general-secretary': {
    heading: 'How Campus General Secretary is selected',
    points: [
      ...LEADERSHIP_EXTRA,
      'You can tick the option "If I am not selected, make me a General Ambassador" in the form.',
    ],
  },
  'department-head': {
    heading: 'How Department Head is selected',
    points: [
      'There is ONE Department Head per department in each university.',
      ...LEADERSHIP_EXTRA,
      'You can tick the option "If I am not selected, make me a General Ambassador" in the form.',
    ],
  },
  ambassador: {
    heading: 'How General / Campus Ambassador is selected',
    points: [
      'Decided by a checklist-based approval by the MEDWEB team.',
      'You choose whether you apply as a General Ambassador or a Campus Ambassador, the activities you are interested in and your weekly time commitment.',
      'Approval depends on complete, genuine details and having joined the MEDWEB WhatsApp group.',
    ],
  },
  'media-design': {
    heading: 'How Media & Design is selected',
    points: [
      'Decided by a review of your application and portfolio, plus a short task given by the MEDWEB team.',
      'Tell us your role (photographer, video editor or graphic designer), share a portfolio link and list the tools you use.',
      'Only shortlisted applicants receive the task; it must be completed on your own and on time.',
    ],
  },
  'content-writer': {
    heading: 'How Content Writer is selected',
    points: [
      'Decided by a review of your application and writing sample, plus a short task given by the MEDWEB team.',
      'Your writing sample must be original and within 150 words, and you must list the languages you write in.',
      'Only shortlisted applicants receive the task; it must be completed on your own and on time.',
    ],
  },
  'social-media-head': {
    heading: 'How Social Media Head is selected',
    points: [
      'Decided by a review of your application plus a short task given by the MEDWEB team.',
      'Describe your experience, the accounts you have managed and share 3 content ideas.',
      'Only shortlisted applicants receive the task; it must be completed on your own and on time.',
    ],
  },
}
