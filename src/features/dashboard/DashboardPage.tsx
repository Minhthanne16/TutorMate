import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarCheck, CheckCircle2, ChevronRight, Clock, Plus, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardContent, Skeleton } from '@/components/ui/primitives'
import { EmptyState, ErrorBox, MoneyText } from '@/components/common'
import { currentPeriod, formatDayLong, formatTime, todayISO } from '@/lib/date'
import { formatPeriod, invoiceTotal } from '@/lib/fee'
import { supabase, unwrap } from '@/lib/supabase'
import { useProfile } from '@/features/settings/api'
import { useClasses } from '@/features/classes/api'
import { useSessionsOn } from '@/features/sessions/api'
import { invoicesKey } from '@/features/invoices/api'

function useMonthTotals(period: string) {
  return useQuery({
    queryKey: [...invoicesKey, 'totals', period],
    queryFn: async () => {
      const rows = unwrap(
        await supabase.from('invoices').select('amount, adjustment, status').eq('period', period),
      ) as { amount: number; adjustment: number; status: 'paid' | 'unpaid' }[]
      let paid = 0
      let unpaid = 0
      let unpaidCount = 0
      for (const r of rows) {
        const total = invoiceTotal(r.amount, r.adjustment)
        if (r.status === 'paid') paid += total
        else {
          unpaid += total
          unpaidCount++
        }
      }
      return { paid, unpaid, unpaidCount, count: rows.length }
    },
  })
}

export function DashboardPage() {
  const profile = useProfile()
  const classes = useClasses()
  const today = todayISO()
  const sessions = useSessionsOn(today)
  const period = currentPeriod()
  const totals = useMonthTotals(period)

  const firstName = profile.data?.display_name?.trim() || 'bạn'
  const hasNoClasses = classes.data && classes.data.length === 0

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted-foreground">{formatDayLong(today)}</p>
        <h1 className="text-2xl font-bold">Chào {firstName} 👋</h1>
      </div>

      <section aria-labelledby="today">
        <h2 id="today" className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <CalendarCheck className="size-5 text-primary" />
          Buổi học hôm nay
        </h2>

        {sessions.isError && <ErrorBox message={(sessions.error as Error).message} />}

        {sessions.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : hasNoClasses ? (
          <Card>
            <EmptyState
              illustration="classes"
              title="Chưa có lớp nào"
              description="Tạo lớp và thêm học sinh để bắt đầu điểm danh."
              action={
                <Button asChild>
                  <Link to="/classes">
                    <Plus />
                    Tạo lớp đầu tiên
                  </Link>
                </Button>
              }
            />
          </Card>
        ) : sessions.data && sessions.data.length === 0 ? (
          <Card>
            <EmptyState
              illustration="calendar"
              title="Hôm nay không có buổi học"
              description="Buổi học được tạo tự động theo lịch của từng lớp."
            />
          </Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {sessions.data?.map((s) => (
              <li key={s.id}>
                <Link to={`/sessions/${s.id}`} className="block">
                  <Card className="flex items-center gap-4 p-4 transition-colors hover:border-primary">
                    <div className="flex w-14 shrink-0 flex-col items-center rounded-md bg-primary-soft py-2 text-primary">
                      <Clock className="size-4" />
                      <span className="text-sm font-bold">{formatTime(s.start_time)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{s.class.name}</p>
                      {s.status === 'cancelled' ? (
                        <Badge variant="muted">Đã hủy</Badge>
                      ) : s.attendance_taken ? (
                        <Badge variant="success">
                          <CheckCircle2 className="size-3.5" />
                          Đã điểm danh
                        </Badge>
                      ) : (
                        <Badge variant="warning">Chưa điểm danh</Badge>
                      )}
                    </div>
                    {s.status !== 'cancelled' && !s.attendance_taken ? (
                      <span className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
                        Điểm danh
                      </span>
                    ) : (
                      <ChevronRight className="size-5 text-muted-foreground" />
                    )}
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="money">
        <h2 id="money" className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <Wallet className="size-5 text-primary" />
          Học phí {formatPeriod(period)}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="pt-4 md:pt-5">
              <p className="text-sm text-muted-foreground">Đã thu</p>
              {totals.isLoading ? (
                <Skeleton className="mt-2 h-8" />
              ) : (
                <MoneyText amount={totals.data?.paid ?? 0} className="mt-1 block text-2xl font-bold text-success" />
              )}
            </CardContent>
          </Card>
          <Link to="/invoices?status=unpaid">
            <Card className="h-full transition-colors hover:border-primary">
              <CardContent className="pt-4 md:pt-5">
                <p className="text-sm text-muted-foreground">
                  Chưa thu{totals.data?.unpaidCount ? ` · ${totals.data.unpaidCount} HS` : ''}
                </p>
                {totals.isLoading ? (
                  <Skeleton className="mt-2 h-8" />
                ) : (
                  <MoneyText amount={totals.data?.unpaid ?? 0} className="mt-1 block text-2xl font-bold text-warning" />
                )}
              </CardContent>
            </Card>
          </Link>
        </div>
        {totals.data && totals.data.count === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Chưa tạo học phí tháng này.{' '}
            <Link to="/invoices" className="font-medium text-primary hover:underline">
              Tạo học phí
            </Link>
          </p>
        )}
      </section>
    </div>
  )
}
