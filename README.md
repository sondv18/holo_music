# HOLO Music

Phần mềm quản lý **trung tâm âm nhạc**: học **1-1 theo gói buổi** (8 / 12 / 24 buổi có hạn dùng) với lịch riêng từng học viên, lớp nhóm (thanh nhạc, trống), báo nghỉ và học bù, giáo viên nghỉ không trừ buổi, phòng tập cho thuê theo giờ, cho thuê / bán nhạc cụ, tiền dạy giáo viên theo cấp, thi cấp độ và biểu diễn, học phí và công nợ. Chạy trên máy Windows không cần mạng (máy khác trong trung tâm vào qua Wi-Fi) hoặc trên VPS gắn tên miền.

Dựng từ khuôn HOLO Center của bộ HOLO. Giấy phép: GPL-3.0-or-later.

## Cách trung tâm dùng

```
Danh mục: khóa theo nhạc cụ → gói buổi → cấp giáo viên → phòng (phòng nào cho thuê tập)
Học viên mới → + Đăng ký học 1-1 (gói, giáo viên, lịch tuần) hoặc + Vào lớp nhóm → Thu tiền
Học viên báo nghỉ → buổi học → Báo nghỉ → (đúng hạn) Xếp buổi bù
Phòng tập: bấm ô trống → đặt → thu tiền · Nhạc cụ: cho thuê / nhận trả / bán
Cuối tháng → học phí tháng (lớp nhóm) → báo cáo gói còn lại → chốt kỳ tiền dạy
```

Quy tắc nghiệp vụ (mã BR-xx lõi, BR-Mxx âm nhạc; test đặt tên theo mã): [docs/02-dac-ta.md](docs/02-dac-ta.md). Kế hoạch: [docs/03-ke-hoach.md](docs/03-ke-hoach.md).

## Trạng thái

Bản 0.1.0 (Giai đoạn 1): lõi giáo dục giữ từ khuôn HOLO Center (lớp, lịch chống trùng, ghi danh, điểm danh, học bù, học phí, công nợ, bảo lưu / chuyển lớp / thôi học, tiền công, thu chi, kiểm két, báo cáo, nhật ký, 5 vai trò và phạm vi chi nhánh, xuất Excel, sao lưu, tiếng Việt / English, bản Windows và VPS) cộng phần âm nhạc: gói buổi có hạn, học 1-1, báo nghỉ / học bù / giáo viên nghỉ, cấp giáo viên, phòng tập cho thuê theo giờ, cho thuê / bán nhạc cụ, thi cấp độ và biểu diễn, báo cáo gói còn lại, công suất phòng, doanh thu theo nguồn.

## Chạy khi phát triển

Cần Node 26 và pnpm 10.

```bash
pnpm install
pnpm dev          # máy chủ :48180 (tsx watch) + giao diện Vite :5180
pnpm typecheck && pnpm lint && pnpm test
pnpm build        # apps/web/dist + apps/server/dist/main.cjs
```

Chạy bản đã build:

```bash
MU_WEB_DIR=apps/web/dist node apps/server/dist/main.cjs
```

Mở trình duyệt tại địa chỉ máy chủ in ra, tạo tài khoản chủ trung tâm.

Dữ liệu mẫu để thử (chỉ trên dữ liệu thử): `node scripts/seed-demo.mjs http://127.0.0.1:48180` — máy chủ chưa thiết lập thì script tự tạo tài khoản chủ; đã thiết lập thì đặt `MU_SEED_USER` / `MU_SEED_PASS`. Mật khẩu tài khoản mẫu chỉ ghi vào `.devdata/tai-khoan-mau.txt`.

## Cài trên VPS

```bash
curl -fsSL https://raw.githubusercontent.com/sondv18/holo_music/main/deploy/install.sh -o install.sh
sudo bash install.sh
```

Docker + Caddy (HTTPS tự động), sao lưu hằng ngày. Chi tiết: [docs/04-cai-dat-vps.md](docs/04-cai-dat-vps.md).

## Biến môi trường

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `MU_DATA_DIR` | Thư mục dữ liệu (`music.db`, `secret.key`, log) | `%LOCALAPPDATA%\MusicHoloAI\data` hoặc `~/.local/share/MusicHoloAI/data` |
| `MU_PORT` | Cổng | 48180 (chế độ máy tự tìm cổng trống) |
| `MU_WEB_DIR` | Thư mục giao diện đã build | — |
| `MU_SECRET` | Chuỗi bí mật để mã hóa thông tin nhạy cảm (nên đặt trên VPS); nếu trống tự sinh `secret.key` | — |
| `MU_MODE` | `desktop` hoặc `server` (VPS) | desktop |
| `MU_PUBLIC_HOSTS` | Tên miền được phép (chế độ server) | — |
| `MU_SETUP_TOKEN` | Mã bắt buộc khi tạo tài khoản chủ trên VPS | sinh ngẫu nhiên, in ra log và file `setup-token.txt` |
| `MU_HOST`, `MU_ALLOW_LAN` | Địa chỉ lắng nghe (server); cho máy khác trong LAN truy cập (desktop) | 127.0.0.1 ở desktop, 0.0.0.0 ở server |
| `MU_SECURE_COOKIE`, `MU_TRUST_PROXY` | Cookie chỉ qua HTTPS; IP proxy tin cậy (sau Caddy/Nginx) | 1; loopback,uniquelocal |
| `MU_BACKUP_DIR`, `MU_BACKUP_KEEP` | Thư mục sao lưu hằng ngày; số bản giữ lại | `<dữ liệu>/backups`; 14 |

## Cấu trúc

```
apps/server     Fastify 5 + node:sqlite, API /api/v1
apps/web        React 19 + Vite + Tailwind 4 + TanStack Query
packages/shared Kiểu dữ liệu, Zod, vai trò/quyền, bản dịch
tests           Test API bằng vitest
docs            Mô tả, đặc tả, kế hoạch
```

Tài liệu chi tiết: [docs/README.md](docs/README.md).

## Miễn trừ trách nhiệm, điều khoản bổ sung, bảo mật

HOLO Music được cung cấp **nguyên trạng, không có bảo hành**. Tác giả chỉ chịu trách nhiệm về bản phát hành chính thức tại kho mã này; **bản do người khác sửa đổi, đóng gói lại hoặc tải từ nguồn khác thuộc trách nhiệm của người sửa đổi, phân phối**, kể cả lỗi bảo mật do họ gây ra.

- [MIEN-TRU-TRACH-NHIEM.md](MIEN-TRU-TRACH-NHIEM.md): miễn trừ trách nhiệm (tiếng Việt, có tóm tắt tiếng Anh).
- [DIEU-KHOAN-BO-SUNG.md](DIEU-KHOAN-BO-SUNG.md): điều khoản bổ sung theo Điều 7 GPL-3 (bản sửa đổi phải ghi rõ, không dùng tên và thương hiệu HOLO, bồi hoàn).
- [SECURITY.md](SECURITY.md): cơ chế bảo mật và cách báo lỗ hổng (báo riêng, không mở issue công khai).

The additional terms under GPLv3 section 7 in `DIEU-KHOAN-BO-SUNG.md` apply to this program and all modified versions.
