import { createServer } from 'vite'

// CI gate: exit 1 unless every Learn chapter has a working Fix/Review/Retry loop.
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { auditCoverage } = await server.ssrLoadModule('/src/content/coverage/audit.ts')
  const { total, covered, problems, tracks } = auditCoverage()
  for (const t of tracks) console.log(`${t.id}: ${t.covered}/${t.total}`)
  console.log(`coverage: ${covered}/${total}`)
  if (problems.length || covered !== total) {
    console.error(problems.slice(0, 50).join('\n'))
    process.exitCode = 1
  }
} finally {
  await server.close()
}
