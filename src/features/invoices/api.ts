import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import type { ClassRow, Invoice, PublicInvoice, Student } from '@/lib/types'
import { buildTransferContent, calculateFee, type AttendanceStatus } from '@/lib/fee'
import { periodRange } from '@/lib/date'

export const invoicesKey = ['invoices'] as const

export interface InvoiceWithRefs extends Invoice {
  student: Pick<Student, 'id' | 'code' | 'full_name' | 'parent_name' | 'parent_phone'>
  class: Pick<ClassRow, 'id' | 'name'>
}

export function useInvoices(period: string, classId: string | 'all') {
  return useQuery({
    queryKey: [...invoicesKey, period, classId],
    queryFn: async () => {
      let q = supabase
        .from('invoices')
        .select('*, student:students(id, code, full_name, parent_name, parent_phone), class:classes(id, name)')
        .eq('period', period)
      if (classId !== 'all') q = q.eq('class_id', classId)
      const rows = unwrap(await q) as unknown as InvoiceWithRefs[]
      return rows.sort(
        (a, b) =>
          a.class.name.localeCompare(b.class.name, 'vi') || a.student.full_name.localeCompare(b.student.full_name, 'vi'),
      )
    },
  })
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: [...invoicesKey, 'one', id],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('invoices')
          .select('*, student:students(id, code, full_name, parent_name, parent_phone), class:classes(id, name)')
          .eq('id', id)
          .single(),
      ) as unknown as InvoiceWithRefs,
  })
}

export interface GenerateResult {
  created: number
  updated: number
  skippedPaid: number
}

/**
 * Tạo / cập nhật học phí của một lớp trong một kỳ.
 * Không bao giờ ghi đè hóa đơn đã thu (status = 'paid'); không động vào adjustment và ghi chú.
 */
export async function generateInvoices(classId: string, period: string): Promise<GenerateResult> {
  const { from, to } = periodRange(period)

  const cls = unwrap(await supabase.from('classes').select('*').eq('id', classId).single()) as ClassRow

  const links = unwrap(
    await supabase
      .from('class_students')
      .select('student_id, custom_fee, joined_at, left_at, student:students(id, code, archived_at)')
      .eq('class_id', classId)
      .lte('joined_at', to)
      .or(`left_at.is.null,left_at.gte.${from}`),
  ) as unknown as {
    student_id: string
    custom_fee: number | null
    student: Pick<Student, 'id' | 'code' | 'archived_at'>
  }[]

  const sessions = unwrap(
    await supabase
      .from('sessions')
      .select('id')
      .eq('class_id', classId)
      .eq('status', 'held')
      .gte('date', from)
      .lte('date', to),
  ) as { id: string }[]

  const records =
    sessions.length === 0
      ? []
      : (unwrap(
          await supabase
            .from('attendance')
            .select('student_id, status')
            .in(
              'session_id',
              sessions.map((s) => s.id),
            ),
        ) as { student_id: string; status: AttendanceStatus }[])

  const existing = unwrap(
    await supabase.from('invoices').select('student_id, status').eq('class_id', classId).eq('period', period),
  ) as Pick<Invoice, 'student_id' | 'status'>[]
  const existingByStudent = new Map(existing.map((e) => [e.student_id, e.status]))

  const result: GenerateResult = { created: 0, updated: 0, skippedPaid: 0 }
  const rows = []

  for (const link of links) {
    if (!link.student) continue
    const status = existingByStudent.get(link.student_id)
    if (status === 'paid') {
      result.skippedPaid++
      continue
    }
    const attendance = records.filter((r) => r.student_id === link.student_id).map((r) => r.status)
    const fee = calculateFee({
      feeType: cls.fee_type,
      classFee: cls.fee_amount,
      customFee: link.custom_fee,
      chargeAbsent: cls.charge_absent,
      attendance,
    })
    if (attendance.length === 0 && !status) continue // không học buổi nào trong kỳ: không tạo hóa đơn
    rows.push({
      student_id: link.student_id,
      class_id: classId,
      period,
      sessions_count: fee.billableCount,
      amount: fee.amount,
      transfer_content: buildTransferContent(link.student.code, period),
    })
    if (status) result.updated++
    else result.created++
  }

  if (rows.length > 0) {
    unwrap(
      await supabase.from('invoices').upsert(rows, { onConflict: 'student_id,class_id,period' }).select('id'),
    )
  }
  return result
}

export function useGenerateInvoices() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ classIds, period }: { classIds: string[]; period: string }) => {
      const total: GenerateResult = { created: 0, updated: 0, skippedPaid: 0 }
      for (const id of classIds) {
        const r = await generateInvoices(id, period)
        total.created += r.created
        total.updated += r.updated
        total.skippedPaid += r.skippedPaid
      }
      return total
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invoicesKey }),
  })
}

export function useSetInvoiceStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Invoice['status'] }) =>
      unwrap(
        await supabase
          .from('invoices')
          .update({ status, paid_at: status === 'paid' ? new Date().toISOString() : null })
          .eq('id', id)
          .select('id'),
      ),
    // Cập nhật lạc quan để bấm "Đã thu" có phản hồi ngay
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: invoicesKey })
      const snapshots = qc.getQueriesData<InvoiceWithRefs[] | InvoiceWithRefs>({ queryKey: invoicesKey })
      for (const [key, data] of snapshots) {
        if (Array.isArray(data)) qc.setQueryData(key, data.map((i) => (i.id === id ? { ...i, status } : i)))
        else if (data && data.id === id) qc.setQueryData(key, { ...data, status })
      }
      return { snapshots }
    },
    onError: (_err, _vars, ctx) => {
      for (const [key, data] of ctx?.snapshots ?? []) qc.setQueryData(key, data)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: invoicesKey }),
  })
}

export function useUpdateInvoice(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Pick<Invoice, 'adjustment' | 'note'>) =>
      unwrap(await supabase.from('invoices').update(patch).eq('id', id).select('id')),
    onSuccess: () => qc.invalidateQueries({ queryKey: invoicesKey }),
  })
}

export function usePublicInvoice(token: string) {
  return useQuery({
    queryKey: ['public-invoice', token],
    retry: 1,
    queryFn: async () => {
      const data = unwrap(await supabase.rpc('get_public_invoice', { token })) as PublicInvoice | null
      return data
    },
  })
}

export function publicInvoiceUrl(token: string): string {
  return `${window.location.origin}/p/${token}`
}
