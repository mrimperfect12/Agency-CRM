import { describe, expect, it } from 'vitest'
import { escapeCsvCell } from './csv'

describe('escapeCsvCell', () => {
  it('passes normal text through', () => {
    expect(escapeCsvCell('hello')).toBe('hello')
  })
  it('quotes commas', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"')
  })
  it('escapes quotes', () => {
    expect(escapeCsvCell('a"b')).toBe('"a""b"')
  })
  it('quotes newlines', () => {
    expect(escapeCsvCell('a\nb')).toBe('"a\nb"')
  })
  it('prefixes formula strings', () => {
    expect(escapeCsvCell('=1+1')).toBe("'=1+1")
  })
  it('prefixes plus strings', () => {
    expect(escapeCsvCell('+1')).toBe("'+1")
  })
  it('prefixes minus strings', () => {
    expect(escapeCsvCell('-1')).toBe("'-1")
  })
  it('prefixes at strings', () => {
    expect(escapeCsvCell('@sum')).toBe("'@sum")
  })
  it('keeps negative numbers', () => {
    expect(escapeCsvCell(-5)).toBe('-5')
  })
  it('handles null and undefined', () => {
    expect(escapeCsvCell(null)).toBe('')
    expect(escapeCsvCell(undefined)).toBe('')
  })
  it('truncates? no', () => {
    expect(escapeCsvCell('x')).toBe('x')
  })
})