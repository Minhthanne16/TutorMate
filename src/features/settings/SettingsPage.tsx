import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Crown, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Skeleton } from '@/components/ui/primitives'
import { BankForm } from '@/components/BankForm'
import { PageHeader, Spinner } from '@/components/common'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthProvider'
import { useProfile, useUpdateProfile } from './api'

export function SettingsPage() {
  const { user } = useAuth()
  const profile = useProfile()
  const update = useUpdateProfile()

  if (profile.isLoading || !profile.data) return <Skeleton className="h-96" />
  const p = profile.data

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Cài đặt" />

      <Card>
        <CardHeader>
          <CardTitle>Hồ sơ</CardTitle>
          <CardDescription>{user?.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            initialName={p.display_name}
            initialPhone={p.phone ?? ''}
            busy={update.isPending}
            onSubmit={(v) =>
              update.mutate(v, { onSuccess: () => toast.success('Đã lưu hồ sơ'), onError: (e) => toast.error(e.message) })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tài khoản nhận tiền</CardTitle>
          <CardDescription>Dùng để tạo mã VietQR trên hóa đơn gửi phụ huynh.</CardDescription>
        </CardHeader>
        <CardContent>
          <BankForm
            initial={{
              bank_bin: p.bank_bin ?? undefined,
              account_no: p.account_no ?? undefined,
              account_name: p.account_name ?? undefined,
            }}
            submitLabel="Lưu tài khoản"
            busy={update.isPending}
            onSubmit={(v) =>
              update.mutate(v, {
                onSuccess: () => toast.success('Đã lưu tài khoản ngân hàng'),
                onError: (e) => toast.error(e.message),
              })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Gói dịch vụ
            {p.plan === 'pro' ? <Badge>Pro</Badge> : <Badge variant="muted">Miễn phí</Badge>}
          </CardTitle>
          <CardDescription>
            {p.plan === 'pro'
              ? 'Không giới hạn học sinh.'
              : 'Gói miễn phí tối đa 20 học sinh. Gói Pro 99.000đ/tháng: không giới hạn học sinh.'}
          </CardDescription>
        </CardHeader>
        {p.plan === 'free' && (
          <CardContent>
            {/* Giai đoạn đầu thu phí Pro thủ công: thay link dưới bằng Zalo/Facebook của bạn */}
            <Button asChild variant="soft">
              <a href="https://zalo.me/" target="_blank" rel="noreferrer">
                <Crown />
                Liên hệ nâng cấp Pro
              </a>
            </Button>
          </CardContent>
        )}
      </Card>

      <Button
        variant="outline"
        className="text-destructive"
        onClick={async () => {
          await supabase.auth.signOut()
          toast.success('Đã đăng xuất')
        }}
      >
        <LogOut />
        Đăng xuất
      </Button>
    </div>
  )
}

function ProfileForm({
  initialName,
  initialPhone,
  busy,
  onSubmit,
}: {
  initialName: string
  initialPhone: string
  busy: boolean
  onSubmit: (v: { display_name: string; phone: string | null }) => void
}) {
  const [name, setName] = useState(initialName)
  const [phone, setPhone] = useState(initialPhone)
  const [error, setError] = useState<string | undefined>()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return setError('Nhập tên hiển thị')
    setError(undefined)
    onSubmit({ display_name: name.trim(), phone: phone.replace(/\s/g, '') || null })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Tên hiển thị" htmlFor="pName" error={error} hint="Phụ huynh thấy tên này trên hóa đơn">
        <Input id="pName" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Số điện thoại" htmlFor="pPhone">
        <Input id="pPhone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Button type="submit" disabled={busy} className="self-end">
        {busy && <Spinner className="text-primary-foreground" />}
        Lưu hồ sơ
      </Button>
    </form>
  )
}
