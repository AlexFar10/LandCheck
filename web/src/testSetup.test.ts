import { getConfig } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WAIT_FOR_MS } from './test-setup'

// The Docker build runs these tests next to pytest on the deploy server, so a wait gets the time a
// slow server needs (#115).
describe('test setup', () => {
  it('lets findBy and waitFor wait 5 s, not the 1 s default', () => {
    expect(WAIT_FOR_MS).toBe(5000)
    expect(getConfig().asyncUtilTimeout).toBe(WAIT_FOR_MS)
  })
})
