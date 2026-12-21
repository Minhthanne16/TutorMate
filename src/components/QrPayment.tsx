import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { buildQrUrl } from '@/lib/vietqr'
import { formatVND } from '@/lib/money'
import { copyText } from '@/features/invoices/message'

export interface QrPaymentProps {
  bankShortName: string
  accountNo: string
  accountName: string
  amount: number
  content: string
}

/** Ảnh VietQR + thông tin chuyển khoản có nút copy. */
export function QrPayment({ bankShortName, accountNo, accountName, amount, content }: QrPaymentProps) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const src = buildQrUrl({ bankShortName, accountNo, amount, content })

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex size-64 items-center justify-center rounded-lg border bg-white p-2">
        {!loaded && !failed && <div className="absolute inset-4 animate-pulse rounded bg-muted" aria-hidden />}
        {failed ? (
          <p className="px-4 text-center text-sm text-muted-foreground">
            Không tải được mã QR. Vui lòng chuyển khoản theo thông tin bên dưới.
          </p>
        ) : (
          <img
            src={src}
            alt={`Mã QR chuyển khoản ${formatVND(amount)}`}
            className="size-full object-contain"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <p className="text-center text-sm text-muted-foreground">Mở app ngân hàng và quét mã để chuyển khoản</p>

      <dl className="w-full divide-y rounded-lg border bg-card text-sm">
        <Row label="Ngân hàng" value={bankShortName} />
        <Row label="Số tài khoản" value={accountNo} copy />
        <Row label="Chủ tài khoản" value={accountName} />
        <Row label="Số tiền" value={formatVND(amount)} copyValue={String(amount)} copy />
        <Row label="Nội dung" value={content} copy />
      </dl>
    </div>
  )
}

function Row({ label, value, copy, copyValue }: { label: string; value: string; copy?: boolean; copyValue?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex min-h-12 items-center gap-3 px-3 py-2">
      <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 font-semibold break-all">{value}</dd>
      {copy && (
        <button
          type="button"
          className="flex size-10 shrink-0 items-center justify-center rounded-md text-primary hover:bg-primary-soft"
          aria-label={`Copy ${label}`}
          onClick={async () => {
            if (await copyText(copyValue ?? value)) {
              setCopied(true)
              toast.success(`Đã copy ${label.toLowerCase()}`)
              setTimeout(() => setCopied(false), 1500)
            }
          }}
        >
          {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
        </button>
      )}
    </div>
  )
}
