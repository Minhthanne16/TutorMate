import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import type { Attendance, ClassRow, Session, Student } from '@/lib/types'
import { planSessions, todayISO } from '@/lib/date'
import type { AttendanceStatus } from '@/lib/fee'

export const sessionsKey = ['sessions'] as const
export const sessionKey = (id: string) => ['sessions', id] as const

export interface SessionWithClass extends Session {
  class: Pick<ClassRow, 'id' | 'name' | 'subject' | 'schedule'>
}

/**
 * Đảm bảo các buổi học từ hôm nay đến `days` ngày tới đã tồn tại trong DB (sinh theo lịch lớp).
 * Buổi đã có thì bỏ qua (unique class_id + date + start_time).
 */
export async function ensureUpcomingSessions(classes: Pick<ClassRow, 'id' | 'schedule'>[], days = 8) {
  const rows = classes.flatMap((c) =>
    planSessions(c.schedule, new Date(), days).map((p) => ({ class_id: c.id, date: p.date, start_time: p.start })),
  )
  if (rows.length === 0) return
  unwrap(
    await supabase
      .from('sessions')
      .upsert(rows, { onConflict: 'class_id,date,start_time', ignoreDuplicates: true })
      .select('id'),
  )
}

/** Các buổi học trong ngày (mặc định hôm nay), kèm thông tin lớp. Tự sinh buổi theo lịch trước khi đọc. */
export function useSessionsOn(date = todayISO()) {
  return useQuery({
    queryKey: [...sessionsKey, 'on', date],
    queryFn: async () => {
      const classes = unwrap(
        await supabase.from('classes').select('id, schedule').is('archived_at', null),
      ) as Pick<ClassRow, 'id' | 'schedule'>[]
      await ensureUpcomingSessions(classes)
      const rows = unwrap(
        await supabase
          .from('sessions')
          .select('*, class:classes!inner(id, name, subject, schedule, archived_at)')
          .eq('date', date)
          .is('class.archived_at', null)
          .order('start_time'),
      ) as unknown as SessionWithClass[]
      return rows
    },
  })
}

/** Lịch sử buổi học của một lớp (mới nhất trước), tối đa 60 buổi. */
export function useClassSessions(classId: string) {
  return useQuery({
    queryKey: [...sessionsKey, 'class', classId],
    queryFn: async () => {
      const cls = unwrap(await supabase.from('classes').select('id, schedule').eq('id', classId).single()) as Pick<
        ClassRow,
        'id' | 'schedule'
      >
      await ensureUpcomingSessions([cls])
      return unwrap(
        await supabase
          .from('sessions')
          .select('*')
          .eq('class_id', classId)
          .order('date', { ascending: false })
          .order('start_time', { ascending: false })
          .limit(60),
      ) as Session[]
    },
  })
}

export interface SessionDetail {
  session: SessionWithClass
  students: Student[]
  attendance: Record<string, AttendanceStatus>
}

/** Một buổi học + danh sách học sinh đang học lớp vào ngày đó + điểm danh đã lưu. */
export function useSessionDetail(sessionId: string) {
  return useQuery({
    queryKey: sessionKey(sessionId),
    queryFn: async (): Promise<SessionDetail> => {
      const session = unwrap(
        await supabase
          .from('sessions')
          .select('*, class:classes(id, name, subject, schedule)')
          .eq('id', sessionId)
          .single(),
      ) as unknown as SessionWithClass

      const links = unwrap(
        await supabase
          .from('class_students')
          .select('joined_at, left_at, student:students(*)')
          .eq('class_id', session.class_id)
          .lte('joined_at', session.date)
          .or(`left_at.is.null,left_at.gt.${session.date}`),
      ) as unknown as { student: Student }[]

      const students = links
        .map((l) => l.student)
        .filter((s) => s && !s.archived_at)
        .sort((a, b) => a.full_name.localeCompare(b.full_name, 'vi'))

      const records = unwrap(
        await supabase.from('attendance').select('session_id, student_id, status').eq('session_id', sessionId),
      ) as Attendance[]

      const attendance: Record<string, AttendanceStatus> = {}
      for (const s of students) attendance[s.id] = 'present' // mặc định có mặt
      for (const r of records) attendance[r.student_id] = r.status
      return { session, students, attendance }
    },
  })
}

export function useSaveAttendance(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (attendance: Record<string, AttendanceStatus>) => {
      const rows = Object.entries(attendance).map(([student_id, status]) => ({
        session_id: sessionId,
        student_id,
        status,
        updated_at: new Date().toISOString(),
      }))
      if (rows.length > 0) {
        unwrap(await supabase.from('attendance').upsert(rows, { onConflict: 'session_id,student_id' }).select('student_id'))
      }
      unwrap(
        await supabase
          .from('sessions')
          .update({ attendance_taken: true, status: 'held' })
          .eq('id', sessionId)
          .select('id'),
      )
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: sessionsKey })
    },
  })
}

export function useSetSessionStatus(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (status: Session['status']) =>
      unwrap(await supabase.from('sessions').update({ status }).eq('id', sessionId).select('id')),
    onSuccess: () => qc.invalidateQueries({ queryKey: sessionsKey }),
  })
}

/** Thêm buổi học bù (ngoài lịch cố định). */
export function useCreateSession(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ date, start }: { date: string; start: string }) =>
      unwrap(
        await supabase.from('sessions').insert({ class_id: classId, date, start_time: start }).select('*').single(),
      ) as Session,
    onSuccess: () => qc.invalidateQueries({ queryKey: sessionsKey }),
  })
}
