// Renders compose.html frame by frame: every frame is render(t), a pure function of time.
const { chromium } = require('playwright')
const path = require('path')
const mode = process.argv[2] // 'stills' or 'frames'
const out = process.argv[3]
const times = mode === 'stills' ? process.argv.slice(4).map(Number) : null
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  await page.goto('file://' + path.resolve(__dirname, 'compose.html'))
  await page.evaluate(() => window.ready())
  const fps = 30, total = 60 * fps
  const list = times ? times.map((t) => [t, `${out}/still-${t.toFixed(3)}.jpg`]) : [...Array(total).keys()].map((i) => [i / fps, `${out}/f${String(i).padStart(5, '0')}.jpg`])
  let n = 0
  for (const [t, file] of list) {
    await page.evaluate((t) => window.render(t), t)
    await page.screenshot({ path: file, type: 'jpeg', quality: 93 })
    if (++n % 150 === 0) console.log('frame', n)
  }
  await browser.close()
  console.log('done', n)
})()
