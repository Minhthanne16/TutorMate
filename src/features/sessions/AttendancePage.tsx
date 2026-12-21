import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Ban, Check, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, Skeleton } from '@/components/ui/primitives'
import { Avatar, EmptyState, ErrorBox, PageHeader, Spinner } from '@/components/common'
import { formatDayLong, formatTime } from '@/lib/date'
import type { AttendanceStatus } from '@/lib/fee'
import { cn } from '@/lib/utils'
import { useSaveAttendance, useSessionDetail, useSetSessionStatus, type SessionDetail } from './api'

const NEXT: Record<AttendanceStatus, AttendanceStatus> = {
  present: 'absent',
  absent: 'excused',
  excused: 'present',
}

const STATUS_UI: Record<AttendanceStatus, { label: string; className: string; badge: 'success' | 'destructive' | 'warning' }> = {
  present: { label: 'Có mặt', className: 'border-transparent', badge: 'success' },
  absent: { label: 'Vắng', className: 'border-destructive bg-destructive-soft/40', badge: 'destructive' },
  excused: { label: 'Vắng có phép', className: 'border-warning bg-warning-soft/40', badge: 'warning' },
}

const draftKey = (id: string) => `attendance-draft:${id}`

function loadDraft(id: string): Record<string, AttendanceStatus> | null {
  try {
    const raw = localStorage.getItem(draftKey(id))
    return raw ? (JSON.parse(raw) as Record<string, AttendanceStatus>) : null
  } catch {
    return null
  }
}

function saveDraft(id: string, value: Record<string, AttendanceStatus> | null) {
  try {
    if (value) localStorage.setItem(draftKey(id), JSON.stringify(value))
    else localStorage.removeItem(draftKey(id))
  } catch {
    /* bộ nhớ trình duyệt không khả dụng: bỏ qua */
  }
}

/**
 * Điểm danh: mặc định tất cả có mặt, chạm vào em nào để đổi trạng thái
 * (Có mặt → Vắng → Vắng có phép → Có mặt). Bản nháp lưu trong máy để không mất khi mạng chập chờn.
 */
export function AttendancePage() {
  const { id = '' } = useParams()
  const detail = useSessionDetail(id)

  if (detail.isLoading) return <Skeleton className="h-96" />
  if (detail.isError || !detail.data) return <ErrorBox message="Không tải được buổi học." />
  return <AttendanceSheet key={id} id={id} detail={detail.data} refetch={() => detail.refetch()} />
}

function AttendanceSheet({ id, detail, refetch }: { id: string; detail: SessionDetail; refetch: () => void }) {
  const navigate = useNavigate()
  const save = useSaveAttendance(id)
  const setStatus = useSetSessionStatus(id)
  const [state, setState] = useState<Record<string, AttendanceStatus>>(() => ({
    ...detail.attendance,
    ...(loadDraft(id) ?? {}),
  }))

  const counts = useMemo(() => {
    const values = Object.values(state)
    return {
      present: values.filter((v) => v === 'present').length,
      absent: values.filter((v) => v === 'absent').length,
      excused: values.filter((v) => v === 'excused').length,
    }
  }, [state])

  const { session, students } = detail
  const cancelled = session.status === 'cancelled'

  function toggle(studentId: string) {
    setState((prev) => {
      const next = { ...prev, [studentId]: NEXT[prev[studentId] ?? 'present'] }
      saveDraft(id, next)
      return next
    })
  }

  function allPresent() {
    const next = Object.fromEntries(students.map((s) => [s.id, 'present' as const]))
    setState(next)
    saveDraft(id, next)
  }

  function submit() {
    save.mutate(state, {
      onSuccess: () => {
        saveDraft(id, null)
        toast.success(`Đã lưu điểm danh: ${counts.present}/${students.length} có mặt`)
        navigate('/')
      },
      onError: (e) => toast.error(`Chưa lưu được: ${e.message}. Bản nháp vẫn được giữ trên máy.`),
    })
  }

  function toggleCancelled() {
    setStatus.mutate(cancelled ? 'held' : 'cancelled', {
      onSuccess: () => {
        refetch()
        toast.success(cancelled ? 'Đã khôi phục buổi học' : 'Đã hủy buổi học (không tính học phí)', {
          action: cancelled
            ? undefined
            : { label: 'Hoàn tác', onClick: () => setStatus.mutate('held', { onSuccess: () => refetch() }) },
        })
      },
      onError: (e) => toast.error(e.message),
    })
  }

  return (
    <div>
      <PageHeader
        back={
          <Button asChild variant="ghost" size="icon" aria-label="Quay lại">
            <Link to={`/classes/${session.class_id}`}>
              <ArrowLeft />
            </Link>
          </Button>
        }
        title={session.class.name}
        description={`${formatDayLong(session.date)} · ${formatTime(session.start_time)}`}
      />

      {cancelled ? (
        <Card>
          <EmptyState
            illustration="calendar"
            title="Buổi học đã hủy"
            description="Buổi này không được tính vào học phí."
            action={
              <Button variant="outline" onClick={toggleCancelled} disabled={setStatus.isPending}>
                <RotateCcw />
                Khôi phục buổi học
              </Button>
            }
          />
        </Card>
      ) : students.length === 0 ? (
        <Card>
          <EmptyState
            illustration="students"
            title="Lớp chưa có học sinh"
            action={
              <Button asChild>
                <Link to={`/classes/${session.class_id}`}>Thêm học sinh</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge variant="success">{counts.present} có mặt</Badge>
            {counts.absent > 0 && <Badge variant="destructive">{counts.absent} vắng</Badge>}
            {counts.excused > 0 && <Badge variant="warning">{counts.excused} có phép</Badge>}
            <span className="flex-1" />
            <Button variant="ghost" size="sm" onClick={allPresent}>
              Tất cả có mặt
            </Button>
          </div>
          <p className="mb-3 text-sm text-muted-foreground">Chạm vào học sinh để đổi trạng thái.</p>

          <ul className="flex flex-col gap-2">
            {students.map((s) => {
              const status = state[s.id] ?? 'present'
              const ui = STATUS_UI[status]
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    className={cn(
                      'flex min-h-16 w-full items-center gap-3 rounded-lg border-2 bg-card px-3 py-2 text-left shadow-sm transition-colors active:scale-[0.99]',
                      ui.className,
                    )}
                    aria-label={`${s.full_name}: ${ui.label}. Chạm để đổi`}
                  >
                    <Avatar name={s.full_name} />
                    <span className="min-w-0 flex-1 truncate font-medium">{s.full_name}</span>
                    <Badge variant={ui.badge} className="text-sm">
                      {status === 'present' && <Check className="size-4" />}
                      {ui.label}
                    </Badge>
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="mt-6 flex justify-center">
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={toggleCancelled}>
              <Ban />
              Hủy buổi học này
            </Button>
          </div>

          <div className="sticky bottom-20 mt-4 lg:bottom-4">
            <Button size="lg" className="w-full shadow-lg" onClick={submit} disabled={save.isPending}>
              {save.isPending ? <Spinner className="text-primary-foreground" /> : <Check />}
              Lưu điểm danh
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
