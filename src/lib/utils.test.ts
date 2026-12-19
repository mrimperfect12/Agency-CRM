import { describe, expect, it } from 'vitest'
import { escapeLike } from './utils'

describe('escapeLike', () => {
  it('empty', () => {
    expect(escapeLike('')).toBe('')
  })
  it('percent', () => {
    expect(escapeLike('a%b')).toBe('a\\%b')
  })
  it('underscore', () => {
    expect(escapeLike('a_b')).toBe('a\\_b')
  })
  it('backslash', () => {
    expect(escapeLike('a\\b')).toBe('a\\\\b')
  })
  it('truncates to 100', () => {
    const long = 'a'.repeat(300)
    expect(escapeLike(long).length).toBe(100)
  })
})