# Website Quản Lý Mảnh Thuật - Học Viện Ninja

## Thiết lập Supabase (chỉ làm 1 lần)

1. Tạo project mới trên [Supabase](https://supabase.com).
2. Vào **SQL Editor**, dán toàn bộ nội dung file `supabase_schema.sql` và bấm **Run** để tạo 4 bảng (`fragment_catalog`, `game_accounts`, `hunt_targets`, `run_logs`) cùng chính sách bảo mật RLS.
3. Vào **Authentication -> Users -> Add user**, tạo 1 tài khoản Email + Mật khẩu của riêng bạn để đăng nhập website.
4. Vào **Project Settings -> API**, copy **Project URL** và **anon public key** dán vào file `config.js` (hoặc nhập trực tiếp ở mục *Cấu hình Supabase* ngay trên màn hình đăng nhập).

## Chạy Website

- Vì `app.js` tải `data/manh_thuat.json` bằng `fetch()`, hãy mở qua local server (không mở trực tiếp `file://`):
  - Ví dụ: `npx serve website` hoặc `python -m http.server 8080` trong thư mục `website/`, rồi truy cập `http://localhost:8080`.
  - Hoặc đẩy lên **GitHub Pages** / **Vercel** / **Cloudflare Pages**.
- Sau khi đăng nhập lần đầu, bấm nút **"Nạp 100 mảnh vào DB"** ở góc trên bên phải để tự động đẩy toàn bộ dữ liệu từ `data/manh_thuat.json` lên bảng `fragment_catalog` trên Supabase.
