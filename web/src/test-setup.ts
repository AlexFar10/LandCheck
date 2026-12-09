import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { writeGuide } from './tourStorage'

// The guided manual opens on a first visit (#137) and would sit over every App test. Each test
// starts as a browser that saw it just now; the guide's own tests clear this.
beforeEach(() => {
  writeGuide({ lastShown: Date.now(), remind: true })
})

afterEach(() => {
  cleanup()
  // The app keeps its view in the address (viewLink.ts). Each test starts from a clean one.
  window.history.replaceState(null, '', '/')
  try {
    window.localStorage.clear()
  } catch {
    // A test that blocks storage has its own clean-up.
  }
})

// findBy* and waitFor give up after 1 s by default. In the Docker build the web tests share the
// CPU with pytest, and a correct test can wait longer than that (#115). A real failure still
// fails, only later.
export const WAIT_FOR_MS = 5000
configure({ asyncUtilTimeout: WAIT_FOR_MS })

// jsdom has no showModal or close.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function () {
    if (this.open) throw new DOMException('Already open', 'InvalidStateError')
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}
