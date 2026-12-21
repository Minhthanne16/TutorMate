import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { CalendarDays, ChevronRight, Plus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/primitives'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { ClassForm } from '@/components/ClassForm'
import { EmptyState, ErrorBox, MoneyText, PageHeader } from '@/components/common'
import { describeSchedule } from '@/lib/date'
import { useClasses, useCreateClass } from './api'

export function ClassesPage() {
  const classes = useClasses()
  const createClass = useCreateClass()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const createDialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          Tạo lớp
        </Button>
      </DialogTrigger>
      <DialogContent title="Tạo lớp mới">
        <ClassForm
          submitLabel="Tạo lớp"
          busy={createClass.isPending}
          onSubmit={async (value) => {
            try {
              const row = await createClass.mutateAsync(value)
              setOpen(false)
              toast.success(`Đã tạo lớp ${row.name}`)
              navigate(`/classes/${row.id}`)
            } catch (err) {
              toast.error((err as Error).message)
            }
          }}
        />
      </DialogContent>
    </Dialog>
  )

  return (
    <div>
      <PageHeader title="Lớp học" action={classes.data?.length ? createDialog : undefined} />

      {classes.isError && <ErrorBox message={(classes.error as Error).message} />}

      {classes.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : classes.data?.length === 0 ? (
        <Card>
          <EmptyState
            illustration="classes"
            title="Chưa có lớp nào"
            description="Tạo lớp với lịch học và học phí, app sẽ tự tạo buổi điểm danh cho bạn."
            action={createDialog}
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {classes.data?.map((c) => (
            <li key={c.id}>
              <Link to={`/classes/${c.id}`}>
                <Card className="flex items-center gap-3 p-4 transition-colors hover:border-primary">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-semibold">{c.name}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <CalendarDays className="size-4" />
                      {describeSchedule(c.schedule)}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Users className="size-4" />
                      {c.student_count} học sinh ·{' '}
                      <MoneyText amount={c.fee_amount} />/{c.fee_type === 'per_session' ? 'buổi' : 'tháng'}
                    </p>
                  </div>
                  <ChevronRight className="size-5 text-muted-foreground" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
