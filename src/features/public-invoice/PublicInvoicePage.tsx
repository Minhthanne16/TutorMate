import { useParams } from 'react-router-dom'
import { BookOpenCheck, CheckCircle2 } from 'lucide-react'
import { Badge, Card, CardContent, Skeleton } from '@/components/ui/primitives'
import { EmptyState, MoneyText } from '@/components/common'
import { QrPayment } from '@/components/QrPayment'
import { formatDayShort } from '@/lib/date'
import { formatPeriod, invoiceTotal } from '@/lib/fee'
import { formatVNDShort } from '@/lib/money'
import { cn } from '@/lib/utils'
import { usePublicInvoice } from '@/features/invoices/api'

const SESSION_LABEL = {
  present: { text: 'Có mặt', className: 'bg-success-soft text-success' },
  absent: { text: 'Vắng', className: 'bg-destructive-soft text-destructive' },
  excused: { text: 'Có phép', className: 'bg-warning-soft text-warning' },
} as const

/**
 * Trang công khai cho phụ huynh (/p/:token): không cần đăng nhập, không có menu app giáo viên.
 * Dữ liệu lấy qua RPC get_public_invoice – không chứa SĐT phụ huynh.
 */
export function PublicInvoicePage() {
  const { token = '' } = useParams()
  const invoice = usePublicInvoice(token)

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 py-6">
      <header className="mb-5 flex items-center justify-center gap-2 text-muted-foreground">
        <BookOpenCheck className="size-5 text-primary" />
        <span className="text-sm font-medium">Thông báo học phí</span>
      </header>

      {invoice.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-72" />
        </div>
      ) : !invoice.data ? (
        <EmptyState
          illustration="invoices"
          title="Không tìm thấy hóa đơn"
          description="Link có thể đã sai. Vui lòng liên hệ giáo viên để nhận link mới."
        />
      ) : (
        (() => {
          const inv = invoice.data
          const total = invoiceTotal(inv.amount, inv.adjustment)
          const paid = inv.status === 'paid'
          const hasBank = Boolean(inv.bank_short_name && inv.account_no)
          return (
            <div className="flex flex-col gap-4">
              <Card>
                <CardContent className="pt-5 text-center">
                  <p className="text-sm text-muted-foreground">{inv.teacher_name}</p>
                  <h1 className="mt-1 text-xl font-bold">{inv.student_name}</h1>
                  <p className="text-sm text-muted-foreground">
                    {inv.class_name} · {formatPeriod(inv.period)}
                  </p>
                  <MoneyText amount={total} className="mt-4 block text-4xl font-bold text-primary" />
                  <p className="mt-1 text-sm text-muted-foreground">
                    {inv.sessions_count} buổi · {formatVNDShort(inv.amount)}
                    {inv.adjustment !== 0 &&
                      ` ${inv.adjustment > 0 ? '+' : '−'} ${formatVNDShort(Math.abs(inv.adjustment))}`}
                  </p>
                  {paid && (
                    <Badge variant="success" className="mt-3 text-sm">
                      <CheckCircle2 className="size-4" />
                      Đã thanh toán – cảm ơn anh/chị!
                    </Badge>
                  )}
                  {inv.note && <p className="mt-4 rounded-md bg-muted p-3 text-left text-sm">{inv.note}</p>}
                </CardContent>
              </Card>

              {!paid && (
                <Card>
                  <CardContent className="pt-5">
                    {hasBank ? (
                      <QrPayment
                        bankShortName={inv.bank_short_name!}
                        accountNo={inv.account_no!}
                        accountName={inv.account_name ?? ''}
                        amount={total}
                        content={inv.transfer_content}
                      />
                    ) : (
                      <p className="text-center text-sm text-muted-foreground">
                        Giáo viên chưa cập nhật tài khoản nhận tiền. Vui lòng liên hệ trực tiếp.
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {inv.sessions.length > 0 && (
                <Card>
                  <CardContent className="pt-5">
                    <p className="mb-3 font-semibold">Chi tiết buổi học</p>
                    <ul className="grid grid-cols-3 gap-2">
                      {inv.sessions.map((s, i) => (
                        <li
                          key={`${s.date}-${i}`}
                          className={cn('rounded-md px-2 py-1.5 text-center text-xs', SESSION_LABEL[s.status].className)}
                        >
                          <span className="block font-semibold">{formatDayShort(s.date)}</span>
                          {SESSION_LABEL[s.status].text}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              <p className="text-center text-xs text-muted-foreground">Tạo bởi Sổ Lớp</p>
            </div>
          )
        })()
      )}
    </div>
  )
}
