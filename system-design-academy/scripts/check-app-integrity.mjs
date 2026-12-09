import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const ROOT = process.cwd()

function listFiles(dir, ext = '.tsx') {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(full, ext))
    else if (entry.name.endsWith(ext) || entry.name.endsWith('.ts')) out.push(full)
  }
  return out
}

function collectImportedTargets(files) {
  const targets = new Set()
  const importRe = /(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g
  for (const f of files) {
    const dir = dirname(f.path)
    for (const m of f.text.matchAll(importRe)) {
      const base = resolve(dir, m[1]).replace(/\.(ts|tsx|js|jsx)$/, '')
      targets.add(base)
    }
  }
  return targets
}

function matchRoute(targetPath, routePatterns) {
  const clean = targetPath.split('?')[0].split('#')[0]
  return routePatterns.some(pat => {
    if (pat === '*') return false
    const patSegs = pat.split('/').filter(Boolean)
    const tgtSegs = clean.split('/').filter(Boolean)
    if (patSegs.length !== tgtSegs.length) return false
    return patSegs.every((seg, i) => seg.startsWith(':') || seg === tgtSegs[i])
  })
}

// Pre-existing components only referenced in tests/e2e/ (not wired into src/ UI yet); flagged as warnings until wired or removed.
const KNOWN_ORPHANED_COMPONENTS = new Set([
  'src/components/ExplainerPlayer.tsx',
  'src/components/importers.ts',
])

export function auditAppIntegrity(root = ROOT) {
  const problems = []
  const warnings = []
  const appPath = join(root, 'src/App.tsx')
  const appSrc = readFileSync(appPath, 'utf8')
  const allSrcFiles = listFiles(join(root, 'src')).map(f => ({ path: f, text: readFileSync(f, 'utf8') }))

  // 1. Collect all <Route path="..."> patterns
  const routePatterns = [...appSrc.matchAll(/<Route\s+path="([^"]+)"/g)].map(m => m[1])

  // 2. Verify every file in src/pages/*.tsx is imported somewhere in src/ (App.tsx or another page/component)
  const importedFromSrc = collectImportedTargets(allSrcFiles)
  const pageFiles = readdirSync(join(root, 'src/pages')).filter(f => f.endsWith('.tsx'))
  for (const file of pageFiles) {
    const stem = resolve(root, 'src/pages', file.replace(/\.tsx$/, ''))
    if (!importedFromSrc.has(stem)) problems.push(`Orphaned page: src/pages/${file} is not imported anywhere in src/`)
  }

  // 3. Verify every component in src/components/*.{ts,tsx} is imported somewhere in src/ or tests/
  const compFiles = readdirSync(join(root, 'src/components')).filter(f => /\.(ts|tsx)$/.test(f))
  const testFiles = listFiles(join(root, 'tests')).map(f => ({ path: f, text: readFileSync(f, 'utf8') }))
  const importedAnywhere = collectImportedTargets([...allSrcFiles, ...testFiles])
  for (const file of compFiles) {
    const stem = resolve(root, 'src/components', file.replace(/\.(ts|tsx)$/, ''))
    if (!importedAnywhere.has(stem)) {
      const rel = `src/components/${file}`
      if (KNOWN_ORPHANED_COMPONENTS.has(rel)) warnings.push(`Orphaned component (not wired into src/ UI): ${rel}`)
      else problems.push(`Orphaned component: ${rel} is not imported anywhere`)
    }
  }

  // 4. Verify static navigation & CommandK links in App.tsx resolve to a defined <Route>
  const staticTargets = new Set()
  for (const m of appSrc.matchAll(/(?:to|NavLink\s+to)=["'](\/[^"']*)["']/g)) staticTargets.add(m[1])
  for (const m of appSrc.matchAll(/to:\s*["'](\/[^"']*)["']/g)) staticTargets.add(m[1])
  for (const m of appSrc.matchAll(/\[\s*'(\/[^']+)'\s*,\s*'[^']+'\s*\]/g)) staticTargets.add(m[1])

  for (const target of staticTargets) {
    if (!matchRoute(target, routePatterns)) {
      problems.push(`Broken navigation target in src/App.tsx: "${target}" does not match any <Route>`)
    }
  }

  return { pages: pageFiles.length, components: compFiles.length, routes: routePatterns.length, links: staticTargets.size, problems, warnings }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = auditAppIntegrity()
  console.log(`integrity: ${res.pages} pages, ${res.components} components, ${res.routes} routes, ${res.links} nav links`)
  if (res.warnings.length) console.warn(res.warnings.join('\n'))
  if (res.problems.length) {
    console.error(res.problems.join('\n'))
    process.exitCode = 1
  }
}
