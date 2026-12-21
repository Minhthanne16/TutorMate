# Sổ Lớp – Web app quản lý lớp học thêm

Điểm danh 1 chạm → tự tính học phí → gửi link hóa đơn kèm mã VietQR cho phụ huynh.
Stack: React + Vite + TypeScript, Tailwind CSS v4, component kiểu shadcn/ui, Lucide, TanStack Query, Supabase (Postgres + Auth + RLS).

## Chạy demo trên máy, không cần tạo Supabase cloud (cần Docker Desktop)

```bash
npm install
npx supabase start          # Postgres + Auth chạy trong Docker, tự chạy migration + supabase/seed.sql
cp .env.example .env.local  # VITE_SUPABASE_URL=http://127.0.0.1:54321, VITE_SUPABASE_ANON_KEY = ANON_KEY trong `npx supabase status -o env`
npm run dev                 # http://localhost:5173 – đăng nhập demo@solop.vn / demo1234
```

`npx supabase db reset` để xóa sạch và nạp lại dữ liệu demo. `npx supabase stop` để tắt. Studio xem dữ liệu: http://127.0.0.1:54323

## Chạy trên máy với Supabase cloud (khoảng 10 phút)

**1. Cài đặt**

```bash
npm install
```

**2. Tạo Supabase project** (miễn phí) tại https://supabase.com/dashboard

- Vào **SQL Editor**, dán toàn bộ nội dung `supabase/migrations/20261221000000_init.sql` rồi bấm **Run**.
  (Hoặc dùng Supabase CLI: `npx supabase link --project-ref <id>` rồi `npx supabase db push`.)
- Vào **Authentication → URL Configuration**, đặt *Site URL* là `http://localhost:5173` (sau này đổi thành domain thật).
- (Không bắt buộc) **Authentication → Providers → Google**: bật đăng nhập Google.
- Khi đang phát triển, có thể tắt *Confirm email* trong **Authentication → Providers → Email** để đăng ký xong vào luôn.

**3. Biến môi trường**

```bash
cp .env.example .env.local
# điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY (Project Settings → API)
```

**4. Chạy**

```bash
npm run dev        # http://localhost:5173
npm test           # unit test (tính học phí, tiền, VietQR, lịch học)
npm run build      # kiểm tra type + build production
```

## Deploy lên Vercel

1. Đẩy repo lên GitHub, import vào Vercel (framework: Vite).
2. Thêm 2 biến `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` trong Vercel → Settings → Environment Variables.
3. Trong Supabase → Authentication → URL Configuration: thêm domain Vercel vào *Site URL* và *Redirect URLs*.

`vercel.json` đã cấu hình rewrite để các route như `/p/:token` không bị 404.

## Nâng cấp gói Pro cho giáo viên (thủ công giai đoạn đầu)

Client không thể tự đổi gói. Chạy trong SQL Editor (với quyền admin):

```sql
update public.profiles set plan = 'pro' where id = (select id from auth.users where email = 'giaovien@email.com');
```

## Cấu trúc

```
src/
  app/            router (lazy từng trang), layout (bottom nav mobile / sidebar desktop), guard đăng nhập
  components/ui/  component cơ bản kiểu shadcn/ui
  components/     BankForm, ClassForm, QrPayment, EmptyState, hình minh họa tạm
  features/       auth, onboarding, dashboard, classes, students, sessions, invoices, public-invoice, settings
                  mỗi feature: *Page.tsx + api.ts (hàm Supabase + hook TanStack Query)
  lib/            fee.ts (tính học phí thuần), money.ts, vietqr.ts, date.ts, supabase.ts, types.ts
supabase/migrations/  bảng, RLS, trigger, RPC get_public_invoice
```

## Việc còn lại trước khi ra mắt

- [ ] Quét thử mã QR bằng app của vài ngân hàng phổ biến (VCB, MB, Techcombank, BIDV…) để xác nhận tham số `bank` của SePay.
- [ ] Thay hình minh họa tạm trong `src/components/illustrations.tsx` bằng SVG tải tay từ https://undraw.co (màu #0D9488).
- [ ] Viết test Playwright cho 3 luồng: đăng ký → tạo lớp, điểm danh, tạo học phí → mở trang phụ huynh.
- [ ] Test RLS bằng 2 tài khoản: A không đọc/sửa được dữ liệu của B.
- [ ] Gắn Sentry + PostHog/Umami; thay link "Liên hệ nâng cấp Pro" trong `SettingsPage.tsx` bằng Zalo của bạn.
- [ ] Lighthouse mobile: Performance ≥ 85, Accessibility ≥ 90.
