// Builds only the /ambassadors pages into ./ambassador-pages, from a copy of the
// app shell (dist/spa-template.html). The result is mirrored over the server's
// /ambassadors folder WITH deletion (scripts/sync-ambassador-pages.sh), so this
// must fail loudly rather than ever produce a partial set.
import { readFileSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { writeRoute, ambassadorMeta, STATIC_PAGES, TEMPLATE_NOINDEX } from './generate-static-meta.js'

export function writeAmbassadorPages(shell, ambassadors, outDir) {
  const template = shell.replace(TEMPLATE_NOINDEX, '')
  if (!template.includes('<div id="root"></div>') || !template.includes('</head>')) throw new Error('Unexpected page template; refusing to build ambassador pages.')
  if (!ambassadors.length) throw new Error('No active ambassadors returned; refusing to replace the published pages.')
  if (ambassadors.some(a => !/^[\w-]+$/.test(a.id))) throw new Error('Unsafe ambassador id.')
  rmSync(outDir, { recursive: true, force: true })
  writeRoute(template, '/ambassadors', STATIC_PAGES.find(p => p.path === '/ambassadors'), outDir)
  for (const a of ambassadors) writeRoute(template, `/ambassadors/${a.id}`, ambassadorMeta(a.id, a), outDir)
  return ambassadors.length
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) throw new Error('Missing Firebase service account.')
  const shell = readFileSync(process.argv[2], 'utf8')
  const admin = (await import('firebase-admin')).default
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) })
  const snapshot = await admin.firestore().collection('ambassadors').where('status', '==', 'Active').get()
  const count = writeAmbassadorPages(shell, snapshot.docs.map(d => ({ ...d.data(), id: d.id })), 'ambassador-pages')
  console.log(`Built ${count} ambassador profile page(s).`)
  await admin.app().delete()
}
