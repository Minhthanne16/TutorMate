import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import type { ClassRow, ClassStudent, Student } from '@/lib/types'
import type { ScheduleSlot } from '@/lib/date'
import type { FeeType } from '@/lib/fee'

export const classesKey = ['classes'] as const
export const classKey = (id: string) => ['classes', id] as const
export const rosterKey = (classId: string) => ['classes', classId, 'roster'] as const

export interface ClassInput {
  name: string
  subject: string | null
  schedule: ScheduleSlot[]
  fee_type: FeeType
  fee_amount: number
  charge_absent: boolean
}

export interface ClassWithCount extends ClassRow {
  student_count: number
}

export function useClasses() {
  return useQuery({
    queryKey: classesKey,
    queryFn: async (): Promise<ClassWithCount[]> => {
      const rows = unwrap(
        await supabase
          .from('classes')
          .select('*, class_students(count)')
          .is('archived_at', null)
          .is('class_students.left_at', null)
          .order('created_at', { ascending: true }),
      ) as (ClassRow & { class_students: { count: number }[] })[]
      return rows.map(({ class_students, ...c }) => ({ ...c, student_count: class_students[0]?.count ?? 0 }))
    },
  })
}

export function useClass(id: string) {
  return useQuery({
    queryKey: classKey(id),
    queryFn: async () => unwrap(await supabase.from('classes').select('*').eq('id', id).single()) as ClassRow,
  })
}

export function useCreateClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: ClassInput) =>
      unwrap(await supabase.from('classes').insert(input).select('*').single()) as ClassRow,
    onSuccess: () => qc.invalidateQueries({ queryKey: classesKey }),
  })
}

export function useUpdateClass(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Partial<ClassInput>) =>
      unwrap(await supabase.from('classes').update(input).eq('id', id).select('*').single()) as ClassRow,
    onSuccess: (row) => {
      qc.setQueryData(classKey(id), row)
      qc.invalidateQueries({ queryKey: classesKey })
    },
  })
}

/** Lưu trữ thay vì xóa cứng, để giữ lịch sử học phí. */
export function useArchiveClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.from('classes').update({ archived_at: new Date().toISOString() }).eq('id', id).select('id')),
    onSuccess: () => qc.invalidateQueries({ queryKey: classesKey }),
  })
}

// ---------------------------------------------------------------------
// Học sinh trong lớp
// ---------------------------------------------------------------------

export interface RosterEntry extends ClassStudent {
  student: Student
}

export function useRoster(classId: string) {
  return useQuery({
    queryKey: rosterKey(classId),
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('class_students')
          .select('class_id, student_id, joined_at, left_at, custom_fee, student:students(*)')
          .eq('class_id', classId)
          .is('left_at', null),
      ) as unknown as RosterEntry[]
      return rows
        .filter((r) => r.student && !r.student.archived_at)
        .sort((a, b) => a.student.full_name.localeCompare(b.student.full_name, 'vi'))
    },
  })
}

export interface NewStudent {
  full_name: string
  parent_name: string | null
  parent_phone: string | null
}

/** Tạo học sinh mới (mã HS tự sinh trong DB) và thêm vào lớp. */
export function useAddStudents(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (students: NewStudent[]) => {
      const created: Student[] = []
      // Thêm lần lượt để trigger sinh mã HS001, HS002... không bị trùng.
      for (const s of students) {
        const row = unwrap(await supabase.from('students').insert({ ...s, code: '' }).select('*').single()) as Student
        created.push(row)
        unwrap(await supabase.from('class_students').insert({ class_id: classId, student_id: row.id }).select('class_id'))
      }
      return created
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: rosterKey(classId) })
      qc.invalidateQueries({ queryKey: classesKey })
    },
  })
}

export function useUpdateStudent(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      studentId,
      student,
      customFee,
    }: {
      studentId: string
      student: NewStudent & { note: string | null }
      customFee: number | null
    }) => {
      unwrap(await supabase.from('students').update(student).eq('id', studentId).select('id'))
      unwrap(
        await supabase
          .from('class_students')
          .update({ custom_fee: customFee })
          .eq('class_id', classId)
          .eq('student_id', studentId)
          .select('class_id'),
      )
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: rosterKey(classId) }),
  })
}

/** Cho học sinh nghỉ lớp: giữ lại dữ liệu cũ, chỉ đánh dấu ngày rời lớp. */
export function useRemoveFromClass(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (studentId: string) =>
      unwrap(
        await supabase
          .from('class_students')
          .update({ left_at: new Date().toISOString().slice(0, 10) })
          .eq('class_id', classId)
          .eq('student_id', studentId)
          .select('class_id'),
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: rosterKey(classId) })
      qc.invalidateQueries({ queryKey: classesKey })
    },
  })
}

/**
 * Tách danh sách dán từ Excel/Zalo thành học sinh.
 * Mỗi dòng: "Tên học sinh - Tên phụ huynh - SĐT" (dấu phân cách: - , ; | hoặc tab). Chỉ tên là bắt buộc.
 */
export function parseStudentList(text: string): NewStudent[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line
        .split(/\t|\s[-–|;]\s|[;|]|,(?=\s*\S)/)
        .map((p) => p.trim())
        .filter(Boolean)
      const phoneIndex = parts.findIndex((p) => /^\+?[\d\s.]{9,}$/.test(p))
      const phone = phoneIndex >= 0 ? parts[phoneIndex].replace(/[\s.]/g, '') : null
      const rest = parts.filter((_, i) => i !== phoneIndex)
      return {
        full_name: (rest[0] ?? '').replace(/^\d+[.)]\s*/, ''),
        parent_name: rest[1] ?? null,
        parent_phone: phone,
      }
    })
    .filter((s) => s.full_name.length > 0)
}
