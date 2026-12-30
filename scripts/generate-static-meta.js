// Build-time static-meta "prerendering" — run AFTER `vite build` (see
// package.json's "build" script) so it starts from the real dist/index.html
// (correct hashed asset filenames) as a template, then writes a copy per
// public route to dist/<route>/index.html with that route's own real
// title/description/canonical/OG/Twitter tags already in the raw HTML.
//
// This is deliberately NOT full DOM prerendering (no headless
// Chrome/Puppeteer — that needs a Chromium binary in CI, is slow, and is
// a much heavier, more fragile addition than this actually needs). A real
// visitor's browser still loads the same JS bundle and renders the full
// interactive app normally (react-helmet-async then updates these same
// tags client-side, in sync). The point of this script specifically is
// crawlers that DON'T execute JavaScript — WhatsApp, LinkedIn, Twitter,
// Facebook's link-preview bots — which only ever read the raw HTML
// response. Previously every single route served the exact same
// site-wide index.html tags, so sharing a webinar/blog/news link always
// showed the generic MEDWEB-PK preview, never that item's own title/image.
//
// Hostinger's public/.htaccess only rewrites/ErrorDocuments a path when
// Apache's own file lookup fails — so a path that has a real
// dist/<route>/index.html generated here is served directly with a real
// 200, no rewrite involved at all.
//
// Gracefully degrades: without FIREBASE_SERVICE_ACCOUNT set, this still
// generates every STATIC route (title/description are hardcoded here, no
// Firestore needed) but skips the per-item dynamic routes (webinar/course/
// blog/news/announcement detail pages) rather than failing the build.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'
import createDOMPurify from 'dompurify'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist')
const SITE_URL = 'https://medwebpk.com'
const DEFAULT_IMAGE = `${SITE_URL}/og-default.jpg`

// Site-wide Organization schema (Schema.org / JSON-LD) — added so Google
// can show MEDWEB-PK's logo/knowledge-panel info in search and understand
// what kind of entity this site represents. Only real, verified links
// (found in the codebase's own share/footer links) are listed in sameAs.
const ORG_SOCIAL_LINKS = [
  'https://facebook.com/medwebpk',
  'https://instagram.com/medwebpk',
  'https://linkedin.com/company/medwebpk',
]

function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'MEDWEB-PK',
    alternateName: 'MEDWEB',
    url: SITE_URL,
    logo: DEFAULT_IMAGE,
    sameAs: ORG_SOCIAL_LINKS,
  }
}

function breadcrumbJsonLd(title, routePath) {
  if (!routePath || routePath === '/') return null
  const segments = routePath.split('/').filter(Boolean)
  const items = [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL }]
  segments.forEach((seg, i) => {
    const isLast = i === segments.length - 1
    items.push({
      '@type': 'ListItem',
      position: i + 2,
      name: isLast ? title : seg.replace(/-/g, ' '),
      item: `${SITE_URL}/${segments.slice(0, i + 1).join('/')}`,
    })
  })
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items }
}

function articleJsonLd({ title, description, image, path: routePath, datePublished, hasArticleBody }) {
  if (!hasArticleBody) return null
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    image: image || DEFAULT_IMAGE,
    url: `${SITE_URL}${routePath}`,
    author: { '@type': 'Organization', name: 'MEDWEB-PK' },
    publisher: { '@type': 'Organization', name: 'MEDWEB-PK', logo: { '@type': 'ImageObject', url: DEFAULT_IMAGE } },
  }
  if (datePublished) data.datePublished = datePublished
  return data
}

function jsonLdScripts(schemas) {
  return schemas
    .filter(Boolean)
    .map(schema => `<script type="application/ld+json">${JSON.stringify(schema)}</script>`)
    .join('\n    ')
}

// Same sanitizer src/components/PostArticleView.jsx uses client-side
// (DOMPurify.sanitize(post.content)) before dangerouslySetInnerHTML — blog
// content is only ever sanitized at RENDER time, not when saved, so this
// script needs its own pass too before writing it into prerendered HTML.
// jsdom gives `dompurify` (browser-only by default) a DOM to run against in
// Node.
const DOMPurify = createDOMPurify(new JSDOM('').window)

const escapeAttr = s => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const escapeHtml = s => escapeAttr(s)

// Mirrors the title/description each page passes to <SEO> client-side
// (src/components/SEO.jsx) — kept in sync by hand since this script can't
// import JSX. If a page's <SEO title=.../description=.../> props change,
// update the matching entry here too.
export const STATIC_PAGES = [
  { path: '/about', title: 'About Us', description: "MEDWEB is Pakistan's premier medical education platform dedicated to pharmacy, biotech, psychology, and allied health sciences students." },
  { path: '/founder-message', title: "Founder's Message", description: "A message from Dr. Shahroz Abbas, Founder & CEO of MEDWEB-PK, on the mission behind Pakistan's medical education platform." },
  { path: '/contact', title: 'Contact Us', description: "Get in touch with MEDWEB-PK — Pakistan's medical education platform. Reach out for support, partnerships, or questions about our courses and webinars." },
  { path: '/editorial-policy', title: 'Editorial Policy', description: 'How MEDWEB-PK creates, reviews, and maintains the accuracy of its articles and educational content.' },
  { path: '/medical-disclaimer', title: 'Medical Disclaimer', description: "MEDWEB-PK's medical disclaimer — our content is for education only, not medical advice." },
  { path: '/cookie-policy', title: 'Cookie Policy', description: "MEDWEB-PK's cookie policy." },
  { path: '/webinars', title: 'All Webinars', description: 'Every MEDWEB-PK webinar — live, upcoming, and recorded sessions for medical and pharmacy students.' },
  { path: '/courses', title: 'All Courses', description: "Browse MEDWEB-PK's full catalog of structured courses for medical and pharmacy students." },
  { path: '/team', title: 'Our Team', description: "Meet the team behind MEDWEB-PK, Pakistan's medical education platform." },
  { path: '/speakers', title: 'Speakers', description: 'Expert speakers who have presented at MEDWEB-PK webinars.' },
  { path: '/ambassadors', title: 'Ambassador Program', description: "Meet MEDWEB-PK's nationwide student ambassador network." },
  { path: '/ambassador', title: 'Ambassador Programme', description: "Apply to MEDWEB-PK's nationwide student Ambassador Programme — leadership, campus, and media roles for healthcare students across Pakistan." },
  { path: '/advisory-board', title: 'Advisory Board', description: "Meet MEDWEB-PK's advisory board of healthcare and education experts." },
  { path: '/blog', title: 'Blog', description: 'Articles and insights from MEDWEB-PK for medical and pharmacy students across Pakistan.' },
  { path: '/events', title: 'Events & News', description: "MEDWEB-PK's conferences, seminars, workshops, medical camps and curated medical news." },
  { path: '/announcements', title: 'Announcements', description: 'Every event, program, and update MEDWEB-PK has promoted — past and present.' },
  { path: '/privacy-policy', title: 'Privacy Policy', description: "MEDWEB-PK's privacy policy." },
  { path: '/terms-of-service', title: 'Terms of Service', description: "MEDWEB-PK's terms of service." },
  { path: '/refund-policy', title: 'Refund Policy', description: "MEDWEB-PK's refund policy." },
]

// Builds the H1 + intro/summary (and, for a blog post, the full sanitized
// article body) that gets written into <div id="root"> — so `view-source:`
// shows real content instead of an empty shell, for the crawlers (and
// "View Source" itself) that don't execute JavaScript. A real visitor's
// browser still mounts the full interactive React app via createRoot(...)
// .render(...) in main.jsx, which replaces every child of #root
// unconditionally — no hydration mismatch is possible since nothing here
// claims to BE the React tree, it's just plain markup React overwrites.
function buildBodyHtml({ title, description, articleHtml }) {
  const parts = [`<h1>${escapeHtml(title)}</h1>`]
  if (description) parts.push(`<p>${escapeHtml(description)}</p>`)
  if (articleHtml) {
    const clean = DOMPurify.sanitize(articleHtml)
    if (clean) parts.push(`<article>${clean}</article>`)
  }
  return `<main>${parts.join('\n')}</main>`
}

export const TEMPLATE_NOINDEX = '<meta name="robots" content="noindex" />'

function injectMeta(template, { title, description, path, image, articleHtml, datePublished }) {
  const fullTitle = `${title} | MEDWEB-PK`
  const canonical = `${SITE_URL}${path}`
  const img = image || DEFAULT_IMAGE
  let out = template
  out = out.replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(fullTitle)}</title>`)
  out = out.replace(/<meta name="description" content=".*?"\s*\/?>/s, `<meta name="description" content="${escapeAttr(description)}" />`)
  out = out.replace(/<meta property="og:title" content=".*?"\s*\/?>/s, `<meta property="og:title" content="${escapeAttr(fullTitle)}" />`)
  out = out.replace(/<meta property="og:description" content=".*?"\s*\/?>/s, `<meta property="og:description" content="${escapeAttr(description)}" />`)
  out = out.replace(/<meta property="og:image" content=".*?"\s*\/?>/s, `<meta property="og:image" content="${escapeAttr(img)}" />`)
  const extraTags = [
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(fullTitle)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(img)}" />`,
  ].join('\n    ')
  out = out.replace('</head>', `    ${extraTags}\n  </head>`)
  const jsonLd = jsonLdScripts([
    organizationJsonLd(),
    breadcrumbJsonLd(title, path),
    articleJsonLd({ title: fullTitle, description, image: img, path, datePublished, hasArticleBody: Boolean(articleHtml) }),
  ])
  out = out.replace('</head>', `    ${jsonLd}\n  </head>`)

  out = out.replace('<div id="root"></div>', `<div id="root">${buildBodyHtml({ title, description, articleHtml })}</div>`)
  return out
}

export function writeRoute(template, routePath, meta, root = DIST) {
  const dir = join(root, routePath.replace(/^\//, ''))
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), injectMeta(template, { ...meta, path: routePath }), 'utf8')
}

// Without a real file, /ambassadors/:id is served by the 404 fallback.
export function ambassadorMeta(id, a) {
  const name = String(a.name || 'MEDWEB Ambassador').trim()
  const role = a.appointmentRole || a.role || a.rank || 'Ambassador'
  const where = [a.university, a.city].filter(Boolean).join(', ')
  return {
    path: `/ambassadors/${id}`,
    title: `${name} — ${role}`,
    description: `${name} is a MEDWEB-PK ${role}${where ? ` at ${where}` : ''}.`,
    // Uploaded photos are often data: URLs, which link previews cannot use.
    image: /^https:\/\//.test(a.imageUrl || '') ? a.imageUrl : undefined,
  }
}

async function getDynamicItems() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!serviceAccountJson) {
    console.warn('⚠️  FIREBASE_SERVICE_ACCOUNT not set — skipping dynamic (webinar/course/blog/news/announcement) static-meta pages.')
    return []
  }
  let admin
  try {
    admin = (await import('firebase-admin')).default
  } catch {
    console.warn('⚠️  firebase-admin not installed — skipping dynamic static-meta pages.')
    return []
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountJson)
    if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(serviceAccount) })
    const db = admin.firestore()

    const [webinars, courses, blogPosts, news, announcements, ambassadors] = await Promise.all([
      db.collection('webinars').get(),
      db.collection('courses').get(),
      db.collection('blogPosts').where('status', '==', 'Published').get(),
      db.collection('news').where('status', '==', 'Published').get(),
      db.collection('announcements').where('enabled', '==', true).get(),
      db.collection('ambassadors').where('status', '==', 'Active').get(),
    ])

    const items = []
    webinars.forEach(d => {
      const w = d.data()
      items.push({
        path: `/webinar/${w.slug || d.id}`,
        title: w.topic || w.title || 'Webinar',
        description: w.description || `Join "${w.topic || w.title || 'this webinar'}" — a live MEDWEB-PK webinar for medical and pharmacy students.`,
        image: w.webinarImage || w.poster,
      })
    })
    courses.forEach(d => {
      const c = d.data()
      if (c.status !== 'Active') return
      items.push({
        path: `/courses/${c.slug || d.id}`,
        title: c.seoTitle || c.title || 'Course',
        description: c.seoDescription || c.fullDescription || c.description || `${c.title || 'This course'} — a MEDWEB-PK course for medical and pharmacy students.`,
        image: c.ogImage || c.posterImage || c.imageUrl,
      })
    })
    blogPosts.forEach(d => {
      const p = d.data()
      if (!p.slug) return
      const pDate = p.createdAt && typeof p.createdAt.toDate === 'function' ? p.createdAt.toDate().toISOString() : undefined
      items.push({ path: `/blog/${p.slug}`, title: p.title, description: p.excerpt, image: p.imageUrl, articleHtml: p.content, datePublished: pDate })
    })
    news.forEach(d => {
      const n = d.data()
      if (!n.slug) return
      // Same `news` collection, /events/ path (Round 13's Events & News
      // module) — seoTitle/seoDescription/shareImage are the new fields;
      // metaTitle/metaDescription/imageUrl are what pre-this-round docs
      // (including the automated news-fetch pipeline) still only have.
      const nDate = n.createdAt && typeof n.createdAt.toDate === 'function' ? n.createdAt.toDate().toISOString() : undefined
      items.push({
        path: `/events/${n.slug}`,
        title: n.seoTitle || n.metaTitle || n.title,
        description: n.seoDescription || n.metaDescription || n.summary,
        image: n.shareImage || n.coverImage || n.imageUrl,
        articleHtml: n.content,
        datePublished: nDate,
      })
    })
    announcements.forEach(d => {
      const a = d.data()
      if (!a.slug) return
      items.push({ path: `/announcements/${a.slug}`, title: a.title, description: a.shortDescription, image: a.imageUrl })
    })
    ambassadors.forEach(d => items.push(ambassadorMeta(d.id, d.data())))
    return items
  } catch (e) {
    console.warn(`⚠️  Failed to fetch Firestore data for static-meta pages (${e.message}) — skipping dynamic pages.`)
    return []
  }
}

async function main() {
  const indexPath = join(DIST, 'index.html')
  if (!existsSync(indexPath)) {
    console.warn('⚠️  dist/index.html not found — did `vite build` run first? Skipping static-meta generation.')
    return
  }
  const template = readFileSync(indexPath, 'utf8')
  // Untouched copy of the app shell, so scripts/ambassador-pages.js can
  // prerender new profiles between deployments from what is actually live.
  writeFileSync(join(DIST, 'spa-template.html'), template.replace('</head>', `${TEMPLATE_NOINDEX}</head>`), 'utf8')

  // The homepage itself: add canonical/Twitter tags (missing from
  // index.html before this round) while keeping its existing title/og
  // content as-is, rather than overwriting it with a generic "title | MEDWEB-PK".
  const homeCanonical = SITE_URL
  const homeExtra = [
    `<link rel="canonical" href="${homeCanonical}" />`,
    `<meta property="og:url" content="${homeCanonical}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ')
  let homeOut = template.replace('</head>', `    ${homeExtra}\n  </head>`)
  const homeJsonLd = jsonLdScripts([organizationJsonLd()])
  homeOut = homeOut.replace('</head>', `    ${homeJsonLd}\n  </head>`)

  // Mirrors Hero.jsx's own DEFAULTS (the admin-configurable settings
  // override is only resolvable client-side) — enough real text for a
  // non-JS crawler/view-source, not a pixel-perfect mirror of whatever an
  // admin has customized it to client-side.
  const homeBody = buildBodyHtml({
    title: 'Transforming Medical Education in Pakistan',
    description: 'Evidence-based courses, expert-led webinars, and certified programs for medical & healthcare students.',
  })
  homeOut = homeOut.replace('<div id="root"></div>', `<div id="root">${homeBody}</div>`)
  writeFileSync(indexPath, homeOut, 'utf8')

  let count = 0
  for (const page of STATIC_PAGES) {
    writeRoute(template, page.path, page)
    count++
  }

  const dynamicItems = await getDynamicItems()
  for (const item of dynamicItems) {
    writeRoute(template, item.path, item)
    count++
  }

  console.log(`✓ Generated static meta for ${count} route(s) (${STATIC_PAGES.length} static, ${dynamicItems.length} dynamic) + updated the homepage's own tags.`)
}

// Only when run directly, so scripts/ambassador-pages.js can import the helpers.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(e => {
    // Never fail the whole build over this — the SPA still works fine
    // without prerendered meta, just with the generic site-wide tags.
    console.error('Static-meta generation failed unexpectedly (build continues):', e)
  })
}
