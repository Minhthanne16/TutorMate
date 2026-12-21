import { createBrowserRouter } from 'react-router-dom'
import { AppLayout, RequireAuth } from './AppLayout'
import { NotFoundPage } from './NotFoundPage'
import { FullPageSpinner } from '@/components/common'

/**
 * Mỗi trang được tách thành chunk riêng (lazy) để trang phụ huynh /p/:token tải nhanh trên 4G.
 */
export const router = createBrowserRouter([
  {
    // Hiển thị khi đang tải chunk của trang đầu tiên
    HydrateFallback: FullPageSpinner,
    children: [
  {
    path: '/login',
    lazy: async () => {
      const { LoginPage } = await import('@/features/auth/LoginPage')
      return { Component: () => <LoginPage mode="login" /> }
    },
  },
  {
    path: '/signup',
    lazy: async () => {
      const { LoginPage } = await import('@/features/auth/LoginPage')
      return { Component: () => <LoginPage mode="signup" /> }
    },
  },
  // Trang công khai cho phụ huynh: không cần đăng nhập, không có menu app giáo viên
  {
    path: '/p/:token',
    lazy: async () => ({ Component: (await import('@/features/public-invoice/PublicInvoicePage')).PublicInvoicePage }),
  },
  {
    element: <RequireAuth allowNotOnboarded />,
    children: [
      {
        path: '/onboarding',
        lazy: async () => ({ Component: (await import('@/features/onboarding/OnboardingPage')).OnboardingPage }),
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: '/',
            lazy: async () => ({ Component: (await import('@/features/dashboard/DashboardPage')).DashboardPage }),
          },
          {
            path: '/classes',
            lazy: async () => ({ Component: (await import('@/features/classes/ClassesPage')).ClassesPage }),
          },
          {
            path: '/classes/:id',
            lazy: async () => ({ Component: (await import('@/features/classes/ClassDetailPage')).ClassDetailPage }),
          },
          {
            path: '/classes/:id/students/import',
            lazy: async () => ({
              Component: (await import('@/features/students/ImportStudentsPage')).ImportStudentsPage,
            }),
          },
          {
            path: '/sessions/:id',
            lazy: async () => ({ Component: (await import('@/features/sessions/AttendancePage')).AttendancePage }),
          },
          {
            path: '/invoices',
            lazy: async () => ({ Component: (await import('@/features/invoices/InvoicesPage')).InvoicesPage }),
          },
          {
            path: '/invoices/:id',
            lazy: async () => ({ Component: (await import('@/features/invoices/InvoiceDetailPage')).InvoiceDetailPage }),
          },
          {
            path: '/settings',
            lazy: async () => ({ Component: (await import('@/features/settings/SettingsPage')).SettingsPage }),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
    ],
  },
])
