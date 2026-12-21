import { describe, expect, it } from 'vitest'
import { buildTransferContent, calculateFee, formatPeriod, invoiceTotal } from './fee'

describe('calculateFee – theo buổi', () => {
  const base = { feeType: 'per_session' as const, classFee: 100_000, customFee: null, chargeAbsent: true }

  it('tính cả buổi vắng không phép khi chargeAbsent = true', () => {
    const r = calculateFee({ ...base, attendance: ['present', 'present', 'absent', 'excused'] })
    expect(r).toEqual({ presentCount: 2, billableCount: 3, amount: 300_000 })
  })

  it('không tính buổi vắng khi chargeAbsent = false', () => {
    const r = calculateFee({ ...base, chargeAbsent: false, attendance: ['present', 'absent', 'absent'] })
    expect(r.amount).toBe(100_000)
  })

  it('buổi vắng có phép không bao giờ tính tiền', () => {
    expect(calculateFee({ ...base, attendance: ['excused', 'excused'] }).amount).toBe(0)
  })

  it('học phí riêng thay đơn giá lớp', () => {
    expect(calculateFee({ ...base, customFee: 80_000, attendance: ['present', 'present'] }).amount).toBe(160_000)
  })

  it('học sinh vào lớp giữa tháng chỉ tính các buổi đã có điểm danh', () => {
    // 8 buổi trong tháng nhưng em vào lớp từ buổi thứ 5 → chỉ có 4 bản ghi điểm danh
    const r = calculateFee({ ...base, attendance: ['present', 'present', 'present', 'present'] })
    expect(r.amount).toBe(400_000)
  })

  it('từ chối đơn giá không hợp lệ', () => {
    expect(() => calculateFee({ ...base, classFee: -1, attendance: [] })).toThrow()
    expect(() => calculateFee({ ...base, classFee: 1.5, attendance: [] })).toThrow()
  })
})

describe('calculateFee – theo tháng', () => {
  const base = { feeType: 'per_month' as const, classFee: 800_000, customFee: null, chargeAbsent: true }

  it('cố định theo tháng, không phụ thuộc số buổi', () => {
    const r = calculateFee({ ...base, attendance: ['present', 'absent', 'excused'] })
    expect(r.amount).toBe(800_000)
    expect(r.presentCount).toBe(1)
  })

  it('không học buổi nào thì không thu', () => {
    expect(calculateFee({ ...base, attendance: [] }).amount).toBe(0)
  })

  it('học phí riêng theo tháng', () => {
    expect(calculateFee({ ...base, customFee: 600_000, attendance: ['present'] }).amount).toBe(600_000)
  })
})

describe('invoiceTotal', () => {
  it('cộng điều chỉnh, không âm', () => {
    expect(invoiceTotal(800_000, -50_000)).toBe(750_000)
    expect(invoiceTotal(800_000, 30_000)).toBe(830_000)
    expect(invoiceTotal(100_000, -200_000)).toBe(0)
  })
})

describe('buildTransferContent', () => {
  it('chuẩn hóa nội dung chuyển khoản', () => {
    expect(buildTransferContent('AN042', '2026-12')).toBe('HP AN042 T12')
    expect(buildTransferContent('hs-007', '2026-03')).toBe('HP HS007 T3')
    expect(buildTransferContent('Đức01', '2026-01')).toBe('HP DUC01 T1')
  })

  it('không quá 25 ký tự', () => {
    expect(buildTransferContent('A'.repeat(40), '2026-12').length).toBeLessThanOrEqual(25)
  })
})

describe('formatPeriod', () => {
  it('hiển thị tháng tiếng Việt', () => {
    expect(formatPeriod('2026-12')).toBe('tháng 12/2026')
    expect(formatPeriod('2026-03')).toBe('tháng 3/2026')
  })
})
