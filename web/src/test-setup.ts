import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // The app keeps its view in the address (viewLink.ts). Each test starts from a clean one.
  window.history.replaceState(null, '', '/')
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
