import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, Field, Textarea } from '@/components/ui/primitives'
import { ErrorBox, PageHeader, Spinner } from '@/components/common'
import { parseStudentList, useAddStudents, useClass } from '@/features/classes/api'

const EXAMPLE = `Nguyễn Văn An - Chị Hoa - 0912345678
Trần Thị Bình - Anh Tuấn - 0987654321
Lê Minh Châu`

/** Thêm hàng loạt: dán nhiều dòng, xem trước rồi xác nhận. */
export function ImportStudentsPage() {
  const { id = '' } = useParams()
  const cls = useClass(id)
  const add = useAddStudents(id)
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const parsed = useMemo(() => parseStudentList(text), [text])

  async function confirm() {
    setError(null)
    try {
      const created = await add.mutateAsync(parsed)
      toast.success(`Đã thêm ${created.length} học sinh`)
      navigate(`/classes/${id}`)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        back={
          <Button asChild variant="ghost" size="icon" aria-label="Quay lại">
            <Link to={`/classes/${id}`}>
              <ArrowLeft />
            </Link>
          </Button>
        }
        title="Dán danh sách học sinh"
        description={cls.data?.name}
      />

      <div className="flex flex-col gap-4">
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <Field
              label="Mỗi dòng một học sinh"
              htmlFor="list"
              hint="Dạng: Tên học sinh - Tên phụ huynh - SĐT. Chỉ tên là bắt buộc. Có thể copy thẳng từ Excel."
            >
              <Textarea
                id="list"
                className="min-h-48 font-mono text-sm"
                placeholder={EXAMPLE}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </Field>
          </CardContent>
        </Card>

        {error && <ErrorBox message={error} />}

        {parsed.length > 0 && (
          <Card>
            <CardContent className="pt-4 md:pt-6">
              <p className="mb-3 font-semibold">Xem trước · {parsed.length} học sinh</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3 font-medium">#</th>
                      <th className="py-2 pr-3 font-medium">Học sinh</th>
                      <th className="py-2 pr-3 font-medium">Phụ huynh</th>
                      <th className="py-2 font-medium">SĐT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {parsed.map((s, i) => (
                      <tr key={i}>
                        <td className="py-2 pr-3 text-muted-foreground">{i + 1}</td>
                        <td className="py-2 pr-3 font-medium">{s.full_name}</td>
                        <td className="py-2 pr-3">{s.parent_name ?? '—'}</td>
                        <td className="py-2 tabular-nums">{s.parent_phone ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="sticky bottom-20 lg:bottom-4">
          <Button size="lg" className="w-full shadow-lg" disabled={parsed.length === 0 || add.isPending} onClick={confirm}>
            {add.isPending ? <Spinner className="text-primary-foreground" /> : <Check />}
            Thêm {parsed.length > 0 ? parsed.length : ''} học sinh vào lớp
          </Button>
        </div>
      </div>
    </div>
  )
}
