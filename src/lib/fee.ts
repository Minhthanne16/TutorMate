/**
 * Hàm tính học phí thuần (không gọi DB) – có unit test trong fee.test.ts.
 * Quy tắc xem mục "Mô hình dữ liệu" trong kế hoạch MVP.
 */
import { removeDiacritics } from './utils'

export type FeeType = 'per_session' | 'per_month'
export type AttendanceStatus = 'present' | 'excused' | 'absent'

export interface FeeInput {
  feeType: FeeType
  /** Đơn giá của lớp (đồng / buổi hoặc đồng / tháng) */
  classFee: number
  /** Học phí riêng của học sinh trong lớp này, null = dùng đơn giá lớp */
  customFee: number | null
  /** Có tính tiền buổi vắng không phép không */
  chargeAbsent: boolean
  /** Trạng thái điểm danh của học sinh ở các buổi đã học (không tính buổi bị hủy) trong kỳ */
  attendance: AttendanceStatus[]
}

export interface FeeResult {
  /** Số buổi có mặt */
  presentCount: number
  /** Số buổi bị tính tiền */
  billableCount: number
  /** Số tiền (chưa gồm điều chỉnh) */
  amount: number
}

export function calculateFee(input: FeeInput): FeeResult {
  const unit = input.customFee ?? input.classFee
  if (!Number.isInteger(unit) || unit < 0) throw new Error('Đơn giá phải là số nguyên không âm')

  const presentCount = input.attendance.filter((s) => s === 'present').length
  const absentCount = input.attendance.filter((s) => s === 'absent').length
  const billableCount = presentCount + (input.chargeAbsent ? absentCount : 0)

  if (input.feeType === 'per_month') {
    // Học phí cố định theo tháng; học sinh không có buổi nào trong kỳ thì không thu.
    const amount = input.attendance.length > 0 ? unit : 0
    return { presentCount, billableCount, amount }
  }

  return { presentCount, billableCount, amount: billableCount * unit }
}

/** Tổng phải trả = amount + adjustment, không âm. */
export function invoiceTotal(amount: number, adjustment: number): number {
  return Math.max(0, amount + adjustment)
}

/**
 * Nội dung chuyển khoản chuẩn hóa: "HP AN042 T12".
 * Không dấu, chữ in hoa, chỉ chữ/số/khoảng trắng, tối đa 25 ký tự
 * (để ngân hàng không cắt và sau này đối soát tự động được).
 */
export function buildTransferContent(studentCode: string, period: string): string {
  const month = Number(period.split('-')[1])
  const code = removeDiacritics(studentCode).toUpperCase().replace(/[^A-Z0-9]/g, '')
  return `HP ${code} T${month}`.slice(0, 25)
}

/** "2026-12" -> "tháng 12/2026" */
export function formatPeriod(period: string): string {
  const [year, month] = period.split('-')
  return `tháng ${Number(month)}/${year}`
}
