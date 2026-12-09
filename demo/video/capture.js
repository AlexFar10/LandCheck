// Captures real Land Check states from the deployed app for the brag video.
const { chromium } = require('playwright')
const fs = require('fs')
const dir = process.argv[2]
// The app's address and a test account come from the environment, never from this file:
//   LC_BASE_URL=https://… LC_EMAIL=… LC_PASS=… node capture.js shots/
const need = (name) => { const v = process.env[name]; if (!v) throw new Error(`Set ${name}`); return v }
const B = need('LC_BASE_URL').replace(/\/$/, '')
const EMAIL = need('LC_EMAIL')
const PASS = need('LC_PASS')
const meta = {}
const project = (lng, lat, z) => { const s = 512 * 2 ** z, r = (lat * Math.PI) / 180; return [((lng + 180) / 360) * s, (0.5 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / (2 * Math.PI)) * s] }
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, ignoreHTTPSErrors: process.env.LC_INSECURE === '1' })
  // The video is made to be shared: show a placeholder account, never the real one.
  await ctx.addInitScript((email) => {
    const swap = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.includes(email)) n.nodeValue = n.nodeValue.replace(email, 'analyst@insurer.example')
    }
    new MutationObserver(() => swap(document.body)).observe(document, { subtree: true, childList: true, characterData: true })
  }, EMAIL)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  // Sample data must never appear as a result (AGENTS.md rule 6): stop instead of filming it.
  const noSample = async () => {
    if ((await page.content()).includes('SAMPLE DATA')) throw new Error('The app shows SAMPLE DATA: stop, it must serve a real dataset')
  }
  const shot = async (name) => { await page.waitForTimeout(400); await noSample(); await page.screenshot({ path: dir + name + '.png' }); console.log('shot', name) }
  const box = async (loc) => { const b = await loc.boundingBox(); return b && { x: b.x, y: b.y, w: b.width, h: b.height } }
  const mapClick = async (name, lng, lat, z = 11, c = [27.8, 45.63]) => {
    const m = await page.locator('main canvas').boundingBox()
    const [cx, cy] = project(c[0], c[1], z), [px, py] = project(lng, lat, z)
    const p = { x: m.x + m.width / 2 + (px - cx), y: m.y + m.height / 2 + (py - cy) }
    meta[name + '_click'] = p
    await page.mouse.click(p.x, p.y)
    await page.waitForTimeout(3000)
  }
  const cb = (re) => page.getByRole('checkbox', { name: re })
  const home = async () => {
    await page.goto(B + '/')
    await cb(/15 Sep 2024/).waitFor({ timeout: 30000 })
    await page.waitForTimeout(5000)
  }
  // Sign-in screen with a placeholder email typed in, then the real sign-in.
  await page.goto(B + '/')
  await page.getByLabel('Email').first().fill('analyst@insurer.example')
  await shot('00-signin')
  await page.getByLabel('Email').first().fill(EMAIL)
  await page.getByLabel('Password').first().fill(PASS)
  await page.getByRole('form', { name: 'Sign in' }).getByRole('button', { name: 'Sign in' }).click()
  await cb(/15 Sep 2024/).waitFor({ timeout: 30000 })
  await page.waitForTimeout(6000)
  await shot('01-home')
  meta.search = await box(page.getByRole('search'))
  meta.searchInput = await box(page.getByRole('search').getByRole('searchbox').or(page.getByRole('search').getByRole('textbox')).first())
  meta.evidence = await box(page.getByRole('complementary', { name: 'Evidence' }))
  meta.layers = await box(page.locator('aside').first())
  meta.map = await box(page.locator('main canvas'))
  // Flood: observed, inside coverage with nothing mapped, outside coverage.
  await mapClick('02-flood', 27.6918, 45.5561); await shot('02-flood')
  await mapClick('03-inside', 27.7520, 45.6380); await shot('03-inside')
  await mapClick('04-outside', 27.8900, 45.6300); await shot('04-outside')
  // Our own Sentinel-1 2024 layer, drawn from its 10 m pixels, around Pechea village.
  await home()
  await cb(/15 Sep 2024/).click()
  await cb(/Land Check Sentinel-1 \(14 Sep 2024\)/).click()
  await page.waitForTimeout(1500)
  const input = page.getByRole('search').getByRole('searchbox').or(page.getByRole('search').getByRole('textbox')).first()
  await input.fill('Pechea, Galați')
  await page.getByRole('search').getByRole('button', { name: 'Search' }).click()
  await page.waitForTimeout(6000)
  await shot('05-s1-2024')
  // Summer vegetation 2024: one card for the eight years, with a year picker (#130). The picker
  // is buttons on dev and a radio group after #134, so either is accepted.
  await home()
  await cb(/15 Sep 2024/).click()
  await cb(/Summer vegetation \(NDVI\)/).click()
  const years = page.getByRole('group', { name: /^Year: Summer vegetation/ }).or(page.getByRole('radiogroup', { name: /^Year: Summer vegetation/ }))
  await years.getByRole('button', { name: '2024' }).or(years.getByRole('radio', { name: '2024' })).click()
  await page.waitForTimeout(3000)
  await mapClick('07-veg', 27.7700, 45.6050); await shot('07-veg')
  // Ground movement: address search in Galați, then the PDF export.
  await home()
  await cb(/15 Sep 2024/).click()
  await cb(/Ground movement/).click()
  await page.waitForTimeout(2500)
  await shot('08-ground-before')
  await input.fill('Micro 14, Galați')
  await page.getByRole('search').getByRole('button', { name: 'Search' }).click()
  await page.waitForTimeout(6000)
  await shot('09-ground-search')
  meta.exportBtn = await box(page.getByRole('button', { name: 'Export PDF' }))
  const details = page.getByRole('complementary', { name: 'Evidence' }).getByRole('button', { name: /Details/ }).last()
  if (await details.count()) { await details.click(); await page.waitForTimeout(800) }
  await shot('10-ground-details')
  await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1 } })
  await page.getByRole('button', { name: 'Export PDF' }).click()
  await page.waitForTimeout(300)
  await shot('11-export-dialog')
  await page.waitForFunction(() => window.__printed, null, { timeout: 70000 })
  await page.emulateMedia({ media: 'print' })
  await page.setViewportSize({ width: 1100, height: 1500 })
  await page.waitForTimeout(1500)
  await page.locator('article[aria-label="Evidence report"]').screenshot({ path: dir + '12-report.png' })
  console.log('shot 12-report')
  fs.writeFileSync(dir + 'meta.json', JSON.stringify(meta, null, 1))
  await browser.close()
})()
