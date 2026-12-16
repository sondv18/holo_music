# 01 · Mô tả sản phẩm — HOLO Music

**HOLO Music** — phần mềm quản lý **trung tâm âm nhạc** (piano, guitar, violin, trống, thanh nhạc…): học
**1-1 theo gói buổi** với lịch riêng từng học viên, lớp nhóm (thanh nhạc, trống), báo nghỉ và học bù, phòng
tập cho thuê theo giờ, cho thuê / bán nhạc cụ, tiền dạy giáo viên theo cấp, thi cấp độ và biểu diễn.

Thuộc bộ sản phẩm HOLO (dựng từ khuôn HOLO Center): chạy **offline trên một máy Windows** (máy khác trong
trung tâm vào qua Wi‑Fi) hoặc **trên VPS** gắn tên miền; giao diện Việt / Anh, sáng / tối; mã nguồn mở
GPL‑3.0‑or‑later.

## Vấn đề
- Học 1-1 là chính: mỗi học viên một lịch riêng với một giáo viên, một nhạc cụ. Xếp tay trên giấy / Excel
  dễ trùng giáo viên hoặc trùng phòng (phòng piano còn cho thuê tập theo giờ).
- Gói 8 / 12 / 24 buổi có hạn dùng: khó biết học viên còn bao nhiêu buổi, gói nào sắp hết hạn, buổi nào
  được bù, buổi nào mất.
- Báo nghỉ: báo sớm thì được bù, không báo thì trừ buổi, giáo viên nghỉ thì phải bù mà không trừ — tính tay
  hay cãi nhau với phụ huynh.
- Tiền dạy giáo viên theo cấp và theo số buổi, cộng tiền thuê phòng, thuê / bán nhạc cụ — cuối tháng đối soát
  mất công.

## Giải pháp
1. **Danh mục** — chi nhánh, phòng (thiết bị, **cho thuê tập theo giờ** và giá giờ), khóa theo nhạc cụ,
   **gói buổi** (số buổi, hạn dùng, giá), **cấp giáo viên** (tiền dạy một buổi 60 phút), giáo viên (cấp,
   nhạc cụ dạy).
2. **Học 1-1 theo gói** — đăng ký một lần: chọn gói, giáo viên, phòng, lịch tuần → phần mềm tạo lớp riêng,
   sinh đủ số buổi, **chặn trùng giáo viên / phòng**, chốt giá và hạn gói. Mua thêm gói, gia hạn có lý do.
3. **Lớp nhóm** — thanh nhạc, trống: lớp nhiều học viên, học phí trọn khóa / tháng / buổi như khuôn Center.
4. **Báo nghỉ & học bù** — báo trước đủ số giờ (Cài đặt) → không trừ buổi, được xếp buổi bù trong hạn; báo
   muộn / không báo → trừ buổi; giáo viên nghỉ → tự thêm buổi bù, không trừ, hạn gói kéo theo.
5. **Phòng tập** — lưới phòng theo ngày (buổi học + lượt thuê), đặt phòng chống trùng với buổi học, thu tiền
   vào sổ quỹ, hủy sớm hoàn đủ / hủy muộn giữ phí, ghi nhận không đến.
6. **Nhạc cụ** — cho thuê có cọc, nhận trả tính tiền theo ngày + phí hư hỏng, hoàn cọc; bán nhạc cụ có giảm
   giá theo mức quyền.
7. **Tiền dạy & tiến độ** — tiền dạy theo cấp × phút buổi học, chốt kỳ; thi cấp độ (ABRSM, Trinity…) và
   biểu diễn ghi vào hồ sơ, thi đạt cập nhật trình độ.

Cộng phần **kiểm soát chung** của bộ HOLO: phân quyền theo vai trò và chi nhánh, nhật ký người / thời điểm /
lý do sửa hủy giảm giá, chứng từ đã chốt chỉ điều chỉnh bằng chứng từ liên kết, chống gửi trùng khi mất
mạng, tìm kiếm lọc, xuất Excel, sao lưu, kiểm két cuối ca.

## Người dùng
| Vai trò | Việc chính |
|---|---|
| Chủ trung tâm | Toàn quyền, cài đặt chính sách, cấp giáo viên, chốt tiền dạy, xem báo cáo |
| Quản lý | Lịch, học viên, gói, học phí, giảm giá lớn, hoàn phí, phòng tập, nhạc cụ, báo cáo |
| Giáo vụ | Tiếp nhận, đăng ký học 1-1 / lớp nhóm, lịch, báo nghỉ, học bù, đặt phòng tập |
| Thu ngân | Thu học phí, thu tiền phòng tập, cho thuê / bán nhạc cụ, thu chi, kiểm két |
| Giáo viên | Xem lịch dạy và phòng, điểm danh, ghi nội dung / bài tập / nhận xét, xem tiền dạy của mình |

## Ngoài phạm vi bản 0.1
- Gửi tin nhắc lịch / hết gói cho phụ huynh (Zalo / SMS) — GĐ2.
- Bán phụ kiện có tồn kho (dây đàn, sách) — bản 0.1 ghi thu khác trong sổ quỹ.
- Cổng phụ huynh / học viên tự xem lịch, đặt phòng tập — GĐ3.
- Học trực tuyến, ghi âm / video bài tập — ngoài phạm vi.
