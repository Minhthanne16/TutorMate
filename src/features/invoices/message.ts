import { formatPeriod, invoiceTotal } from '@/lib/fee'
import { formatVNDShort } from '@/lib/money'
import type { InvoiceWithRefs } from './api'

// Để ở đây thay vì api.ts: trang phụ huynh dùng QrPayment -> copyText, không được kéo supabase-js vào bundle.
export function publicInvoiceUrl(token: string): string {
  return `${window.location.origin}/p/${token}`
}

/** Tin nhắn soạn sẵn để giáo viên dán vào Zalo. */
export function buildParentMessage(invoice: InvoiceWithRefs): string {
  const greeting = invoice.student.parent_name ? `Chào ${invoice.student.parent_name}` : 'Chào anh/chị'
  const total = formatVNDShort(invoiceTotal(invoice.amount, invoice.adjustment))
  const sessions = invoice.sessions_count > 0 ? ` (${invoice.sessions_count} buổi)` : ''
  return `${greeting}, học phí ${formatPeriod(invoice.period)} lớp ${invoice.class.name} của ${invoice.student.full_name} là ${total}${sessions}. Chi tiết và mã QR chuyển khoản: ${publicInvoiceUrl(invoice.public_token)}`
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
