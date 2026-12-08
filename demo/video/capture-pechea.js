// Captures the two Pechea village shots (05a, 05b) again, after the main capture.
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
      if (!root) return
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.includes(email)) n.nodeValue = n.nodeValue.replace(email, 'analyst@insurer.example')
    }
    new MutationObserver(() => swap(document.body)).observe(document, { subtree: true, childList: true, characterData: true })
  }, EMAIL)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: dir + name + '.png' }); console.log('shot', name) }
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
  await page.goto(B + '/')
  await page.getByLabel('Email').first().fill(EMAIL)
  await page.getByLabel('Password').first().fill(PASS)
  await page.getByRole('form', { name: 'Sign in' }).getByRole('button', { name: 'Sign in' }).click()
  await cb(/15 Sep 2024/).waitFor({ timeout: 30000 })
  await page.waitForTimeout(3000)
  await cb(/15 Sep 2024/).click()
  await cb(/Land Check Sentinel-1 \(14 Sep 2024\)/).click()
  await page.waitForTimeout(1500)
  const input = page.getByRole('search').getByRole('searchbox').or(page.getByRole('search').getByRole('textbox')).first()
  await input.fill('Pechea, Galați')
  await page.getByRole('search').getByRole('button', { name: 'Search' }).click()
  await page.waitForTimeout(4000)
  await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, { timeout: 60000 })
  await page.waitForTimeout(2500)
  await shot('05a-s1-2024')
  meta['05b_click'] = { x: 1219, y: 574 }
  await page.mouse.click(1219, 574)
  await page.waitForTimeout(3500)
  await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, { timeout: 60000 })
  await shot('05b-s1-2024-click')
  console.log(JSON.stringify(meta))
  await browser.close()
})()
