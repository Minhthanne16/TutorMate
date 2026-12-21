import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input, Label } from '@/components/ui/primitives'
import { Spinner } from './common'
import { cn } from '@/lib/utils'
import { WEEKDAYS, type ScheduleSlot } from '@/lib/date'
import { parseVND, formatVNDShort } from '@/lib/money'
import type { ClassInput } from '@/features/classes/api'

const DEFAULT_TIME = { start: '18:00', end: '19:30' }

export function ClassForm({
  initial,
  submitLabel,
  busy,
  onSubmit,
}: {
  initial?: Partial<ClassInput>
  submitLabel: string
  busy?: boolean
  onSubmit: (value: ClassInput) => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [subject, setSubject] = useState(initial?.subject ?? '')
  const [schedule, setSchedule] = useState<ScheduleSlot[]>(initial?.schedule ?? [])
  const [feeType, setFeeType] = useState<ClassInput['fee_type']>(initial?.fee_type ?? 'per_session')
  const [feeText, setFeeText] = useState(initial?.fee_amount ? String(initial.fee_amount) : '')
  const [chargeAbsent, setChargeAbsent] = useState(initial?.charge_absent ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const fee = parseVND(feeText)

  function toggleDay(weekday: number) {
    setSchedule((prev) => {
      if (prev.some((s) => s.weekday === weekday)) return prev.filter((s) => s.weekday !== weekday)
      const time = prev[0] ? { start: prev[0].start, end: prev[0].end } : DEFAULT_TIME
      return [...prev, { weekday, ...time }]
    })
  }

  function setTime(weekday: number, key: 'start' | 'end', value: string) {
    setSchedule((prev) => prev.map((s) => (s.weekday === weekday ? { ...s, [key]: value } : s)))
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Nhập tên lớp'
    if (fee === null || fee <= 0) errs.fee = 'Nhập học phí, ví dụ 100000 hoặc 100k'
    if (schedule.some((s) => s.end <= s.start)) errs.schedule = 'Giờ kết thúc phải sau giờ bắt đầu'
    setErrors(errs)
    if (Object.keys(errs).length > 0 || fee === null) return
    onSubmit({
      name: name.trim(),
      subject: subject.trim() || null,
      schedule,
      fee_type: feeType,
      fee_amount: fee,
      charge_absent: chargeAbsent,
    })
  }

  const ordered = [...schedule].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7))

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <Field label="Tên lớp" htmlFor="className" error={errors.name}>
        <Input
          id="className"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ví dụ: Toán 9 – Nhóm tối"
        />
      </Field>

      <Field label="Môn học (không bắt buộc)" htmlFor="subject">
        <Input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Toán" />
      </Field>

      <div className="flex flex-col gap-2">
        <Label>Lịch học trong tuần</Label>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((d) => {
            const active = schedule.some((s) => s.weekday === d.value)
            return (
              <button
                key={d.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDay(d.value)}
                className={cn(
                  'h-11 rounded-md border text-sm font-semibold transition-colors',
                  active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
                )}
              >
                {d.short}
              </button>
            )
          })}
        </div>
        {ordered.length > 0 && (
          <div className="mt-1 flex flex-col gap-2">
            {ordered.map((s) => (
              <div key={s.weekday} className="flex items-center gap-2">
                <span className="w-16 text-sm font-medium">{WEEKDAYS.find((w) => w.value === s.weekday)?.label}</span>
                <Input
                  type="time"
                  aria-label="Giờ bắt đầu"
                  value={s.start}
                  onChange={(e) => setTime(s.weekday, 'start', e.target.value)}
                  className="flex-1"
                />
                <span className="text-muted-foreground">–</span>
                <Input
                  type="time"
                  aria-label="Giờ kết thúc"
                  value={s.end}
                  onChange={(e) => setTime(s.weekday, 'end', e.target.value)}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Bỏ ngày này"
                  onClick={() => toggleDay(s.weekday)}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
        )}
        {errors.schedule && <p className="text-sm text-destructive">{errors.schedule}</p>}
        {schedule.length === 0 && (
          <p className="text-sm text-muted-foreground">Chọn các ngày học để app tự tạo buổi điểm danh.</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label>Cách tính học phí</Label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: 'per_session', title: 'Theo buổi', desc: 'Học bao nhiêu buổi tính bấy nhiêu' },
              { value: 'per_month', title: 'Theo tháng', desc: 'Một mức cố định mỗi tháng' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={feeType === opt.value}
              onClick={() => setFeeType(opt.value)}
              className={cn(
                'rounded-md border p-3 text-left transition-colors',
                feeType === opt.value ? 'border-primary bg-primary-soft/50' : 'bg-card hover:bg-muted',
              )}
            >
              <span className="block font-semibold">{opt.title}</span>
              <span className="block text-xs text-muted-foreground">{opt.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <Field
        label={feeType === 'per_session' ? 'Học phí mỗi buổi' : 'Học phí mỗi tháng'}
        htmlFor="fee"
        error={errors.fee}
        hint={fee ? `= ${formatVNDShort(fee)}` : 'Có thể gõ 100k thay cho 100000'}
      >
        <Input
          id="fee"
          inputMode="numeric"
          value={feeText}
          onChange={(e) => setFeeText(e.target.value)}
          placeholder={feeType === 'per_session' ? '100000' : '800000'}
        />
      </Field>

      {feeType === 'per_session' && (
        <label className="flex items-start gap-3 rounded-md border bg-card p-3">
          <input
            type="checkbox"
            className="mt-1 size-5 accent-[var(--color-primary)]"
            checked={chargeAbsent}
            onChange={(e) => setChargeAbsent(e.target.checked)}
          />
          <span>
            <span className="block font-medium">Tính tiền buổi vắng không phép</span>
            <span className="block text-sm text-muted-foreground">Buổi vắng có phép luôn không tính tiền.</span>
          </span>
        </label>
      )}

      <Button type="submit" size="lg" disabled={busy}>
        {busy ? <Spinner className="text-primary-foreground" /> : <Plus />}
        {submitLabel}
      </Button>
    </form>
  )
}
