import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowRight, BookOpenCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, Field, Input } from '@/components/ui/primitives'
import { BankForm } from '@/components/BankForm'
import { ClassForm } from '@/components/ClassForm'
import { ErrorBox } from '@/components/common'
import { cn } from '@/lib/utils'
import { useProfile, useUpdateProfile } from '@/features/settings/api'
import { useCreateClass } from '@/features/classes/api'

const STEPS = ['Tên của bạn', 'Tài khoản nhận tiền', 'Lớp đầu tiên']

/** Onboarding 3 bước: tên → tài khoản ngân hàng → tạo lớp đầu tiên. */
export function OnboardingPage() {
  const navigate = useNavigate()
  const profile = useProfile()
  const updateProfile = useUpdateProfile()
  const createClass = useCreateClass()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(profile.data?.display_name ?? '')
  const [error, setError] = useState<string | null>(null)

  async function finish(skipClass = false) {
    await updateProfile.mutateAsync({ onboarded: true })
    if (!skipClass) toast.success('Tạo lớp thành công! Thêm học sinh để bắt đầu điểm danh.')
    navigate('/', { replace: true })
  }

  async function saveName(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return setError('Nhập tên hiển thị (phụ huynh sẽ thấy tên này)')
    setError(null)
    try {
      await updateProfile.mutateAsync({ display_name: name.trim() })
      setStep(1)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-4 py-8">
      <div className="mb-6 flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <BookOpenCheck className="size-5" />
        </span>
        <span className="text-lg font-bold">Sổ Lớp</span>
      </div>

      <div className="mb-2 flex gap-2" aria-hidden>
        {STEPS.map((_, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= step ? 'bg-primary' : 'bg-muted')} />
        ))}
      </div>
      <p className="mb-1 text-sm text-muted-foreground">
        Bước {step + 1}/{STEPS.length}
      </p>
      <h1 className="mb-5 text-2xl font-bold">{STEPS[step]}</h1>

      {error && (
        <div className="mb-4">
          <ErrorBox message={error} />
        </div>
      )}

      <Card>
        <CardContent className="pt-5 md:pt-6">
          {step === 0 && (
            <form onSubmit={saveName} className="flex flex-col gap-4">
              <Field label="Tên hiển thị" htmlFor="displayName" hint="Ví dụ: Cô Lan – Toán. Phụ huynh sẽ thấy tên này.">
                <Input id="displayName" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Button type="submit" disabled={updateProfile.isPending}>
                Tiếp tục
                <ArrowRight />
              </Button>
            </form>
          )}

          {step === 1 && (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                Dùng để tạo mã QR chuyển khoản trên hóa đơn gửi phụ huynh. Tiền chuyển thẳng vào tài khoản của bạn.
              </p>
              <BankForm
                submitLabel="Lưu và tiếp tục"
                busy={updateProfile.isPending}
                secondaryAction={
                  <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                    Để sau
                  </Button>
                }
                onSubmit={async (bank) => {
                  try {
                    await updateProfile.mutateAsync(bank)
                    setStep(2)
                  } catch (err) {
                    setError((err as Error).message)
                  }
                }}
              />
            </>
          )}

          {step === 2 && (
            <>
              <ClassForm
                submitLabel="Tạo lớp"
                busy={createClass.isPending || updateProfile.isPending}
                onSubmit={async (value) => {
                  try {
                    await createClass.mutateAsync(value)
                    await finish()
                  } catch (err) {
                    setError((err as Error).message)
                  }
                }}
              />
              <Button variant="ghost" className="mt-2 w-full" onClick={() => finish(true)}>
                Bỏ qua, tạo lớp sau
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
