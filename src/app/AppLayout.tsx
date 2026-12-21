import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { BookOpenCheck, Home, Receipt, Settings, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/features/auth/AuthProvider'
import { useProfile } from '@/features/settings/api'
import { FullPageSpinner } from '@/components/common'

const NAV = [
  { to: '/', label: 'Trang chủ', icon: Home, end: true },
  { to: '/classes', label: 'Lớp học', icon: Users, end: false },
  { to: '/invoices', label: 'Học phí', icon: Receipt, end: false },
  { to: '/settings', label: 'Cài đặt', icon: Settings, end: false },
]

/** Chặn route khi chưa đăng nhập hoặc chưa onboarding. */
export function RequireAuth({ allowNotOnboarded = false }: { allowNotOnboarded?: boolean }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const profile = useProfile()

  if (loading) return <FullPageSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (profile.isLoading) return <FullPageSpinner />
  if (!allowNotOnboarded && profile.data && !profile.data.onboarded) return <Navigate to="/onboarding" replace />
  return <Outlet />
}

/**
 * Khung app giáo viên: thanh điều hướng dưới đáy trên mobile, sidebar bên trái từ 1024px.
 */
export function AppLayout() {
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-card p-4 lg:flex">
        <div className="mb-8 flex items-center gap-2 px-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BookOpenCheck className="size-5" />
          </span>
          <span className="text-lg font-bold">Sổ Lớp</span>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex h-11 items-center gap-3 rounded-md px-3 font-medium text-muted-foreground transition-colors hover:bg-muted',
                  isActive && 'bg-primary-soft text-primary hover:bg-primary-soft',
                )
              }
            >
              <item.icon className="size-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 md:px-6 lg:pt-8 lg:pb-10">
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Điều hướng chính"
      >
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground',
                isActive && 'text-primary',
              )
            }
          >
            <item.icon className="size-6" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
