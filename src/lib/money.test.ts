import { describe, expect, it } from 'vitest'
import { formatVNDShort, parseVND } from './money'

describe('parseVND', () => {
  it('đọc các kiểu nhập phổ biến', () => {
    expect(parseVND('800000')).toBe(800_000)
    expect(parseVND('800.000')).toBe(800_000)
    expect(parseVND('800,000đ')).toBe(800_000)
    expect(parseVND('100k')).toBe(100_000)
    expect(parseVND('1.5k')).toBe(1_500)
    expect(parseVND(' 120 K ')).toBe(120_000)
  })

  it('trả null khi không hợp lệ', () => {
    expect(parseVND('')).toBeNull()
    expect(parseVND('abc')).toBeNull()
  })
})

describe('formatVNDShort', () => {
  it('định dạng kiểu Việt Nam', () => {
    expect(formatVNDShort(800_000)).toBe('800.000đ')
    expect(formatVNDShort(1_250_000)).toBe('1.250.000đ')
  })
})
