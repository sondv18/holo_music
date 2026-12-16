# HOLO Music — ghi chú cho Claude

- Phần mềm quản lý **trung tâm âm nhạc**: học 1-1 theo gói buổi, lớp nhóm, báo nghỉ / học bù, phòng tập cho thuê
  theo giờ, cho thuê / bán nhạc cụ, tiền dạy theo cấp giáo viên, thi cấp độ / biểu diễn. Nghiệp vụ và mã quy tắc
  ở `docs/02-dac-ta.md`: `BR-xx` (lõi, giữ từ khuôn HOLO Center), `BR-Mxx` (âm nhạc, test ở `tests/music.test.ts`).
- Lõi giữ từ khuôn: **lớp & buổi** (`classes`, `class_sessions`, chống trùng phòng / giáo viên — `app/schedule.ts`
  `findConflicts`, cũng xét lượt thuê phòng tập), **ghi danh** (`app/enrollments.ts`), **điểm danh** (trừ buổi, học
  bù, báo nghỉ — `app/attendance.ts`), **học phí** (`app/fees.ts`).
- Phần âm nhạc: gói buổi, học 1-1 (`classes.kind = 'private'`, sức chứa 1), mua thêm / gia hạn — `app/packages.ts`;
  phòng tập — `app/practice.ts`; nhạc cụ — `app/instruments.ts`; cấp giáo viên — `app/catalog.ts`; thi —
  `app/students.ts`; hàm thuần dùng chung (hạn gói, báo nghỉ, tiền phòng, tiền thuê) — `packages/shared/src/music.ts`.
- Tiền phòng tập / nhạc cụ ghi thẳng vào sổ quỹ (`cash.addLinkedEntry`, có `ref_type`/`ref_id`); phiếu liên kết
  không xóa tay.
- Lịch học lưu `day` (YYYY-MM-DD theo múi giờ trung tâm) + `start_min`/`end_min`; mốc thời gian khác lưu ms UTC.
- Dựng từ khuôn HOLO Center (`D:/ai_code/holo_center`, chỉ đọc, không sửa). Monorepo pnpm: `apps/server`
  (Fastify 5 + node:sqlite), `apps/web` (React 19 + Vite + Tailwind 4), `packages/shared` (`@music/shared`).
- Tên kỹ thuật `MusicHoloAI`; tiền tố biến `MU_`; cổng 48180; localStorage `mu.`; cookie phiên `musid`; repo
  `sondv18/holo_music` (chưa tạo).
- Node 26 portable trên máy dev: `export PATH="/d/ai_code/pos_local/.tools/node:$PATH"`; `npx` không chạy, dùng
  `pnpm exec`.
- Trước khi commit: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- Giao diện tiếng Việt qua `t()`; câu mới phải có bản tiếng Anh: `node scripts/i18n.mjs missing thieu.json` rồi
  `node scripts/i18n.mjs merge thieu.json "Nhóm"`. Không bọc tiếng Việt trong dấu nháy kép trang trí; không
  font-weight 800 (dùng 700).
- Mọi route API trong `apps/server/src/http/routes.ts`; kiểm quyền `requirePerm` (`app/perm.ts`) theo
  `packages/shared/src/roles.ts` (quyền riêng: `room.view`, `room.book`, `instrument.manage`); phạm vi chi nhánh qua
  `app/scope.ts`. `badRequest` trả 422, `conflict` trả 409 kèm mã.
- Tiền số nguyên đồng. Migration chỉ thêm mới (phần âm nhạc: `0003_music`). Máy chủ đọc `index.html` một lần lúc
  khởi động.
- Giấy phép & miễn trừ bắt buộc (MIEN-TRU-TRACH-NHIEM / DIEU-KHOAN-BO-SUNG / SECURITY + ô đồng ý ở Thiết lập
  lần đầu). Không nhúng khóa / mật khẩu mặc định vào mã.
- Dữ liệu mẫu để thử: `node scripts/seed-demo.mjs <địa-chỉ>` (tạo qua API, tài khoản do người chạy đặt).
