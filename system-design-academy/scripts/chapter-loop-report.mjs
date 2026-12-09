import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

// Generate a local verification artifact; never replace an existing report.
const output = process.argv[2]
if (!output) throw new Error('Usage: node scripts/chapter-loop-report.mjs <new-output.html>')
const base = 'http://127.0.0.1:4311'
const esc = value => String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char])
const link = (url, label) => `<a href="${esc(base + url)}">${esc(label)}</a>`
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { GUIDES, TRACKS } = await server.ssrLoadModule('/src/content/index.ts')
  const { chapterPractice } = await server.ssrLoadModule('/src/content/coverage/chapter-practice.ts')
  const totals = { chapters: 0, live: 0, simulator: 0, scenario: 0, evaluated: 0 }
  const tracks = TRACKS.map(track => {
    const guides = GUIDES.filter(guide => guide.track === track.id)
    let live = 0
    const body = guides.map(guide => {
      const rows = guide.chapters.map(chapter => {
        totals.chapters++
        const learn = `/learn/${guide.slug}#${chapter.id}`
        const practice = chapterPractice(`${guide.slug}/${chapter.id}`)
        if (!practice) return `<tr><td>${link(learn, chapter.title)}</td><td>Planned; not chapter-linked yet</td><td>—</td><td>—</td></tr>`
        live++
        totals.live++
        const simulator = practice.kind === 'reuse'
        totals[simulator ? 'simulator' : 'scenario']++
        if (!simulator && practice.evaluated) totals.evaluated++
        const type = simulator ? 'Simulator check' : practice.evaluated ? 'Computed dataset check' : 'Choice-based repair scenario'
        return `<tr><td>${link(learn, chapter.title)}</td><td>${type}</td><td>${link(practice.fixUrl, 'Fix')}</td><td>${link(practice.reviewUrl, 'Review')}</td></tr>`
      }).join('')
      return `<details><summary>${esc(guide.group)} / ${esc(guide.title)} · ${guide.chapters.length} chapters</summary><table><thead><tr><th>Learn</th><th>Check type</th><th>Fix</th><th>Review</th></tr></thead><tbody>${rows}</tbody></table></details>`
    }).join('')
    const count = guides.reduce((sum, guide) => sum + guide.chapters.length, 0)
    return { id: track.id, label: track.short, live, count, body }
  })
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Academy chapter coverage: verification URLs</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:76rem;margin:auto;padding:1.5rem;color:#142231;background:#f7f9fc}a{color:#15549e}details{background:white;border:1px solid #cdd7e3;border-radius:.5rem;padding:.6rem 1rem;margin:.5rem 0;overflow:auto}summary{cursor:pointer;font-weight:600}th,td{text-align:left;padding:.35rem .7rem;border-bottom:1px solid #cdd7e3}table{width:100%;border-collapse:collapse}section{margin-top:2rem}</style><main><h1>Learn → Fix → Review: chapter coverage</h1><p>${totals.live}/${totals.chapters} chapters have live local loops. ${totals.simulator} simulator checkpoints, ${totals.scenario - totals.evaluated} choice-based repair scenarios, ${totals.evaluated} computed dataset checks.</p><p>Start in Learn, click Try the fix, submit an incorrect repair or broken design, then click Review my mistakes. Review shows the saved failed check and a Retry the fix link. A successful repair returns to Learn.</p><p>Scenario answers are checked against their stated conditions, not a live service. Computed cases use controlled data for validation, drift, retrieval and regression. No models are trained or external services invoked.</p><ul>${tracks.map(track => `<li><a href="#${track.id}">${esc(track.label)}</a>: ${track.live}/${track.count} chapters</li>`).join('')}</ul>${tracks.map(track => `<section id="${track.id}"><h2>${esc(track.label)} · ${track.live}/${track.count} live</h2>${track.body}</section>`).join('')}</main></html>`
  await writeFile(output, html, { flag: 'wx' })
  console.log(JSON.stringify({ output, ...totals, tracks: tracks.map(({ id, live, count }) => ({ id, live, count })) }))
} finally {
  await server.close()
}
