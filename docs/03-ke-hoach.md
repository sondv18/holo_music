# 03 · Kế hoạch xây dựng — HOLO Music

Nguyên tắc:
- **Dựng từ khuôn HOLO Center** (`D:/ai_code/holo_center`, chỉ đọc): giữ đăng nhập, phân quyền, i18n, sáng / tối,
  launcher Windows, bộ cài, Docker, CI, lõi lớp – buổi – ghi danh – điểm danh – học phí, nhân sự, tiền công,
  thu chi, kiểm két; thêm phần riêng ngành âm nhạc (học 1-1 theo gói, phòng tập, nhạc cụ, cấp giáo viên, thi).
- Logic chống trùng phòng tập tham khảo HOLO Sport (đặt sân theo giờ), dùng chung `findConflicts` với lịch học.
- Quy tắc nghiệp vụ theo mã `BR-xx` (lõi) và `BR-Mxx` (âm nhạc) trong `02-dac-ta.md`; test đặt tên theo mã.
- Giấy phép & miễn trừ bắt buộc: `MIEN-TRU-TRACH-NHIEM.md`, `DIEU-KHOAN-BO-SUNG.md`, `SECURITY.md`, ô đồng ý ở
  Thiết lập lần đầu.

## Tên

| | Giá trị |
|---|---|
| Tên hiển thị | HOLO Music |
| Tên kỹ thuật (exe, thư mục dữ liệu, registry, mutex) | `MusicHoloAI` |
| Repo | `sondv18/holo_music` (thư mục máy `D:/ai_code/holo_music`) — chưa tạo |
| Thư mục dữ liệu Windows | `%LOCALAPPDATA%\MusicHoloAI\data`, file `music.db` |
| Tiền tố biến môi trường | `MU_` (`MU_DATA_DIR`, `MU_WEB_DIR`, `MU_PORT`, `MU_MODE`, `MU_ALLOW_LAN`, `MU_PUBLIC_HOSTS`…) |
| Khóa localStorage | `mu.` (`mu.lang`, `mu.mode`, `mu.accent`, `mu.menu`, `mu.nav`) |
| Gói | `@music/shared`, `@music/web`, `@music/server` |
| Cổng mặc định | 48180 |
| Ảnh Docker | `ghcr.io/sondv18/holo_music` |

> Đã phát hành thì **không đổi tên kỹ thuật**. Chỉ đổi tên hiển thị.

## Giai đoạn 0 — Dựng khung ✅
- Sao chép khuôn Center → đổi tên theo bảng (kể cả cookie phiên `musid`, tiền tố sao lưu `music-`, icon
  favicon / đăng nhập / `launcher/assets/app.ico`), phiên bản 0.1.0 ở cả 4 `package.json`.
- Menu: Tổng quan, Lịch học, Lớp học, Học viên, Học phí, **Phòng tập**, **Nhạc cụ**, Khóa – gói & phòng,
  Nhân sự, Thu chi, Tiền công, Nhật ký, Cài đặt.
- Quyền mới `room.view`, `room.book`, `instrument.manage`.

**Xong khi:** typecheck, lint, test, build qua; chạy được; đăng nhập được.

## Giai đoạn 1 — MVP → bản 0.1 ✅
| STT | Phần | Quy tắc |
|---|---|---|
| 1 | Lõi giữ từ khuôn Center: lớp, lịch chống trùng, ghi danh, điểm danh, học phí, bảo lưu, chuyển lớp, tiền dạy, phân quyền, thu chi, báo cáo | BR-01..33 |
| 2 | Gói buổi 8 / 12 / 24 có hạn dùng; hết hạn mất buổi chưa học | BR-M01, BR-M03 |
| 3 | Đăng ký học 1-1: lớp riêng, sinh đủ buổi, chống trùng giáo viên / phòng | BR-M02 |
| 4 | Mua thêm gói, gia hạn có lý do + phí, bảo lưu cộng hạn | BR-M04, BR-M05 |
| 5 | Báo nghỉ trước X giờ → bù; không báo → trừ; giáo viên nghỉ → bù, không trừ | BR-M06..M09 |
| 6 | Cấp giáo viên, tiền dạy theo cấp × phút | BR-M10 |
| 7 | Phòng tập cho thuê theo giờ: chống trùng với buổi học, thu tiền, hủy / hoàn, không đến | BR-M11..M13 |
| 8 | Nhạc cụ: cho thuê có cọc, nhận trả, bán có giảm giá theo mức | BR-M14..M16 |
| 9 | Thi cấp độ, biểu diễn; báo cáo gói còn lại, công suất phòng, doanh thu theo nguồn, tiến độ | BR-M17 |

**Xong khi:** dữ liệu mẫu (`scripts/seed-demo.mjs`) chạy trọn một tháng: học 1-1 theo gói, lớp nhóm, báo nghỉ,
giáo viên nghỉ, phòng tập, thuê / bán nhạc cụ, thi, tiền dạy; test theo mã BR qua.

## Giai đoạn 2 — Mở rộng → bản 0.2
1. Nhắc lịch học, nhắc gói sắp hết buổi / hết hạn cho phụ huynh (mẫu tin Zalo / SMS, lịch sử gửi).
2. Lịch tuần theo giáo viên (lưới), kéo thả đổi lịch 1-1, tìm khung giờ trống của giáo viên + phòng.
3. Phụ kiện có tồn kho (dây đàn, sách, phím); bảo dưỡng nhạc cụ (lịch lên dây, sửa chữa có chi phí).
4. Học thử miễn phí, danh sách chờ giáo viên; khuyến mãi gói (combo anh chị em, mã ưu đãi).
5. Chương trình biểu diễn: danh sách tiết mục, vé / phí tham gia, in chương trình.
6. Đặt phòng tập lặp lại theo tuần; giá giờ cao điểm.

## Giai đoạn 3 — Hoàn thiện & phát hành → 1.0
- Cổng phụ huynh / học viên xem lịch, buổi còn lại, tự báo nghỉ, đặt phòng tập (bản VPS).
- Hướng dẫn nhanh, nút xóa dữ liệu mẫu; kiểm thử ở trung tâm thật; phát hành `v1.0.0`.

## Ghi chú kỹ thuật
- HOLO Music không phải khuôn: sản phẩm khác trong nhóm giáo dục vẫn sao chép từ HOLO Center.
- Học 1-1 = lớp `classes.kind = 'private'` sức chứa 1; mọi luật lõi (chống trùng, điểm danh, học bù, bảo lưu,
  tiền dạy) dùng lại nguyên. Gói gắn vào ghi danh (`enrollments.package_id`, `expires_day`), lịch sử mua /
  gia hạn ở `package_events`.
- Lượt thuê phòng tập (`room_bookings`) được `findConflicts` coi như buổi học khi xếp lịch, và ngược lại.
- Tiền phòng tập, thuê / bán nhạc cụ, cọc ghi thẳng vào `cash_entries` có `ref_type` / `ref_id`; phiếu liên kết
  không xóa tay được (hủy đúng nghiệp vụ để có phiếu hoàn).
- Cookie phiên `musid` — khác tên với các sản phẩm HOLO khác để chạy song song trên `127.0.0.1` không đăng xuất
  lẫn nhau.
