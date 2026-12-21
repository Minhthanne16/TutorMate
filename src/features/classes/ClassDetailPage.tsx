import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ClipboardPaste,
  Pencil,
  Phone,
  Plus,
  UserMinus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, Field, Input, Skeleton, Textarea } from '@/components/ui/primitives'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { ClassForm } from '@/components/ClassForm'
import { Avatar, EmptyState, ErrorBox, MoneyText, PageHeader, Spinner } from '@/components/common'
import { describeSchedule, formatDayLong, formatTime, todayISO } from '@/lib/date'
import { formatVNDShort, parseVND } from '@/lib/money'
import {
  useAddStudents,
  useArchiveClass,
  useClass,
  useRemoveFromClass,
  useRoster,
  useUpdateClass,
  useUpdateStudent,
  type RosterEntry,
} from './api'
import { useClassSessions, useCreateSession } from '@/features/sessions/api'

export function ClassDetailPage() {
  const { id = '' } = useParams()
  const cls = useClass(id)

  if (cls.isLoading) return <Skeleton className="h-40" />
  if (cls.isError || !cls.data) return <ErrorBox message="Không tìm thấy lớp học." />

  const c = cls.data
  return (
    <div>
      <PageHeader
        back={
          <Button asChild variant="ghost" size="icon" aria-label="Quay lại">
            <Link to="/classes">
              <ArrowLeft />
            </Link>
          </Button>
        }
        title={c.name}
        description={`${describeSchedule(c.schedule)} · ${formatVNDShort(c.fee_amount)}/${c.fee_type === 'per_session' ? 'buổi' : 'tháng'}`}
      />

      <Tabs defaultValue="students">
        <TabsList>
          <TabsTrigger value="students">Học sinh</TabsTrigger>
          <TabsTrigger value="sessions">Buổi học</TabsTrigger>
          <TabsTrigger value="settings">Cài đặt</TabsTrigger>
        </TabsList>
        <TabsContent value="students">
          <StudentsTab classId={id} feeType={c.fee_type} />
        </TabsContent>
        <TabsContent value="sessions">
          <SessionsTab classId={id} />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab classId={id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ---------------------------------------------------------------------

function StudentsTab({ classId, feeType }: { classId: string; feeType: 'per_session' | 'per_month' }) {
  const roster = useRoster(classId)
  const remove = useRemoveFromClass(classId)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<RosterEntry | null>(null)

  const actions = (
    <div className="flex gap-2">
      <Button onClick={() => setAdding(true)}>
        <Plus />
        Thêm học sinh
      </Button>
      <Button asChild variant="outline">
        <Link to={`/classes/${classId}/students/import`}>
          <ClipboardPaste />
          Dán danh sách
        </Link>
      </Button>
    </div>
  )

  return (
    <div>
      {roster.isError && <ErrorBox message={(roster.error as Error).message} />}
      {roster.isLoading ? (
        <Skeleton className="h-40" />
      ) : roster.data?.length === 0 ? (
        <Card>
          <EmptyState
            illustration="students"
            title="Lớp chưa có học sinh"
            description="Thêm từng em, hoặc dán cả danh sách từ Excel / Zalo."
            action={actions}
          />
        </Card>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{roster.data?.length} học sinh</p>
            {actions}
          </div>
          <Card className="divide-y">
            {roster.data?.map((r) => (
              <div key={r.student_id} className="flex items-center gap-3 p-3">
                <Avatar name={r.student.full_name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.student.full_name}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                    <span>{r.student.code}</span>
                    {r.student.parent_phone && (
                      <a
                        href={`tel:${r.student.parent_phone}`}
                        className="inline-flex items-center gap-1 hover:text-primary"
                      >
                        <Phone className="size-3.5" />
                        {r.student.parent_phone}
                      </a>
                    )}
                    {r.custom_fee !== null && (
                      <Badge variant="warning">
                        Giá riêng {formatVNDShort(r.custom_fee)}/{feeType === 'per_session' ? 'buổi' : 'tháng'}
                      </Badge>
                    )}
                  </p>
                </div>
                <Button variant="ghost" size="icon" aria-label="Sửa" onClick={() => setEditing(r)}>
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Cho nghỉ lớp"
                  onClick={() =>
                    remove.mutate(r.student_id, {
                      onSuccess: () => toast.success(`${r.student.full_name} đã nghỉ lớp`),
                      onError: (e) => toast.error(e.message),
                    })
                  }
                >
                  <UserMinus />
                </Button>
              </div>
            ))}
          </Card>
        </>
      )}

      <AddStudentDialog classId={classId} open={adding} onOpenChange={setAdding} />
      {editing && <EditStudentDialog classId={classId} entry={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function AddStudentDialog({
  classId,
  open,
  onOpenChange,
}: {
  classId: string
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const add = useAddStudents(classId)
  const [name, setName] = useState('')
  const [parent, setParent] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent, keepOpen: boolean) {
    e.preventDefault()
    if (!name.trim()) return setError('Nhập tên học sinh')
    setError(null)
    try {
      await add.mutateAsync([
        { full_name: name.trim(), parent_name: parent.trim() || null, parent_phone: phone.replace(/\s/g, '') || null },
      ])
      toast.success(`Đã thêm ${name.trim()}`)
      setName('')
      setParent('')
      setPhone('')
      if (!keepOpen) onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Thêm học sinh">
        <form onSubmit={(e) => submit(e, false)} className="flex flex-col gap-4">
          {error && <ErrorBox message={error} />}
          <Field label="Tên học sinh" htmlFor="stName">
            <Input id="stName" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Tên phụ huynh (không bắt buộc)" htmlFor="stParent">
            <Input id="stParent" value={parent} onChange={(e) => setParent(e.target.value)} />
          </Field>
          <Field label="SĐT phụ huynh (không bắt buộc)" htmlFor="stPhone">
            <Input
              id="stPhone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xx xxx xxx"
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={add.isPending} onClick={(e) => submit(e, true)}>
              Lưu và thêm em khác
            </Button>
            <Button type="submit" disabled={add.isPending}>
              {add.isPending && <Spinner className="text-primary-foreground" />}
              Lưu
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditStudentDialog({ classId, entry, onClose }: { classId: string; entry: RosterEntry; onClose: () => void }) {
  const update = useUpdateStudent(classId)
  const [name, setName] = useState(entry.student.full_name)
  const [parent, setParent] = useState(entry.student.parent_name ?? '')
  const [phone, setPhone] = useState(entry.student.parent_phone ?? '')
  const [note, setNote] = useState(entry.student.note ?? '')
  const [fee, setFee] = useState(entry.custom_fee !== null ? String(entry.custom_fee) : '')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Nhập tên học sinh')
    const customFee = fee.trim() ? parseVND(fee) : null
    if (fee.trim() && customFee === null) return setError('Học phí riêng chưa đúng')
    try {
      await update.mutateAsync({
        studentId: entry.student_id,
        student: {
          full_name: name.trim(),
          parent_name: parent.trim() || null,
          parent_phone: phone.replace(/\s/g, '') || null,
          note: note.trim() || null,
        },
        customFee,
      })
      toast.success('Đã lưu')
      onClose()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent title={`Sửa thông tin · ${entry.student.code}`}>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {error && <ErrorBox message={error} />}
          <Field label="Tên học sinh" htmlFor="edName">
            <Input id="edName" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Tên phụ huynh" htmlFor="edParent">
            <Input id="edParent" value={parent} onChange={(e) => setParent(e.target.value)} />
          </Field>
          <Field label="SĐT phụ huynh" htmlFor="edPhone">
            <Input id="edPhone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field
            label="Học phí riêng (không bắt buộc)"
            htmlFor="edFee"
            hint="Để trống nếu dùng học phí chung của lớp. Dùng cho anh chị em, học bổng…"
          >
            <Input id="edFee" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
          </Field>
          <Field label="Ghi chú" htmlFor="edNote">
            <Textarea id="edNote" className="min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Button type="submit" disabled={update.isPending}>
            {update.isPending && <Spinner className="text-primary-foreground" />}
            Lưu thay đổi
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------

function SessionsTab({ classId }: { classId: string }) {
  const sessions = useClassSessions(classId)
  const create = useCreateSession(classId)
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(todayISO())
  const [start, setStart] = useState('18:00')

  const today = todayISO()
  const past = sessions.data?.filter((s) => s.date <= today) ?? []
  const upcoming = (sessions.data?.filter((s) => s.date > today) ?? []).reverse()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button variant="outline" onClick={() => setOpen(true)}>
          <Plus />
          Thêm buổi học bù
        </Button>
      </div>

      {sessions.isLoading && <Skeleton className="h-40" />}
      {sessions.isError && <ErrorBox message={(sessions.error as Error).message} />}

      {sessions.data?.length === 0 && (
        <Card>
          <EmptyState
            illustration="calendar"
            title="Chưa có buổi học"
            description="Đặt lịch học trong tab Cài đặt để app tự tạo buổi, hoặc thêm buổi học bù."
          />
        </Card>
      )}

      {upcoming.length > 0 && <SessionList title="Sắp tới" sessions={upcoming} />}
      {past.length > 0 && <SessionList title="Đã qua" sessions={past} />}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Thêm buổi học bù">
          <form
            className="flex flex-col gap-4"
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                const s = await create.mutateAsync({ date, start })
                setOpen(false)
                toast.success(`Đã thêm buổi ${formatDayLong(s.date)}`)
              } catch (err) {
                toast.error((err as Error).message)
              }
            }}
          >
            <Field label="Ngày" htmlFor="mkDate">
              <Input id="mkDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Giờ bắt đầu" htmlFor="mkStart">
              <Input id="mkStart" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Button type="submit" disabled={create.isPending}>
              Thêm buổi
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SessionList({
  title,
  sessions,
}: {
  title: string
  sessions: { id: string; date: string; start_time: string; status: string; attendance_taken: boolean }[]
}) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-muted-foreground uppercase">{title}</h3>
      <Card className="divide-y">
        {sessions.map((s) => (
          <Link key={s.id} to={`/sessions/${s.id}`} className="flex items-center gap-3 p-3 hover:bg-muted/50">
            <div className="flex-1">
              <p className="font-medium">{formatDayLong(s.date)}</p>
              <p className="text-sm text-muted-foreground">{formatTime(s.start_time)}</p>
            </div>
            {s.status === 'cancelled' ? (
              <Badge variant="muted">Đã hủy</Badge>
            ) : s.attendance_taken ? (
              <Badge variant="success">
                <CheckCircle2 className="size-3.5" />
                Đã điểm danh
              </Badge>
            ) : null}
            <ChevronRight className="size-5 text-muted-foreground" />
          </Link>
        ))}
      </Card>
    </section>
  )
}

// ---------------------------------------------------------------------

function SettingsTab({ classId }: { classId: string }) {
  const cls = useClass(classId)
  const update = useUpdateClass(classId)
  const archive = useArchiveClass()
  const navigate = useNavigate()
  if (!cls.data) return null

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-4 md:p-6">
        <ClassForm
          initial={cls.data}
          submitLabel="Lưu thay đổi"
          busy={update.isPending}
          onSubmit={(value) =>
            update.mutate(value, {
              onSuccess: () => toast.success('Đã lưu cài đặt lớp'),
              onError: (e) => toast.error(e.message),
            })
          }
        />
        <p className="mt-3 text-sm text-muted-foreground">
          Đổi học phí chỉ ảnh hưởng hóa đơn chưa thu khi bạn bấm “Tạo học phí” lại. Hiện tại:{' '}
          <MoneyText amount={cls.data.fee_amount} />.
        </p>
      </Card>

      <Card className="flex flex-col gap-3 p-4 md:p-6">
        <div>
          <p className="font-semibold">Lưu trữ lớp</p>
          <p className="text-sm text-muted-foreground">
            Lớp sẽ ẩn khỏi danh sách và không tạo buổi mới. Lịch sử điểm danh và học phí vẫn được giữ.
          </p>
        </div>
        <Button
          variant="outline"
          className="self-start text-destructive"
          disabled={archive.isPending}
          onClick={() => {
            if (!window.confirm(`Lưu trữ lớp “${cls.data?.name}”?`)) return
            archive.mutate(classId, {
              onSuccess: () => {
                toast.success('Đã lưu trữ lớp')
                navigate('/classes')
              },
              onError: (e) => toast.error(e.message),
            })
          }}
        >
          <Archive />
          Lưu trữ lớp
        </Button>
      </Card>
    </div>
  )
}
