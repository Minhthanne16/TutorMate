import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/primitives'
import { Spinner } from './common'
import { cn, removeDiacritics } from '@/lib/utils'
import { fetchBanks, type Bank } from '@/lib/vietqr'

export interface BankValue {
  bank_bin: string
  bank_short_name: string
  account_no: string
  account_name: string
}

/** Combobox chọn ngân hàng (có logo, tìm không dấu) + số tài khoản + tên chủ tài khoản. */
export function BankForm({
  initial,
  submitLabel,
  busy,
  onSubmit,
  secondaryAction,
}: {
  initial?: Partial<BankValue>
  submitLabel: string
  busy?: boolean
  onSubmit: (value: BankValue) => void
  secondaryAction?: ReactNode
}) {
  const banks = useQuery({ queryKey: ['banks'], queryFn: ({ signal }) => fetchBanks(signal), staleTime: Infinity })
  const [query, setQuery] = useState('')
  const [selectedBin, setSelectedBin] = useState<string | null>(initial?.bank_bin ?? null)
  const [accountNo, setAccountNo] = useState(initial?.account_no ?? '')
  const [accountName, setAccountName] = useState(initial?.account_name ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const selected = banks.data?.find((b) => b.bin === selectedBin) ?? null

  const filtered = useMemo(() => {
    const q = removeDiacritics(query).toLowerCase().trim()
    const list = banks.data ?? []
    if (!q) return list.slice(0, 8)
    return list
      .filter((b) => removeDiacritics(`${b.shortName} ${b.name} ${b.code}`).toLowerCase().includes(q))
      .slice(0, 8)
  }, [banks.data, query])

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!selected) errs.bank = 'Chọn ngân hàng nhận tiền'
    const acc = accountNo.replace(/\s/g, '')
    if (!/^\d{6,19}$/.test(acc)) errs.accountNo = 'Số tài khoản gồm 6–19 chữ số'
    if (accountName.trim().length < 2) errs.accountName = 'Nhập tên chủ tài khoản'
    setErrors(errs)
    if (Object.keys(errs).length > 0 || !selected) return
    onSubmit({
      bank_bin: selected.bin,
      bank_short_name: selected.shortName,
      account_no: acc,
      account_name: removeDiacritics(accountName).toUpperCase().trim(),
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Field label="Ngân hàng" error={errors.bank}>
        {selected ? (
          <button
            type="button"
            onClick={() => setSelectedBin(null)}
            className="flex h-14 items-center gap-3 rounded-md border border-primary bg-primary-soft/40 px-3 text-left"
          >
            <BankLogo bank={selected} />
            <span className="flex-1">
              <span className="block font-medium">{selected.shortName}</span>
              <span className="block truncate text-xs text-muted-foreground">{selected.name}</span>
            </span>
            <span className="text-sm font-medium text-primary">Đổi</span>
          </button>
        ) : (
          <div className="rounded-md border">
            <div className="relative border-b">
              <Search className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                className="border-0 pl-10 focus-visible:ring-0"
                placeholder="Tìm ngân hàng: Vietcombank, MB, ACB…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <ul className="max-h-72 overflow-y-auto p-1" role="listbox">
              {banks.isLoading && (
                <li className="flex justify-center p-4">
                  <Spinner />
                </li>
              )}
              {filtered.map((b) => (
                <li key={b.bin}>
                  <button
                    type="button"
                    onClick={() => setSelectedBin(b.bin)}
                    className="flex h-12 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-muted"
                  >
                    <BankLogo bank={b} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{b.shortName}</span>
                      <span className="block truncate text-xs text-muted-foreground">{b.name}</span>
                    </span>
                  </button>
                </li>
              ))}
              {!banks.isLoading && filtered.length === 0 && (
                <li className="p-4 text-center text-sm text-muted-foreground">Không tìm thấy ngân hàng</li>
              )}
            </ul>
          </div>
        )}
      </Field>

      <Field label="Số tài khoản" htmlFor="accountNo" error={errors.accountNo}>
        <Input
          id="accountNo"
          inputMode="numeric"
          autoComplete="off"
          value={accountNo}
          onChange={(e) => setAccountNo(e.target.value)}
          placeholder="0123456789"
        />
      </Field>

      <Field
        label="Tên chủ tài khoản"
        htmlFor="accountName"
        error={errors.accountName}
        hint="Viết đúng như trên thẻ ngân hàng, không cần dấu"
      >
        <Input
          id="accountName"
          value={accountName}
          onChange={(e) => setAccountName(e.target.value)}
          placeholder="NGUYEN VAN A"
          className="uppercase"
        />
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {secondaryAction}
        <Button type="submit" disabled={busy}>
          {busy ? <Spinner className="text-primary-foreground" /> : <Check />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

function BankLogo({ bank }: { bank: Bank }) {
  return bank.logo ? (
    <img src={bank.logo} alt="" className="h-8 w-14 shrink-0 object-contain" loading="lazy" />
  ) : (
    <span className={cn('flex h-8 w-14 shrink-0 items-center justify-center rounded bg-muted text-xs font-bold')}>
      {bank.code}
    </span>
  )
}
