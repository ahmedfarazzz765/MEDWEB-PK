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
  'A clear, formal photo is required. It is shown on the voting ballot so voters can recognise you. A scarf/hijab or cultural dress is perfectly fine. Your photo is removed from the ballot after results unless you are elected and agreed to public display.',
  'You must write a short plan (max 700 characters) about what you will do for MEDWEB on your campus.',
  'Before your name goes on the ballot, MEDWEB checks that your semester is eligible, your details are complete and plausible, you hold no post elsewhere, you have joined the WhatsApp group, your plan is acceptable and you have no earlier violation. Only approved candidates appear on the ballot.',
  'Voting opens after the application window closes. Only votes from people who have joined a MEDWEB WhatsApp group are counted; a vote from someone outside the groups is rejected.',
  'One vote per person per post. Votes cannot be edited. Live results and vote counts are not shown publicly; winners are announced by MEDWEB.',
  'If only one candidate applies for a post, that candidate is appointed without a vote.',
  'If votes are tied, the candidate supported by voters from more distinct departments wins; otherwise the CEO decides.',
]

export const AMB_ROLE_RULES = {
  'campus-leadership': {
    heading: 'How Campus President / Vice President is selected',
    points: [
      'Decided by campus-wide voting. Only votes from students of YOUR OWN university are counted; votes from other universities are rejected.',
      'The candidate with the most verified votes becomes Campus President.',
      'The next highest candidate of the opposite gender becomes Vice President (to keep campus teams balanced). If there is none, the next highest candidate is chosen.',
      ...LEADERSHIP_EXTRA,
      'You can tick the option "If I am not elected, make me a General Ambassador" in the form.',
    ],
  },
  'general-secretary': {
    heading: 'How Campus General Secretary is selected',
    points: [
      'Decided by campus-wide voting. Only votes from students of YOUR OWN university are counted; votes from other universities are rejected.',
      'The candidate with the most verified votes becomes Campus General Secretary.',
      ...LEADERSHIP_EXTRA,
      'You can tick the option "If I am not elected, make me a General Ambassador" in the form.',
    ],
  },
  'department-head': {
    heading: 'How Department Head is selected',
    points: [
      'There is ONE Department Head per department in each university.',
      'Decided by voting inside your department. Only votes from students of YOUR OWN university AND YOUR OWN department are counted; all other votes are rejected.',
      'The candidate with the most verified votes in a department becomes that department’s Head.',
      ...LEADERSHIP_EXTRA,
      'You can tick the option "If I am not elected, make me a General Ambassador" in the form.',
    ],
  },
  ambassador: {
    heading: 'How General / Campus Ambassador is selected',
    points: [
      'No voting. Decided by a checklist-based approval by the MEDWEB team.',
      'You choose whether you apply as a General Ambassador or a Campus Ambassador, the activities you are interested in and your weekly time commitment.',
      'Approval depends on complete, genuine details and having joined the MEDWEB WhatsApp group.',
    ],
  },
  'media-design': {
    heading: 'How Media & Design is selected',
    points: [
      'No voting. Decided by a review of your application and portfolio, plus a short task given by the MEDWEB team.',
      'Tell us your role (photographer, video editor or graphic designer), share a portfolio link and list the tools you use.',
      'Only shortlisted applicants receive the task; it must be completed on your own and on time.',
    ],
  },
  'content-writer': {
    heading: 'How Content Writer is selected',
    points: [
      'No voting. Decided by a review of your application and writing sample, plus a short task given by the MEDWEB team.',
      'Your writing sample must be original and within 150 words, and you must list the languages you write in.',
      'Only shortlisted applicants receive the task; it must be completed on your own and on time.',
    ],
  },
  'social-media-head': {
    heading: 'How Social Media Head is selected',
    points: [
      'No voting. Decided by a review of your application plus a short task given by the MEDWEB team.',
      'Describe your experience, the accounts you have managed and share 3 content ideas.',
      'Only shortlisted applicants receive the task; it must be completed on your own and on time.',
    ],
  },
}
