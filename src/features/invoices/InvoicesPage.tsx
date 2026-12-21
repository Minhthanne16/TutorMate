import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle2, ChevronRight, Copy, RefreshCw, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, NativeSelect, Skeleton } from '@/components/ui/primitives'
import { EmptyState, ErrorBox, MoneyText, PageHeader, Spinner } from '@/components/common'
import { cn } from '@/lib/utils'
import { currentPeriod, recentPeriods } from '@/lib/date'
import { formatPeriod, invoiceTotal } from '@/lib/fee'
import { useClasses } from '@/features/classes/api'
import { useGenerateInvoices, useInvoices, useSetInvoiceStatus, type InvoiceWithRefs } from './api'
import { buildParentMessage, copyText } from './message'

type StatusFilter = 'unpaid' | 'paid' | 'all'

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'unpaid', label: 'Chưa thu' },
  { value: 'paid', label: 'Đã thu' },
  { value: 'all', label: 'Tất cả' },
]

export function InvoicesPage() {
  const [params, setParams] = useSearchParams()
  const period = params.get('period') ?? currentPeriod()
  const classId = params.get('class') ?? 'all'
  const status = (params.get('status') as StatusFilter | null) ?? 'all'

  const classes = useClasses()
  const invoices = useInvoices(period, classId)
  const generate = useGenerateInvoices()
  const setStatus = useSetInvoiceStatus()

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
  }

  const visible = useMemo(
    () => (invoices.data ?? []).filter((i) => status === 'all' || i.status === status),
    [invoices.data, status],
  )

  const summary = useMemo(() => {
    let paid = 0
    let unpaid = 0
    for (const i of invoices.data ?? []) {
      const t = invoiceTotal(i.amount, i.adjustment)
      if (i.status === 'paid') paid += t
      else unpaid += t
    }
    return { paid, unpaid }
  }, [invoices.data])

  function runGenerate() {
    const ids = classId === 'all' ? (classes.data ?? []).map((c) => c.id) : [classId]
    if (ids.length === 0) return toast.error('Chưa có lớp nào để tạo học phí')
    generate.mutate(
      { classIds: ids, period },
      {
        onSuccess: (r) => {
          const parts = []
          if (r.created) parts.push(`tạo mới ${r.created}`)
          if (r.updated) parts.push(`cập nhật ${r.updated}`)
          if (r.skippedPaid) parts.push(`giữ nguyên ${r.skippedPaid} đã thu`)
          toast.success(parts.length ? `Học phí: ${parts.join(', ')}` : 'Chưa có buổi học nào được điểm danh trong tháng')
        },
        onError: (e) => toast.error(e.message),
      },
    )
  }

  function markPaid(inv: InvoiceWithRefs, paid: boolean) {
    setStatus.mutate(
      { id: inv.id, status: paid ? 'paid' : 'unpaid' },
      {
        onSuccess: () =>
          toast.success(paid ? `Đã thu học phí ${inv.student.full_name}` : `Đã chuyển về chưa thu`, {
            duration: 5000,
            action: {
              label: 'Hoàn tác',
              onClick: () => setStatus.mutate({ id: inv.id, status: paid ? 'unpaid' : 'paid' }),
            },
          }),
        onError: (e) => toast.error(e.message),
      },
    )
  }

  async function copyMessage(inv: InvoiceWithRefs) {
    const ok = await copyText(buildParentMessage(inv))
    if (ok) toast.success('Đã copy tin nhắn, dán vào Zalo để gửi phụ huynh')
    else toast.error('Không copy được, hãy mở chi tiết hóa đơn để copy link')
  }

  return (
    <div>
      <PageHeader title="Học phí" description={formatPeriod(period)} />

      <div className="mb-4 grid grid-cols-2 gap-2">
        <NativeSelect aria-label="Chọn tháng" value={period} onChange={(e) => setParam('period', e.target.value)}>
          {recentPeriods().map((p) => (
            <option key={p} value={p}>
              {formatPeriod(p).replace(/^t/, 'T')}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Chọn lớp" value={classId} onChange={(e) => setParam('class', e.target.value)}>
          <option value="all">Tất cả lớp</option>
          {classes.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      <Button className="mb-4 w-full" size="lg" onClick={runGenerate} disabled={generate.isPending}>
        {generate.isPending ? <Spinner className="text-primary-foreground" /> : <RefreshCw />}
        {invoices.data?.length ? 'Cập nhật học phí từ điểm danh' : 'Tạo học phí tháng này'}
      </Button>

      {invoices.data && invoices.data.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <Card className="p-3">
            <p className="text-xs text-muted-foreground">Đã thu</p>
            <MoneyText amount={summary.paid} className="text-lg font-bold text-success" />
          </Card>
          <Card className="p-3">
            <p className="text-xs text-muted-foreground">Chưa thu</p>
            <MoneyText amount={summary.unpaid} className="text-lg font-bold text-warning" />
          </Card>
        </div>
      )}

      <div className="mb-3 flex gap-2" role="tablist" aria-label="Lọc theo trạng thái">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={status === f.value}
            onClick={() => setParam('status', f.value)}
            className={cn(
              'h-9 rounded-full border px-4 text-sm font-medium',
              status === f.value ? 'border-primary bg-primary text-primary-foreground' : 'bg-card',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {invoices.isError && <ErrorBox message={(invoices.error as Error).message} />}
      {invoices.isLoading ? (
        <Skeleton className="h-60" />
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            illustration={invoices.data?.length ? 'success' : 'invoices'}
            title={
              invoices.data?.length
                ? status === 'unpaid'
                  ? 'Đã thu đủ học phí!'
                  : 'Không có hóa đơn nào'
                : 'Chưa có học phí tháng này'
            }
            description={
              invoices.data?.length
                ? undefined
                : 'Bấm “Tạo học phí tháng này” để app tự tính từ điểm danh.'
            }
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((inv) => {
            const total = invoiceTotal(inv.amount, inv.adjustment)
            const paid = inv.status === 'paid'
            return (
              <li key={inv.id}>
                <Card className="p-3">
                  <Link to={`/invoices/${inv.id}`} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{inv.student.full_name}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {inv.class.name} · {inv.sessions_count} buổi
                      </p>
                    </div>
                    <div className="text-right">
                      <MoneyText amount={total} className="block font-bold" />
                      {paid ? (
                        <Badge variant="success">
                          <CheckCircle2 className="size-3.5" />
                          Đã thu
                        </Badge>
                      ) : (
                        <Badge variant="warning">Chưa thu</Badge>
                      )}
                    </div>
                    <ChevronRight className="size-5 text-muted-foreground" />
                  </Link>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" onClick={() => copyMessage(inv)}>
                      <Copy />
                      Copy tin nhắn
                    </Button>
                    {paid ? (
                      <Button variant="ghost" size="sm" onClick={() => markPaid(inv, false)}>
                        <Undo2 />
                        Chưa thu
                      </Button>
                    ) : (
                      <Button variant="soft" size="sm" onClick={() => markPaid(inv, true)}>
                        <CheckCircle2 />
                        Đã thu
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
