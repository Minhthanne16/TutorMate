# CLAUDE.md – Hướng dẫn cho AI agent làm việc trên repo Sổ Lớp

Sản phẩm: web app (PWA) cho giáo viên dạy thêm. Vòng lặp cốt lõi: **điểm danh → tính học phí → thu tiền bằng VietQR**.
Người dùng chính dùng điện thoại; phụ huynh chỉ mở link `/p/:token`, không đăng nhập.

## Lệnh

- `npm run dev` – chạy local
- `npm test` – Vitest (bắt buộc pass trước khi commit)
- `npm run typecheck` – TypeScript strict
- `npm run lint` – oxlint
- `npm run build` – typecheck + build production

Sau mỗi thay đổi: chạy `npm test && npm run build` và sửa hết lỗi.

## Kiến trúc

- `src/features/<feature>/api.ts`: toàn bộ truy cập Supabase + hook TanStack Query của feature đó. Component **không** gọi `supabase` trực tiếp.
- `src/lib/fee.ts`: logic tính học phí thuần, có test. Mọi thay đổi quy tắc tính tiền phải sửa ở đây và thêm test.
- `src/lib/vietqr.ts`: danh sách ngân hàng + `buildQrUrl()`. Đổi nhà cung cấp ảnh QR chỉ sửa hàm này.
- `src/app/router.tsx`: route lazy theo trang. Thêm trang mới theo cùng mẫu.
- `supabase/migrations/`: mỗi thay đổi schema là một file mới `YYYYMMDDHHMMSS_<tên>.sql`. Không sửa file migration đã chạy.

## Quy ước bắt buộc

1. TypeScript strict, không dùng `any`. Kiểu bảng nằm ở `src/lib/types.ts` (có thể thay bằng `supabase gen types`).
2. Tiền là số nguyên (đồng). Chỉ format khi hiển thị qua `lib/money.ts` (`formatVND`, `formatVNDShort`).
3. Giao diện 100% tiếng Việt, giọng thân thiện, không thuật ngữ kỹ thuật.
4. Chỉ dùng component trong `src/components/ui` (kiểu shadcn/ui) và icon `lucide-react`. Không cài thêm thư viện UI.
5. Không hard-code màu: chỉ dùng token trong `src/index.css` (`bg-primary`, `text-muted-foreground`, `bg-success-soft`…).
6. Mobile-first: kiểm tra ở 375px trước, sau đó 1280px. Vùng chạm tối thiểu 44×44px (`h-11`), chữ nội dung 16px.
7. Danh sách rỗng luôn dùng `<EmptyState>` (hình + một câu + một nút).
8. Hành động thường dùng (điểm danh, đánh dấu đã thu) cập nhật ngay và có toast "Hoàn tác" thay cho hộp xác nhận.
9. Xóa lớp / học sinh = lưu trữ (`archived_at`, `left_at`), không xóa cứng.
10. Mọi bảng mới phải bật RLS và có policy `teacher_id = auth.uid()` trong cùng migration.
11. Phụ huynh không bao giờ đọc bảng trực tiếp: chỉ qua RPC `get_public_invoice(token)`, không trả SĐT phụ huynh.
12. Biến môi trường chỉ có `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Không bao giờ đưa service-role key vào frontend hay commit.
13. Giới hạn gói Free (20 học sinh) được kiểm tra bằng trigger trong DB, không chỉ ở frontend.

## Quy tắc tính học phí (lib/fee.ts)

- `per_session`: số buổi (có mặt + vắng không phép nếu lớp bật `charge_absent`) × đơn giá. Vắng có phép không tính.
- `per_month`: đơn giá cố định; học sinh không có buổi nào trong kỳ thì không thu.
- `class_students.custom_fee` (nếu có) thay đơn giá lớp.
- Tạo lại học phí chỉ cập nhật hóa đơn `unpaid`, không ghi đè `paid`, không đụng `adjustment` / `note`.
- Tổng phải trả = `amount + adjustment`, không âm.
- Nội dung chuyển khoản: `HP {MÃ_HS} T{THÁNG}`, không dấu, ≤ 25 ký tự.

## KHÔNG làm trong MVP

Đối soát chuyển khoản tự động qua webhook, gửi Zalo OA/SMS tự động, tài khoản trợ giảng / phân quyền,
app native, thanh toán gói Pro trong app, chấm điểm / bài tập / sổ liên lạc.

## Asset

- Font Be Vietnam Pro qua `@fontsource/be-vietnam-pro` (400/500/600/700), SIL OFL.
- Icon: Lucide (ISC).
- Hình minh họa: hiện là SVG tạm tự vẽ trong `src/components/illustrations.tsx`. Bản chính thức tải **tay** từ unDraw
  (https://undraw.co/license): không tải hàng loạt, không dùng để huấn luyện AI.
- Logo ngân hàng: trường `logo` từ `https://api.vietqr.io/v1/banks`.

## Việc tiếp theo (theo thứ tự)

1. Test Playwright cho 3 luồng chính (đăng ký → tạo lớp → thêm 20 HS; điểm danh; tạo học phí → mở `/p/:token`).
2. Test RLS bằng 2 user.
3. Sentry + analytics, landing page ngắn với form đăng ký dùng thử.
