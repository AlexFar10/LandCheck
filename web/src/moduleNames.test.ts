import { describe, expect, it } from 'vitest'

// Windows and macOS file systems ignore case, and imports here omit the
// extension. Two modules such as `Legend.tsx` and `legend.ts` then resolve to
// the same file there, while Linux and CI keep them apart. This test fails on
// every system when two module names differ only by case.
const sourceFiles = Object.keys(import.meta.glob('./**/*.{ts,tsx,js,jsx}'))

function caseClashes(paths: string[]): string[][] {
  const byKey = new Map<string, Set<string>>()
  for (const path of paths) {
    const withoutExtension = path.replace(/\.(tsx?|jsx?)$/, '')
    const key = withoutExtension.toLowerCase()
    const names = byKey.get(key) ?? new Set<string>()
    names.add(withoutExtension)
    byKey.set(key, names)
  }
  return [...byKey.values()].filter((names) => names.size > 1).map((names) => [...names].sort())
}

describe('module names', () => {
  it('finds the source files', () => {
    // The glob leaves out the file that calls it, so check for another one.
    expect(sourceFiles).toContain('./App.tsx')
    expect(sourceFiles).toContain('./legendStyle.ts')
  })

  it('detects names that differ only by case', () => {
    expect(caseClashes(['./Legend.tsx', './legend.ts', './App.tsx'])).toEqual([['./Legend', './legend']])
  })

  it('has no two modules whose names differ only by case', () => {
    expect(caseClashes(sourceFiles)).toEqual([])
  })
})
