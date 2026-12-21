import { createBrowserRouter, Outlet } from 'react-router-dom'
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
      // Trang công khai cho phụ huynh: không cần đăng nhập, không có menu app giáo viên
      {
        path: '/p/:token',
        lazy: async () => ({
          Component: (await import('@/features/public-invoice/PublicInvoicePage')).PublicInvoicePage,
        }),
      },
      {
        // AuthProvider (kéo theo supabase-js) chỉ tải cho app giáo viên, không tải ở trang phụ huynh
        lazy: async () => {
          const { AuthProvider } = await import('@/features/auth/AuthProvider')
          return {
            Component: () => (
              <AuthProvider>
                <Outlet />
              </AuthProvider>
            ),
          }
        },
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
          {
            lazy: async () => {
              const { RequireAuth } = await import('./AppLayout')
              return { Component: () => <RequireAuth allowNotOnboarded /> }
            },
            children: [
              {
                path: '/onboarding',
                lazy: async () => ({
                  Component: (await import('@/features/onboarding/OnboardingPage')).OnboardingPage,
                }),
              },
            ],
          },
          {
            lazy: async () => ({ Component: (await import('./AppLayout')).RequireAuth }),
            children: [
              {
                lazy: async () => ({ Component: (await import('./AppLayout')).AppLayout }),
                children: [
                  {
                    path: '/',
                    lazy: async () => ({
                      Component: (await import('@/features/dashboard/DashboardPage')).DashboardPage,
                    }),
                  },
                  {
                    path: '/classes',
                    lazy: async () => ({ Component: (await import('@/features/classes/ClassesPage')).ClassesPage }),
                  },
                  {
                    path: '/classes/:id',
                    lazy: async () => ({
                      Component: (await import('@/features/classes/ClassDetailPage')).ClassDetailPage,
                    }),
                  },
                  {
                    path: '/classes/:id/students/import',
                    lazy: async () => ({
                      Component: (await import('@/features/students/ImportStudentsPage')).ImportStudentsPage,
                    }),
                  },
                  {
                    path: '/sessions/:id',
                    lazy: async () => ({
                      Component: (await import('@/features/sessions/AttendancePage')).AttendancePage,
                    }),
                  },
                  {
                    path: '/invoices',
                    lazy: async () => ({ Component: (await import('@/features/invoices/InvoicesPage')).InvoicesPage }),
                  },
                  {
                    path: '/invoices/:id',
                    lazy: async () => ({
                      Component: (await import('@/features/invoices/InvoiceDetailPage')).InvoiceDetailPage,
                    }),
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
    ],
  },
])
