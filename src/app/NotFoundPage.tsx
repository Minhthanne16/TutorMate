import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common'

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <EmptyState
        illustration="calendar"
        title="Không tìm thấy trang"
        description="Đường dẫn có thể đã sai hoặc trang đã bị xóa."
        action={
          <Button asChild>
            <Link to="/">Về trang chủ</Link>
          </Button>
        }
      />
    </div>
  )
}
