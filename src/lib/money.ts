/** Tiền luôn là số nguyên (đơn vị đồng). Chỉ format ở lớp hiển thị. */

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const plain = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

/** 800000 -> "800.000 ₫" */
export function formatVND(amount: number): string {
  return vnd.format(Math.round(amount))
}

/** 800000 -> "800.000đ" (dùng trong tin nhắn gửi phụ huynh) */
export function formatVNDShort(amount: number): string {
  return `${plain.format(Math.round(amount))}đ`
}

/** "800.000" | "800,000đ" | "800k" -> 800000. Trả về null nếu không hợp lệ. */
export function parseVND(input: string): number | null {
  const trimmed = input.trim().toLowerCase()
  if (!trimmed) return null
  const thousands = /^(\d+(?:[.,]\d+)?)\s*k$/.exec(trimmed)
  if (thousands) {
    const value = Number(thousands[1].replace(',', '.')) * 1000
    return Number.isFinite(value) ? Math.round(value) : null
  }
  const digits = trimmed.replace(/[^\d]/g, '')
  if (!digits) return null
  const value = Number(digits)
  return Number.isSafeInteger(value) ? value : null
}
