import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, CheckCircle2, Copy, ExternalLink, Link2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent, Field, Input, Skeleton, Textarea } from '@/components/ui/primitives'
import { ErrorBox, MoneyText, PageHeader, Spinner } from '@/components/common'
import { formatPeriod, invoiceTotal } from '@/lib/fee'
import { formatVNDShort } from '@/lib/money'
import { useInvoice, useSetInvoiceStatus, useUpdateInvoice, type InvoiceWithRefs } from './api'
import { buildParentMessage, copyText, publicInvoiceUrl } from './message'

export function InvoiceDetailPage() {
  const { id = '' } = useParams()
  const invoice = useInvoice(id)
  const setStatus = useSetInvoiceStatus()

  if (invoice.isLoading) return <Skeleton className="h-96" />
  if (invoice.isError || !invoice.data) return <ErrorBox message="Không tìm thấy hóa đơn." />

  const inv = invoice.data
  const total = invoiceTotal(inv.amount, inv.adjustment)
  const paid = inv.status === 'paid'
  const url = publicInvoiceUrl(inv.public_token)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        back={
          <Button asChild variant="ghost" size="icon" aria-label="Quay lại">
            <Link to={`/invoices?period=${inv.period}`}>
              <ArrowLeft />
            </Link>
          </Button>
        }
        title={inv.student.full_name}
        description={`${inv.class.name} · ${formatPeriod(inv.period)}`}
      />

      <Card>
        <CardContent className="pt-5 text-center md:pt-6">
          <p className="text-sm text-muted-foreground">Tổng phải đóng</p>
          <MoneyText amount={total} className="mt-1 block text-3xl font-bold" />
          <p className="mt-1 text-sm text-muted-foreground">
            {inv.sessions_count} buổi · {formatVNDShort(inv.amount)}
            {inv.adjustment !== 0 && ` ${inv.adjustment > 0 ? '+' : '−'} ${formatVNDShort(Math.abs(inv.adjustment))}`}
          </p>
          <div className="mt-3">
            {paid ? (
              <Badge variant="success" className="text-sm">
                <CheckCircle2 className="size-4" />
                Đã thu
              </Badge>
            ) : (
              <Badge variant="warning" className="text-sm">
                Chưa thu
              </Badge>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={async () =>
                (await copyText(buildParentMessage(inv)))
                  ? toast.success('Đã copy tin nhắn kèm link')
                  : toast.error('Không copy được')
              }
            >
              <Copy />
              Copy tin nhắn
            </Button>
            <Button
              variant="outline"
              onClick={async () =>
                (await copyText(url)) ? toast.success('Đã copy link') : toast.error('Không copy được')
              }
            >
              <Link2 />
              Copy link
            </Button>
            <Button
              variant={paid ? 'ghost' : 'default'}
              className="col-span-2"
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate({ id: inv.id, status: paid ? 'unpaid' : 'paid' })}
            >
              {paid ? <Undo2 /> : <CheckCircle2 />}
              {paid ? 'Chuyển về chưa thu' : 'Đánh dấu đã thu'}
            </Button>
            <Button asChild variant="link" className="col-span-2">
              <a href={url} target="_blank" rel="noreferrer">
                <ExternalLink />
                Xem trang phụ huynh
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>

      <AdjustmentForm key={`${inv.id}-${inv.adjustment}-${inv.note ?? ''}`} invoice={inv} />
    </div>
  )
}

function AdjustmentForm({ invoice }: { invoice: InvoiceWithRefs }) {
  const update = useUpdateInvoice(invoice.id)
  const [adjText, setAdjText] = useState(invoice.adjustment ? String(invoice.adjustment) : '')
  const [note, setNote] = useState(invoice.note ?? '')
  const [error, setError] = useState<string | null>(null)

  async function saveAdjustment(e: FormEvent) {
    e.preventDefault()
    const raw = adjText.trim().replace(/\s/g, '')
    const adjustment = raw === '' ? 0 : Number(raw.replace(/[.,]/g, ''))
    if (!Number.isInteger(adjustment)) return setError('Điều chỉnh là số nguyên, ví dụ -50000 hoặc 30000')
    setError(null)
    try {
      await update.mutateAsync({ adjustment, note: note.trim() || null })
      toast.success('Đã lưu')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Card>
      <CardContent className="pt-5 md:pt-6">
        <form onSubmit={saveAdjustment} className="flex flex-col gap-4">
          <p className="font-semibold">Điều chỉnh</p>
          {error && <ErrorBox message={error} />}
          <Field
            label="Cộng / trừ thêm (đồng)"
            htmlFor="adj"
            hint="Số âm để giảm (ví dụ -50000), số dương để thu thêm (tiền sách, tài liệu)"
          >
            <Input id="adj" inputMode="numeric" value={adjText} onChange={(e) => setAdjText(e.target.value)} />
          </Field>
          <Field label="Ghi chú cho phụ huynh" htmlFor="note" hint="Phụ huynh sẽ thấy ghi chú này">
            <Textarea id="note" className="min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Button type="submit" disabled={update.isPending} className="self-end">
            {update.isPending && <Spinner className="text-primary-foreground" />}
            Lưu điều chỉnh
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
