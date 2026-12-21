import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { z } from 'zod'
import { BookOpenCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, Field, Input } from '@/components/ui/primitives'
import { ErrorBox, Spinner } from '@/components/common'
import { friendlyError, isSupabaseConfigured, supabase } from '@/lib/supabase'
import { useAuth } from './AuthProvider'

const schema = z.object({
  email: z.string().trim().email('Email chưa đúng định dạng'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
})

export function LoginPage({ mode }: { mode: 'login' | 'signup' }) {
  const { user } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (user) return <Navigate to={from} replace />

  const isSignup = mode === 'signup'

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    const parsed = schema.safeParse({ email, password })
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message
      setFieldErrors(errs)
      return
    }
    setFieldErrors({})
    setBusy(true)
    const { error: err, data } = isSignup
      ? await supabase.auth.signUp({ ...parsed.data, options: { emailRedirectTo: window.location.origin } })
      : await supabase.auth.signInWithPassword(parsed.data)
    setBusy(false)
    if (err) return setError(friendlyError(err.message))
    if (isSignup && !data.session) setInfo('Đã gửi email xác nhận. Mở email và bấm vào link để kích hoạt tài khoản.')
  }

  async function signInWithGoogle() {
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (err) setError(friendlyError(err.message))
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <BookOpenCheck className="size-8" />
        </span>
        <h1 className="text-2xl font-bold">Sổ Lớp</h1>
        <p className="mt-1 text-muted-foreground">Điểm danh, tính học phí, thu tiền bằng QR</p>
      </div>

      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col gap-4 pt-6 md:pt-6">
          <h2 className="text-lg font-semibold">{isSignup ? 'Tạo tài khoản miễn phí' : 'Đăng nhập'}</h2>

          {!isSupabaseConfigured && (
            <ErrorBox message="Chưa cấu hình Supabase. Tạo file .env.local với VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY (xem README)." />
          )}
          {error && <ErrorBox message={error} />}
          {info && <div className="rounded-md bg-success-soft px-4 py-3 text-sm text-success">{info}</div>}

          <Button type="button" variant="outline" onClick={signInWithGoogle}>
            <GoogleIcon />
            Tiếp tục với Google
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            hoặc dùng email
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <Field label="Email" htmlFor="email" error={fieldErrors.email}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="ban@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Mật khẩu" htmlFor="password" error={fieldErrors.password}>
              <Input
                id="password"
                type="password"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner className="text-primary-foreground" />}
              {isSignup ? 'Tạo tài khoản' : 'Đăng nhập'}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            {isSignup ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
            <Link to={isSignup ? '/login' : '/signup'} className="font-medium text-primary hover:underline">
              {isSignup ? 'Đăng nhập' : 'Đăng ký miễn phí'}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.95l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  )
}
