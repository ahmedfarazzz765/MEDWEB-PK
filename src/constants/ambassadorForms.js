// MEDWEB 2027 Ambassador Programme — shared form constants.
// docs/ambassador-spec.md: "Shared constants" + "Application forms" sections.
// Used by the application wizard (forms A–G), the landing page's role cards,
// and (later prompts) the voting page and admin panel, so the department
// list and role metadata are defined in exactly one place.

export const AMB_DEPARTMENTS = [
  'Pharmacy',
  'Medicine (MBBS)',
  'Dentistry (BDS)',
  'Physiotherapy (DPT)',
  'Nursing',
  'Psychology',
  'Public Health',
  'Biosciences & Biotechnology',
  'Allied Health Sciences / MLT',
  'Bioinformatics & AI in Healthcare',
  'Other',
]

export const AMB_REACH_OPTIONS = ['<50', '50-200', '200-500', '500+']
export const AMB_AMBASSADOR_TYPES = ['General', 'Campus']
export const AMB_ACTIVITY_OPTIONS = [
  'Event organizing',
  'Social media promotion',
  'Content writing',
  'Webinar hosting',
  'On-campus outreach',
  'Design & creatives',
]
export const AMB_WEEKLY_HOURS_OPTIONS = ['1-3 hrs', '4-6 hrs', '7-10 hrs', '10+ hrs']
export const AMB_MEDIA_ROLE_TYPES = ['Photographer', 'Video editor', 'Graphic designer']

// `key` (A–G) matches docs/ambassador-spec.md's form table exactly — used in
// admin filters/exports later. `slug` is the URL segment under
// /ambassador/apply/:slug. `leadership: true` marks forms A/B/C, which get
// the other-platform question, declaration and photo upload.
export const AMB_ROLES = [
  {
    key: 'A',
    slug: 'campus-leadership',
    title: 'Campus Leadership',
    subtitle: 'President / Vice President',
    decision: 'Selected through MEDWEB admin review',
    leadership: true,
    blurb: 'Lead your campus chapter, represent MEDWEB to your university administration, and set the chapter’s direction.',
  },
  {
    key: 'B',
    slug: 'general-secretary',
    title: 'Campus General Secretary',
    subtitle: 'Records & coordination',
    decision: 'Selected through MEDWEB admin review',
    leadership: true,
    blurb: 'Keep the chapter organized — records, communication and coordination between members and leadership.',
  },
  {
    key: 'C',
    slug: 'department-head',
    title: 'Department Head',
    subtitle: 'One per department',
    decision: 'Selected through MEDWEB admin review',
    leadership: true,
    blurb: 'Represent and mobilize students of your own department within the campus chapter.',
  },
  {
    key: 'D',
    slug: 'ambassador',
    title: 'General / Campus Ambassador',
    subtitle: 'Core volunteer role',
    decision: 'Decided by checklist approval',
    leadership: false,
    blurb: 'Volunteer on the ground — outreach, events and day-to-day chapter activities.',
  },
  {
    key: 'E',
    slug: 'media-design',
    title: 'Media & Design',
    subtitle: 'Photography / video / graphics',
    decision: 'Decided by review + a short task',
    leadership: false,
    blurb: 'Create the visuals that tell MEDWEB’s story — photos, edited video or graphic design.',
  },
  {
    key: 'F',
    slug: 'content-writer',
    title: 'Content Writer',
    subtitle: 'Articles / captions / scripts',
    decision: 'Decided by review + a short task',
    leadership: false,
    blurb: 'Write clear, engaging content across MEDWEB’s platforms.',
  },
  {
    key: 'G',
    slug: 'social-media-head',
    title: 'Social Media Head',
    subtitle: 'Accounts & strategy',
    decision: 'Decided by review + a short task',
    leadership: false,
    blurb: 'Own the chapter’s social presence — strategy, posting and growth.',
  },
]

export function getRoleBySlug(slug) {
  return AMB_ROLES.find(r => r.slug === slug) || null
}

export function getRoleByKey(key) {
  return AMB_ROLES.find(r => r.key === key) || null
}
