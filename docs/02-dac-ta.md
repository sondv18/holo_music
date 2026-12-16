# 02 · Đặc tả nghiệp vụ và kỹ thuật — HOLO Music

Tiền lưu **số nguyên đồng**. Mốc thời gian (tạo, sửa, hủy) lưu **mili-giây UTC**. Lịch học là dữ liệu lịch:
lưu **ngày** `YYYY-MM-DD` theo múi giờ trung tâm + **phút trong ngày** (`start_min`, `end_min`), so trùng trên
hai giá trị này. Mỗi quy tắc có mã `BR-xx`; test trong `tests/` đặt tên theo mã.

Mục 1–13 là **lõi giữ từ khuôn HOLO Center** (lớp & buổi, ghi danh, điểm danh, học phí, tiền dạy, phân quyền,
thu chi); mục 14–19 là **phần riêng trung tâm âm nhạc**, mã `BR-Mxx`, test ở `tests/music.test.ts`.

## 1. Quy trình
```
Tiếp nhận (học viên tiềm năng) → kiểm tra đầu vào (điểm, trình độ) → tư vấn khóa
  → ghi danh vào lớp (chốt giá, giảm giá có lý do) → lập khoản phải thu → thu học phí (một hay nhiều lần)
  → học theo lịch: giáo viên điểm danh từng buổi, ghi nội dung / bài tập / nhận xét
  → vắng có phép: xếp học bù · bận dài: bảo lưu · đổi lớp: chuyển lớp · nghỉ hẳn: thôi học + hoàn phí
  → cuối kỳ: kiểm tra, kết quả; tiền công giáo viên theo buổi dạy; chốt kỳ lương; báo cáo
```

## 2. Danh mục
- **Chi nhánh** `branches`: tên, địa chỉ, đang dùng. Có ít nhất một chi nhánh (tạo sẵn khi thiết lập).
- **Phòng** `rooms`: chi nhánh, tên, sức chứa, thiết bị, **cho thuê tập** (có / không) và **giá giờ**, đang dùng.
- **Khóa học** `courses`: mã, tên, **nhạc cụ**, trình độ, **số buổi**, **phút mỗi buổi**, **kiểu học phí** `fee_mode`
  (`course` trọn khóa · `month` theo tháng · `session` theo buổi), **đơn giá** (giá trọn khóa / giá tháng / giá
  một buổi), mô tả.
- **Nhân sự** `staff` (giữ từ khuôn): tên, SĐT, tài khoản gắn kèm, **là giáo viên**, **cách tính tiền
  dạy** `pay_kind` (`session` theo buổi / `hour` theo giờ), **đơn giá dạy**, lương cứng có lịch sử.

## 3. Lớp & lịch học
- **Lớp** `classes`: mã, tên, khóa, chi nhánh, phòng, giáo viên, sĩ số tối đa, ngày khai giảng, **số buổi**
  (lấy từ khóa, sửa được), kiểu học phí + đơn giá (chốt từ khóa lúc tạo lớp, sửa được trước khi có ghi danh),
  **đơn giá dạy** riêng của lớp (trống = theo giáo viên), **mẫu lịch tuần** (thứ, giờ bắt đầu, số phút),
  trạng thái `planned` / `open` / `finished` / `cancelled`.
- **Buổi học** `class_sessions`: lớp, số thứ tự, ngày, `start_min`, `end_min`, phòng, giáo viên, loại
  (`regular` chính · `extra` bù cuối khóa / thêm · `makeup` buổi học bù riêng), trạng thái `scheduled` / `done`
  / `cancelled`, nội dung bài, bài tập, lý do hủy, tiền dạy chốt (`teacher_pay`).

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-01 | Hai buổi chưa hủy **cùng phòng**, cùng ngày, giờ giao nhau | Chặn `409 ROOM_CONFLICT`, báo lớp đang chiếm phòng |
| BR-02 | Hai buổi chưa hủy **cùng giáo viên**, giờ giao nhau (kể cả khác chi nhánh) | Chặn `409 TEACHER_CONFLICT` |
| BR-03 | Sinh lịch cho lớp | Theo mẫu tuần từ ngày khai giảng đến đủ số buổi, **bỏ ngày nghỉ lễ** (Cài đặt); một buổi trùng → không sinh buổi nào (tất cả hoặc không), trả danh sách trùng |
| BR-04 | Đổi lịch một buổi (ngày, giờ, phòng, giáo viên) | Kiểm lại BR-01/02; bắt buộc lý do; lưu nhật ký giá trị cũ / mới; buổi đã dạy không đổi được |
| BR-05 | Hủy buổi (giáo viên ốm, lễ…) | Bắt buộc lý do; không trừ buổi học viên, không tính tiền dạy; tùy chọn **thêm buổi bù cuối khóa** (kiểm trùng) |
| BR-06 | Trung tâm hủy lớp | Hủy mọi buổi chưa dạy; mọi ghi danh đang học / bảo lưu chuyển **thôi học, hoàn 100%** giá trị buổi còn lại (BR-17) |

## 4. Học viên & ghi danh
- **Học viên** `students`: mã `HVnnnnn`, họ tên, ngày sinh, SĐT, email, trường / nơi làm, **phụ huynh** (tên,
  quan hệ, SĐT), chi nhánh, nguồn biết đến, trạng thái `lead` tiềm năng / `active` đang học / `inactive`,
  ghi chú. Tìm kiếm không dấu theo tên, mã, SĐT học viên và SĐT phụ huynh.
- **Kiểm tra & kết quả** `student_tests`: ngày, loại (`placement` đầu vào / `quiz` / `midterm` / `final`),
  lớp (nếu có), điểm / thang điểm, trình độ xếp, nhận xét.
- **Ghi danh** `enrollments`: học viên, lớp, mã `GDyyMMnnnn`, kiểu học phí + đơn giá **chốt**, **số buổi**
  mua (trọn khóa / gói buổi), giảm giá + lý do, ngày bắt đầu / kết thúc, trạng thái `active` / `reserved`
  bảo lưu / `transferred` đã chuyển / `withdrawn` thôi học / `completed` hoàn thành, liên kết ghi danh
  nguồn / đích khi chuyển lớp, `client_key`.

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-07 | Ghi danh khi lớp đã đủ sĩ số | Chặn `409 CLASS_FULL` (sĩ số = ghi danh `active` + `reserved`) |
| BR-08 | Ghi danh trùng: đã có ghi danh đang học / bảo lưu ở lớp đó | Chặn `409 ALREADY_ENROLLED` |
| BR-09 | Gửi lại yêu cầu ghi danh / phiếu thu (mất mạng, bấm hai lần) | Cùng `client_key` → trả lại bản ghi đã tạo, không tạo thêm |
| BR-10 | Ghi danh lớp **trọn khóa** khi lớp đã học một phần | Số buổi mặc định = số buổi chưa dạy còn lại; học phí = giá khóa × số buổi ÷ tổng buổi (làm tròn đồng) |
| BR-11 | Học viên tiềm năng ghi danh | Tự chuyển trạng thái `active`; hết ghi danh đang học → không tự đổi |

## 5. Điểm danh, trừ buổi, học bù
- `attendance`: buổi, ghi danh, học viên, trạng thái `present` có mặt / `late` muộn / `excused` vắng có phép /
  `absent` vắng không phép, nhận xét, **buổi vắng được bù** (`makeup_of`), người / giờ điểm danh.

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-12 | Điểm danh lại một buổi | Mỗi (buổi, học viên) **một dòng**: lần sau cập nhật, không thêm dòng; buổi chuyển `done`, chốt tiền dạy |
| BR-13 | Trừ buổi | `present`, `late`, `absent` **tính là đã dùng buổi**; `excused` không trừ (Cài đặt *Vắng không phép vẫn trừ buổi*, mặc định bật; tắt thì `absent` cũng không trừ) |
| BR-14 | Học bù | Chỉ buổi `excused` (hoặc buổi bị hủy riêng học viên) được bù; xếp vào buổi khác **cùng khóa** (lớp khác hay buổi bù riêng); mỗi buổi vắng bù **một lần**; buổi bù có mặt thì trừ buổi như bình thường |
| BR-15 | Học viên bảo lưu / đã chuyển / thôi học | Không có trong danh sách điểm danh các buổi trong thời gian đó |
| BR-16 | Gói buổi đã hết (kiểu `session`) mà vẫn học | Vẫn điểm danh được; mỗi buổi dùng vượt gói **tự lập khoản phải thu** một buổi (đơn giá chốt); sửa thành `excused` thì hủy khoản đó |

## 6. Bảo lưu, chuyển lớp, thôi học, hoàn phí
Giá trị một buổi của ghi danh = tổng khoản phải thu khóa / buổi còn hiệu lực ÷ số buổi mua.
Số buổi còn lại = số buổi mua − số buổi đã dùng (BR-13).

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-17 | Thôi học | Ghi có = giá trị buổi còn lại × **tỷ lệ hoàn** (Cài đặt, mặc định 100%; lớp bị hủy luôn 100%) bằng một **khoản điều chỉnh âm** liên kết ghi danh; kiểu tháng: ghi có phần buổi chưa học của các tháng đã lập phí |
| BR-18 | Bảo lưu | Bắt buộc lý do, từ ngày – đến ngày; giữ nguyên số buổi còn lại; không lập học phí tháng cho các buổi trong thời gian bảo lưu; **học lại** → `active` |
| BR-19 | Chuyển lớp | Ghi danh cũ `transferred`; ghi danh mới nhận **số buổi còn lại**; ghi có giá trị còn lại lớp cũ, lập phải thu số buổi đó theo giá lớp mới → chênh lệch thành công nợ hoặc tiền thừa; hai ghi danh liên kết; lớp mới kiểm BR-07/08 |
| BR-20 | Hoàn tiền mặt / chuyển khoản | Chỉ khi học viên đang **dư** (đã thu > phải thu); không vượt số dư; cần quyền `fee.refund` + lý do; là phiếu chi liên kết, không xóa phiếu thu cũ |

## 7. Học phí & công nợ
- **Khoản phải thu** `fee_charges`: học viên, ghi danh, loại (`course` / `month` / `session` / `adjust` điều
  chỉnh / `credit` ghi có thôi học / chuyển lớp), kỳ `YYYY-MM` (học phí tháng), số buổi, số tiền, giảm giá + lý do,
  thành tiền, liên kết chứng từ gốc, trạng thái `open` / `void` (+ người, giờ, lý do hủy).
- **Phiếu thu / phiếu hoàn** `fee_payments`: mã `PTyyMMddnnn` / `PCyyMMddnnn`, học viên, loại `receipt` / `refund`,
  ngày, hình thức (`cash` / `transfer` / `card`), số tiền, ghi chú, `client_key`, trạng thái `done` / `void`.
- **Công nợ học viên** = Σ khoản phải thu `open` − Σ phiếu thu `done` + Σ phiếu hoàn `done`. Dương: còn nợ; âm: dư.

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-21 | Học phí trọn khóa / gói buổi | Lập ngay lúc ghi danh, giá chốt; đổi giá khóa sau đó không đổi khoản đã lập |
| BR-22 | Học phí tháng | *Lập học phí tháng* cho một kỳ: mỗi ghi danh kiểu tháng một khoản; **không lập trùng** (ghi danh, kỳ); tính theo tỷ lệ số buổi trong tháng thuộc thời gian học (vào giữa tháng, kết thúc, bảo lưu) |
| BR-23 | Giảm giá | Bắt buộc lý do; giáo vụ / thu ngân giảm tối đa *mức giảm tối đa không cần duyệt* (Cài đặt, mặc định 10%), vượt → chỉ quản lý / chủ; lưu người, thời điểm |
| BR-24 | Thu một phần, thu nhiều lần | Phiếu thu bất kỳ số tiền > 0; công nợ còn lại tính lại ngay |
| BR-25 | Phiếu thu đã lập | **Không sửa**. Hủy cần quyền `fee.void` + lý do và chỉ khi **ngày đó chưa kiểm két**; sau đó điều chỉnh bằng phiếu hoàn / khoản điều chỉnh liên kết |
| BR-26 | Khoản phải thu sai | Hủy cần quyền + lý do (khoản đã có phiếu thu vẫn hủy được, công nợ thành số dư); điều chỉnh tăng / giảm bằng khoản `adjust` có lý do |

## 8. Tiền công giáo viên
| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-27 | Buổi đã dạy (điểm danh xong) | Tiền dạy = đơn giá dạy của lớp (trống: của giáo viên); theo giờ thì × số phút ÷ 60; **chốt vào buổi**, đổi đơn giá sau không đổi buổi cũ; tính cho **giáo viên dạy thực tế** của buổi (dạy thay) |
| BR-28 | Buổi hủy | Không tính tiền dạy |
| BR-29 | Kỳ lương đã chốt | Không điểm danh lại, đổi lịch, hủy buổi trong kỳ; không thêm / xóa khoản thưởng, phạt, tạm ứng; mở chốt cần chủ + lý do |

Bảng tiền công = tiền dạy + lương cứng (chia theo ngày) + thưởng − phạt − tạm ứng (giữ từ khuôn).

## 9. Phân quyền & chi nhánh
| Quyền | Chủ | Quản lý | Giáo vụ | Thu ngân | Giáo viên |
|---|---|---|---|---|---|
| Xem lịch, lớp | ✓ | ✓ | ✓ | ✓ | của mình |
| Lớp, lịch, đổi / hủy buổi (`class.manage`) | ✓ | ✓ | ✓ | | |
| Điểm danh (`attendance.mark`) | ✓ | ✓ | ✓ | | buổi của mình |
| Học viên, kiểm tra (`student.manage`) | ✓ | ✓ | ✓ | xem | |
| Ghi danh, bảo lưu, chuyển lớp (`enroll.manage`) | ✓ | ✓ | ✓ | | |
| Thôi học + hoàn phí (`enroll.withdraw`) | ✓ | ✓ | | | |
| Xem / thu học phí (`fee.view`, `fee.collect`) | ✓ | ✓ | ✓ | ✓ | |
| Giảm giá vượt mức (`fee.discount_any`) | ✓ | ✓ | | | |
| Hủy phiếu / khoản, hoàn tiền (`fee.void`, `fee.refund`) | ✓ | ✓ | | | |
| Thu chi, kiểm két (`cash.manage`) | ✓ | ✓ | | ✓ | |
| Danh mục (`catalog.manage`), báo cáo, nhật ký | ✓ | ✓ | | | |
| Tiền công mọi người / chốt kỳ | ✓ / ✓ | ✓ / | | | của mình |
| Cài đặt, tài khoản, sao lưu | ✓ | | | | |

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-30 | Giáo viên điểm danh buổi không phải của mình | `403` |
| BR-31 | Tài khoản gắn chi nhánh | Chỉ thấy / thao tác lớp, phòng, buổi, học viên của chi nhánh đó; tài khoản không gắn chi nhánh thấy tất cả |
| BR-32 | Sửa, hủy, giảm giá, hoàn, đổi lịch, mở chốt | Ghi nhật ký `audit_log`: người, thời điểm, lý do, giá trị cũ / mới; chủ / quản lý xem và lọc được |

## 10. Quỹ, đối soát, sao lưu, xuất Excel
- Sổ quỹ ngày (giữ từ khuôn): tồn đầu + thu học phí tiền mặt − hoàn tiền mặt + thu khác − chi = tồn dự kiến;
  **kiểm két** ghi số đếm được, chênh lệch, ghi chú (BR-33). Ngày đã kiểm két khóa hủy phiếu thu (BR-25).
- Xuất Excel: danh sách học viên, công nợ, báo cáo, bảng tiền công.
- Sao lưu: tự động hằng ngày, trước nâng cấp, khi thoát; chủ bấm **Sao lưu ngay** trong Cài đặt.

## 11. Báo cáo (theo khoảng ngày)
Tuyển sinh (ghi danh mới, học viên mới), sĩ số từng lớp, **chuyên cần** (tỷ lệ có mặt + muộn trên số lượt
điểm danh), **tỷ lệ tái đăng ký** (học viên có ghi danh kết thúc trong kỳ và đã có ghi danh mới sau đó),
doanh thu theo khóa (phải thu thuần), thực thu theo hình thức, công nợ hiện tại, buổi dạy và tiền dạy theo
giáo viên, thu chi.

## 12. Dữ liệu (tóm tắt bảng)
`branches`, `rooms` (+ `rentable`, `hourly_rate`, `equipment`), `courses` (+ `instrument`), `staff` (+ `pay_kind`,
`pay_rate`, `is_teacher`, `grade_id`, `instruments`), `teacher_grades`, `classes` (+ `kind` group / private),
`class_sessions` (+ `cancel_cause`), `session_changes`, `students` (+ `instrument`, `goal`), `student_tests`,
`student_exams`, `packages`, `enrollments` (+ `package_id`, `expires_day`), `package_events`, `attendance`
(+ `notice_at`), `fee_charges`, `fee_payments`, `room_bookings`, `instruments`, `instrument_rentals`,
`cash_entries` (+ `ref_type`, `ref_id`), `cash_counts`, `payroll_items`, `payroll_periods`, `staff_salaries`,
`users` (+ `branch_id`), `sessions`, `settings`, `audit_log`. Migration chỉ thêm mới (`0003_music`).

## 13. Cài đặt chính sách (`policy`)
`absentCounts` (vắng không phép trừ buổi, mặc định bật), `refundPercent` (tỷ lệ hoàn khi thôi học, 100),
`maxDiscountPercent` (giảm tối đa không cần duyệt, 10), `holidays` (ngày nghỉ lễ bỏ qua khi sinh lịch),
`noticeHours` (báo nghỉ trước ít nhất, giờ, 24), `makeupDays` (hạn học bù, ngày, 30; 0 = không giới hạn),
`roomLateCancelPercent` (phí hủy phòng tập muộn, %, 50), `openTime` / `closeTime` (giờ mở / đóng cửa phòng tập,
08:00 / 21:30).

## 14. Gói buổi & học 1-1
- **Gói** `packages`: khóa (nhạc cụ, phút mỗi buổi), tên, **số buổi** (8 / 12 / 24…), **hạn dùng** (ngày, 0 = không
  hạn), giá, đang bán. Học 1-1 = lớp `kind = 'private'`, sức chứa 1, đặt mã `<mã học viên>-<mã khóa>`.

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-M01 | Hạn gói | Ngày hết hạn = ngày bắt đầu + hạn dùng − 1 (tính cả ngày bắt đầu); chốt vào ghi danh `expires_day` |
| BR-M02 | Đăng ký học 1-1 | Một thao tác: tạo lớp riêng + mẫu lịch tuần, sinh đủ số buổi của gói, bán gói (chốt giá, giảm giá có lý do, chống gửi trùng). **Trùng giáo viên hoặc phòng** (buổi học hay lượt thuê phòng) → 409, không tạo gì |
| BR-M03 | Gói hết hạn | Buổi chưa học **mất** (giá trị còn lại 0, hiện "buổi mất do hết hạn"); học sau hạn tính như học vượt gói (BR-16: tự lập khoản phải thu, ghi chú *Học sau hạn gói*) |
| BR-M04 | Mua thêm gói | Cộng số buổi, hạn mới nối tiếp sau hạn hiện tại (đã hết hạn thì tính từ hôm nay và buổi cũ vẫn mất); lớp 1-1 tự sinh thêm buổi theo lịch tuần |
| BR-M05 | Gia hạn, bảo lưu | Gia hạn thêm số ngày phải có lý do, có thể kèm phí (lập khoản phải thu); bảo lưu xong học lại thì hạn gói cộng thêm số ngày bảo lưu. Mọi thay đổi ghi `package_events` |

## 15. Báo nghỉ, học bù, giáo viên nghỉ

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-M06 | Học viên báo nghỉ | Ghi thời điểm báo; báo trước giờ học ≥ `noticeHours` → **vắng có phép** (không trừ buổi, được học bù); muộn hơn → **vắng không phép**, trừ buổi, ghi chú *Báo nghỉ muộn*. Không báo mà vắng → điểm danh vắng không phép (BR-13) |
| BR-M07 | Báo nghỉ đúng hạn buổi 1-1 | Buổi được **hủy** với nguyên nhân *Học viên báo nghỉ* để trả giáo viên / phòng, không tính tiền dạy (giáo viên tự báo hộ thì không hủy) |
| BR-M08 | Hạn học bù | Buổi bù phải trong `makeupDays` ngày kể từ buổi vắng và **không quá hạn gói**; quá hạn → 409 `MAKEUP_EXPIRED`. Xếp buổi bù riêng cũng chống trùng giáo viên / phòng |
| BR-M09 | Giáo viên nghỉ | Hủy buổi với nguyên nhân *Giáo viên nghỉ*: không trừ buổi học viên, **tự thêm buổi bù** cuối lịch; nếu buổi bù rơi sau hạn gói thì hạn gói kéo tới ngày buổi bù |

## 16. Cấp giáo viên & tiền dạy

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-M10 | Tiền dạy theo cấp | Thứ tự ưu tiên: đơn giá riêng của lớp → **đơn giá cấp** (buổi 60 phút) × số phút ÷ 60 → đơn giá của giáo viên. Buổi mà mọi học viên đều vắng có phép không tính tiền dạy. Đơn giá cấp chỉ chủ / quản lý xem |

## 17. Phòng tập cho thuê theo giờ

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-M11 | Đặt phòng | Chỉ phòng *cho thuê tập*, ngày chưa qua, trong giờ mở cửa; tiền = giá giờ × phút ÷ 60 (chốt lúc đặt); mã `TP<yyMMdd><số>` |
| BR-M12 | Chống trùng | Lượt thuê (đã đặt / đã thu) trùng giờ một buổi học hoặc lượt thuê khác cùng phòng → 409 `ROOM_CONFLICT`; xếp lịch học cũng thấy lượt thuê |
| BR-M13 | Thu / hủy / không đến | Thu tiền ghi sổ quỹ *Thuê phòng tập*; hủy phải có lý do: trước giờ thuê ≥ `noticeHours` hoàn đủ, muộn hơn giữ `roomLateCancelPercent` % (phiếu *Hoàn tiền thuê phòng*); không đến → không hoàn. Phiếu quỹ liên kết không xóa tay được |

## 18. Nhạc cụ: cho thuê, bán

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-M14 | Cho thuê | Chỉ nhạc cụ *Sẵn sàng*; mỗi nhạc cụ một phiếu thuê đang mở (gửi trùng → 409 `INSTRUMENT_BUSY`); cọc thu ngay vào sổ quỹ *Nhận cọc nhạc cụ* |
| BR-M15 | Nhận trả | Tiền thuê = giá 30 ngày × số ngày thực tế (tính cả ngày nhận và ngày trả, tối thiểu 1) ÷ 30 + phí hư hỏng; ghi *Thuê nhạc cụ* và *Hoàn cọc nhạc cụ*; chọn *Đang sửa* thì nhạc cụ không cho thuê tiếp |
| BR-M16 | Bán | Ghi *Bán nhạc cụ* vào sổ quỹ, nhạc cụ chuyển *Đã bán*; giảm giá phải có lý do, vượt `maxDiscountPercent` thì chỉ chủ / quản lý làm được; chống gửi trùng |

## 19. Thi cấp độ, biểu diễn, báo cáo âm nhạc

| Mã | Tình huống | Xử lý |
|---|---|---|
| BR-M17 | Ghi nhận thi / biểu diễn | Hồ sơ học viên ghi kỳ thi (hệ thống thi, cấp độ, kết quả, điểm) hoặc buổi biểu diễn; thi **đạt** có cấp độ thì cập nhật trình độ học viên thành *hệ thống thi + cấp độ*; biểu diễn chỉ ghi nhận |

Báo cáo theo khoảng ngày thêm: **buổi còn lại theo gói** (còn / tổng, hạn, buổi chờ bù), **công suất phòng**
(giờ dạy + giờ cho thuê ÷ giờ mở cửa), **doanh thu theo nguồn** (học phí, thuê phòng, thuê nhạc cụ, bán nhạc cụ),
**tiến độ học viên** (nhạc cụ, trình độ, buổi đã học, buổi còn lại của gói, kỳ thi / biểu diễn gần nhất). Xuất
Excel có các trang tương ứng.
