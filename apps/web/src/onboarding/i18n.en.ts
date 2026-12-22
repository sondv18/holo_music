// SPDX-License-Identifier: GPL-3.0-or-later
// Bản dịch tiếng Anh của module Hướng dẫn. Khóa = câu tiếng Việt gốc (như packages/shared/src/i18n/en).
// Để riêng trong module để chép sang app HOLO khác chỉ cần chép cả thư mục onboarding/.
const en: Record<string, string> = {
  // Giao diện chung
  'Hướng dẫn': 'Guide',
  'Hướng dẫn màn này': 'Guide for this screen',
  'Tiếp': 'Next',
  'Trước': 'Back',
  'Xong': 'Done',
  'Đóng': 'Close',
  'Bước {current}/{total}': 'Step {current}/{total}',
  'Xem': 'Start',
  'Xem lại': 'Replay',
  'Đã xem': 'Viewed',
  'Có cập nhật': 'Updated',
  'Mới': 'New',
  'Tất cả hướng dẫn': 'All guides',
  'Hướng dẫn từng bước': 'Step-by-step guides',
  'Bấm "Xem" để được chỉ từng bước ngay trên màn hình. Chỉ liệt kê các màn tài khoản của bạn được dùng.':
    'Click "Start" for an on-screen walkthrough. Only screens your account can use are listed.',
  'Hiện lại hướng dẫn cho người mới': 'Show beginner guides again',
  'Đã bật lại hướng dẫn cho người mới.': 'Beginner guides are back on.',
  'Bật hướng dẫn và mẹo trên màn hình': 'Show on-screen guides and tips',
  'Tắt thì không tự hiện hướng dẫn, ẩn nút ❓ và danh sách việc cần làm. Lưu riêng trên máy này cho tài khoản của bạn.':
    'When off, guides no longer start on their own and the ❓ button and to-do list are hidden. Saved on this device for your account.',
  'Hướng dẫn đang tắt. Bật lại để dùng nút ❓ và danh sách việc cần làm.': 'Guides are turned off. Turn them on to use the ❓ button and the to-do list.',
  'Hướng dẫn đã bị tắt khi đóng gói phần mềm.': 'Guides were disabled when this build was made.',
  'Hướng dẫn nhanh (văn bản)': 'Quick guide (text)',
  'Bản hướng dẫn dạng chữ hiện có bằng tiếng Việt.': 'The text guide is currently available in Vietnamese only.',
  'Không mở được hướng dẫn trên màn này.': 'Could not open the guide on this screen.',
  'Màn này chưa có hướng dẫn từng bước. Xem tất cả hướng dẫn?': 'This screen has no walkthrough yet. See all guides?',
  // Checklist
  'Việc cần làm để bắt đầu': 'Getting started',
  'Bấm một việc để được hướng dẫn từng bước.': 'Click a task for a step-by-step walkthrough.',
  '{done}/{total} việc': '{done}/{total} tasks',
  'Thu gọn': 'Collapse',
  'Mở rộng': 'Expand',
  'Ẩn': 'Hide',
  'Hiện danh sách việc cần làm': 'Show the to-do list',
  'Đã ẩn danh sách việc cần làm. Mở lại ở trang Hướng dẫn.': 'To-do list hidden. Reopen it from the Guide page.',
  'Tuyệt vời! Bạn đã hoàn thành các bước bắt đầu.': 'Great! You have finished getting started.',
  'Điền thông tin trung tâm': 'Fill in center details',
  'Tạo khóa học đầu tiên': 'Create your first course',
  'Mở lớp đầu tiên': 'Open your first class',
  'Ghi danh học viên vào lớp': 'Enroll a student in a class',
  'Điểm danh buổi học đầu tiên': 'Take attendance for the first session',
  'Thu học phí đầu tiên': 'Collect the first tuition payment',
  // Tour: Chào mừng
  'Làm quen menu, ngôn ngữ và danh sách việc cần làm.': 'Get to know the menu, languages and the to-do list.',
  'Hướng dẫn sẽ đi lần lượt qua các màn chính của trung tâm. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.':
    'This guide walks through the main screens of your center. Click "Next" to continue, "Skip" to stop; reopen and continue anytime from Guide.',
  'Menu chính': 'Main menu',
  'Lịch học, lớp, học viên, học phí, tiền công... Bạn chỉ thấy các màn mà tài khoản được phép dùng; giáo viên chỉ thấy lịch dạy và tiền công của mình.':
    'Schedule, classes, students, tuition, teacher pay... You only see the screens your account may use; teachers see only their own schedule and pay.',
  'Tiếng Việt / English': 'Vietnamese / English',
  'Đổi ngôn ngữ giao diện ngay tại đây. Lưu riêng trên từng máy.': 'Switch the interface language here. Saved separately on each device.',
  'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của trung tâm). Bấm một việc để được hướng dẫn từng bước.':
    'Six tasks that tick themselves off when done (based on your center data). Click a task for a step-by-step walkthrough.',
  'Cần trợ giúp?': 'Need help?',
  'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.':
    'The ❓ button in the corner runs the guide from the current screen to the end, or just this screen. The Guide page in the menu replays everything or continues where you left off.',
  // Tour: Cài đặt trung tâm
  'Thông tin trung tâm': 'Center details',
  'Cài đặt trung tâm': 'Center settings',
  'Tên, địa chỉ, số điện thoại, chính sách học phí, tài khoản nhận chuyển khoản.': 'Name, address, phone, tuition policy, bank account for transfers.',
  'Điền tên, địa chỉ, số điện thoại. Các thông tin này hiện trên giao diện và in trên phiếu thu.':
    'Fill in the name, address and phone number. They appear in the app and on printed receipts.',
  'Chính sách học phí và điểm danh': 'Tuition and attendance policy',
  'Vắng không phép có trừ buổi không, tỷ lệ hoàn khi thôi học, mức giảm giá tối đa của giáo vụ / thu ngân và các ngày nghỉ lễ khi sinh lịch.':
    'Whether unexcused absences use up a session, the refund rate on withdrawal, the maximum discount for academic staff / cashiers, and holidays skipped when generating schedules.',
  'Tài khoản nhận chuyển khoản': 'Bank account for transfers',
  'Chọn ngân hàng và số tài khoản để phiếu thu hiện mã VietQR: phụ huynh quét là chuyển đúng số tiền.':
    'Choose the bank and account number so receipts show a VietQR code: parents scan it and transfer the exact amount.',
  'Lưu thay đổi': 'Save changes',
  'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.':
    'Click "Save changes" after editing. This task ticks itself off once a phone number or address is set.',
  // Tour: Khóa học và phòng
  'Khóa học và phòng': 'Courses and rooms',
  'Khóa học & phòng': 'Courses & rooms',
  'Khai báo khóa học (số buổi, học phí), phòng học và chi nhánh.': 'Set up courses (sessions, tuition), classrooms and branches.',
  'Khóa học, phòng học, chi nhánh': 'Courses, rooms, branches',
  'Ba thẻ để khai báo khóa học (số buổi, thời lượng, học phí trọn khóa / theo tháng / theo buổi), phòng học (sức chứa) và chi nhánh.':
    'Three tabs to set up courses (sessions, length, tuition per course / month / session), classrooms (capacity) and branches.',
  'Thêm mới': 'Add new',
  'Bấm "+ Thêm" để tạo khóa học, phòng hoặc chi nhánh theo thẻ đang mở. Giáo viên thêm ở mục Nhân sự.':
    'Click "+ Add" to create a course, room or branch for the open tab. Teachers are added under Staff.',
  'Danh sách': 'List',
  'Bấm vào một dòng để sửa. Khóa học ngừng dùng thì tắt thay vì xóa, lịch sử lớp cũ vẫn giữ nguyên.':
    'Click a row to edit. Turn off a course you no longer run instead of deleting it; past classes stay intact.',
  // Tour: Lớp học
  'Lớp học': 'Classes',
  'Mở lớp, sinh lịch theo tuần, ghi danh học viên vào lớp.': 'Open classes, generate weekly schedules, enroll students.',
  'Mở lớp mới': 'Open a new class',
  'Chọn khóa học, phòng, giáo viên, ngày khai giảng và các buổi trong tuần. Phần mềm sinh lịch cả khóa, bỏ qua ngày lễ và chặn trùng phòng, trùng giáo viên.':
    'Choose the course, room, teacher, start date and weekly slots. The app generates the whole schedule, skips holidays and blocks room or teacher clashes.',
  'Tìm và lọc lớp': 'Find and filter classes',
  'Tìm theo mã lớp, tên, giáo viên; lọc theo trạng thái và khóa học.': 'Search by class code, name or teacher; filter by status and course.',
  'Chi tiết lớp': 'Class details',
  'Bấm vào một lớp để ghi danh học viên, xem buổi học, đổi lịch, thêm buổi, bảo lưu, chuyển lớp hoặc thôi học.':
    'Click a class to enroll students, view sessions, reschedule, add sessions, pause, transfer or withdraw students.',
  // Tour: Học viên
  'Học viên': 'Students',
  'Hồ sơ học viên và phụ huynh, ghi danh, thu tiền.': 'Student and parent records, enrollment, payments.',
  'Thêm học viên': 'Add a student',
  'Thêm học viên tiềm năng ngay khi phụ huynh hỏi thông tin: tên, phụ huynh, số điện thoại, nguồn biết đến.':
    'Add a prospective student as soon as a parent enquires: name, parent, phone, how they heard of you.',
  'Tìm học viên': 'Find a student',
  'Tìm theo tên, mã hoặc số điện thoại; lọc theo trạng thái (tiềm năng, đang học, ngừng học).':
    'Search by name, code or phone; filter by status (prospect, studying, stopped).',
  'Hồ sơ học viên': 'Student record',
  'Bấm vào một học viên để ghi danh vào lớp, thu tiền (có mã VietQR), xem điểm danh, kết quả kiểm tra và công nợ.':
    'Click a student to enroll them in a class, collect payment (with VietQR), and see attendance, test results and balance.',
  // Tour: Lịch học và điểm danh
  'Lịch học và điểm danh': 'Schedule and attendance',
  'Lịch học & điểm danh': 'Schedule & attendance',
  'Xem buổi học trong tuần, điểm danh, ghi nội dung bài, xếp học bù.': 'See the week\'s sessions, take attendance, log lessons, arrange make-ups.',
  'Chọn tuần': 'Pick a week',
  'Xem tuần trước, tuần sau hoặc quay về tuần này. Ngày hôm nay có viền màu.': 'Go to the previous or next week, or back to this week. Today has a colored border.',
  'Lọc theo giáo viên, phòng': 'Filter by teacher or room',
  'Xem lịch của một giáo viên hoặc một phòng; bật "Hiện buổi đã hủy" khi cần.': 'See one teacher\'s or one room\'s schedule; tick "Show cancelled sessions" when needed.',
  'Điểm danh một buổi': 'Take attendance',
  'Bấm vào buổi học: chọn có mặt, muộn, vắng có phép, vắng không phép cho từng học viên, ghi nội dung bài và bài tập rồi "Lưu điểm danh". Số buổi còn lại tự trừ.':
    'Click a session: mark each student present, late, excused or unexcused, log the lesson and homework, then "Save attendance". Remaining sessions update automatically.',
  'Lịch trong tuần': 'This week\'s schedule',
  'Buổi xanh lá đã điểm danh, buổi màu chủ đạo chưa dạy, buổi đỏ đã hủy. Học viên vắng có phép được xếp học bù vào buổi của lớp khác cùng khóa.':
    'Green sessions are done, accent-colored ones are upcoming, red ones are cancelled. Students with an excused absence can make it up in another class of the same course.',
  // Tour: Học phí
  'Học phí và công nợ': 'Tuition and balances',
  'Học phí': 'Tuition',
  'Công nợ từng học viên, phiếu thu / phiếu chi, lập học phí tháng.': 'Each student\'s balance, receipts / refunds, monthly tuition.',
  'Công nợ, phiếu thu, học phí tháng': 'Balances, receipts, monthly tuition',
  'Công nợ: ai còn nợ bao nhiêu. Phiếu thu, phiếu chi: in lại, hủy có lý do. Lập học phí tháng: tạo khoản phải thu cho các lớp học theo tháng.':
    'Balances: who owes how much. Receipts and refunds: reprint, void with a reason. Monthly tuition: create charges for monthly-billed classes.',
  'Ai còn nợ': 'Who still owes',
  'Tìm học viên, xem tổng nợ. Thu tiền ở hồ sơ học viên (nút "Thu tiền"): tiền mặt, chuyển khoản VietQR hoặc thẻ, in phiếu 58/80 mm.':
    'Find a student and see the total owed. Collect payment from the student record ("Collect" button): cash, VietQR transfer or card, with 58/80 mm receipts.',
  'Xuất Excel': 'Export to Excel',
  'Tải danh sách công nợ về máy để gọi nhắc phụ huynh hoặc gửi kế toán.': 'Download the balance list to remind parents or send to your accountant.',
  // Tour: Thu chi
  'Thu chi và kiểm két': 'Cash book and till count',
  'Thu chi': 'Cash book',
  'Sổ quỹ tiền mặt theo ngày, phiếu thu chi khác, kiểm két cuối ngày.': 'Daily cash book, other income and expenses, end-of-day till count.',
  'Sổ quỹ tiền mặt': 'Cash book',
  'Tiền mặt của phiếu thu học phí và phiếu hoàn phí tự vào sổ. Tồn đầu lấy từ lần kiểm két trước, cộng thu, trừ chi ra tồn cuối dự kiến. Dòng dưới cùng là tiền chuyển khoản trong ngày để đối chiếu sao kê.':
    'Cash from tuition receipts and refunds is recorded automatically. Opening balance comes from the last till count; add income, subtract expenses to get the expected closing balance. The bottom line shows the day\'s transfers to match against your bank statement.',
  'Chọn ngày': 'Pick a day',
  'Mặc định là hôm nay. Chọn ngày khác để xem lại sổ quỹ và phiếu thu chi của ngày đó.':
    'Today by default. Pick another day to review its cash book and entries.',
  'Phiếu thu, phiếu chi khác': 'Other income and expenses',
  'Ghi các khoản ngoài học phí: bán giáo trình, bán phụ kiện nhạc cụ, mặt bằng, điện nước, tài liệu, marketing, ứng lương. Chọn nhóm có sẵn hoặc gõ nhóm khác.':
    'Record anything besides tuition: textbook sales, instrument accessory sales, rent, utilities, materials, marketing, salary advances. Pick a preset group or type your own.',
  'Kiểm két cuối ngày': 'End-of-day till count',
  'Đếm tiền mặt thật trong két và nhập vào, phần mềm báo khớp, thừa hay thiếu so với sổ. Số đếm được là tồn đầu của ngày hôm sau.':
    'Count the actual cash in the till and enter it; the software shows whether it matches, is over or short against the book. The counted amount becomes the next day\'s opening balance.',
  'Phiếu thu chi trong ngày': 'Today\'s entries',
  'Các phiếu đã ghi trong ngày, có người ghi và cách trả. Ghi nhầm thì xóa và ghi lại.':
    'Entries recorded for the day, with who recorded them and the payment method. Delete and re-enter a mistake.',
  // Tour: Báo cáo
  'Báo cáo': 'Reports',
  'Thực thu, ghi danh mới, chuyên cần, công nợ; in và xuất Excel.': 'Collections, new enrollments, attendance, balances; print and export to Excel.',
  'Chọn kỳ báo cáo': 'Pick a period',
  'Hôm nay, tuần này, tháng này, tháng trước hoặc khoảng ngày tùy ý.': 'Today, this week, this month, last month or any date range.',
  'Số liệu chính': 'Key figures',
  'Đã thu, ghi danh mới, chuyên cần, công nợ hiện tại. Bên dưới là thực thu theo ngày, sĩ số theo lớp và số buổi dạy của giáo viên.':
    'Collected, new enrollments, attendance, current balances. Below: daily collections, class sizes and teachers\' sessions.',
  'In và xuất Excel': 'Print and export',
  'In báo cáo hoặc tải file Excel để lưu trữ, gửi kế toán.': 'Print the report or download an Excel file to keep or send to your accountant.',
  'Có gì mới': "What's new",
  // Hành trình
  'Hướng dẫn đầy đủ': 'Complete walkthrough',
  'Đi lần lượt qua các màn chính, từ chuẩn bị trung tâm, mở lớp, ghi danh tới điểm danh, thu học phí và xem báo cáo.':
    'Goes through the main screens in order: setting up your center, opening classes, enrolling, taking attendance, collecting tuition and reading reports.',
  'Tổng quan': 'Overview',
  'Tiếp: {screen} →': 'Next: {screen} →',
  'Màn {screen}/{screens} · Bước {current}/{total}': 'Screen {screen}/{screens} · Step {current}/{total}',
  'Bỏ qua': 'Skip',
  'Dừng hướng dẫn': 'Stop the guide',
  'Xem toàn bộ từ đầu': 'Start from the beginning',
  'Tiếp tục từ chỗ dừng': 'Continue where you left off',
  'Đang dừng ở: {screen}': 'Stopped at: {screen}',
  'Từ màn này đến hết': 'From this screen to the end',
  'Chỉ màn này': 'This screen only',
  'Hướng dẫn theo từng màn': 'Guides by screen',
  'Xem lại một màn riêng lẻ.': 'Replay a single screen.',
  'Chạy liền mạch qua {n} màn; màn tài khoản của bạn không dùng sẽ tự bỏ qua.': 'Runs through {n} screens in one go; screens your account cannot use are skipped.',

  // HOLO Music
  "Chào mừng đến HOLO Music": "Welcome to HOLO Music",
  "Lịch học, học viên, học phí, phòng tập, nhạc cụ, tiền công... Bạn chỉ thấy các màn mà tài khoản được phép dùng; giáo viên chỉ thấy lịch dạy, phòng tập và tiền công của mình.": "Schedule, students, fees, practice rooms, instruments, pay... You only see the screens your account may use; teachers only see their own teaching schedule, practice rooms and pay.",
  "Tên, địa chỉ, số điện thoại, quy định báo nghỉ, học bù, giờ mở cửa, tài khoản nhận chuyển khoản.": "Name, address, phone, absence notice and make-up rules, opening hours, bank account for transfers.",
  "Báo nghỉ, học bù, giờ mở cửa": "Absence notice, make-ups, opening hours",
  "Báo nghỉ trước bao nhiêu giờ thì được học bù, hạn học bù, phí hủy phòng tập muộn, giờ mở và đóng cửa, ngày nghỉ lễ khi sinh lịch, tỷ lệ hoàn khi thôi học.": "How many hours of notice earn a make-up lesson, the make-up deadline, the late practice-room cancellation fee, opening and closing hours, holidays skipped when generating schedules, and the refund rate on withdrawal.",
  "Khóa, gói buổi và phòng": "Courses, packages and rooms",
  "Khai báo khóa học, gói buổi 1-1, cấp giáo viên, phòng học / phòng tập và chi nhánh.": "Set up courses, 1-on-1 lesson packages, teacher grades, classrooms / practice rooms and branches.",
  "Khóa học, gói buổi, cấp giáo viên, phòng": "Courses, packages, teacher grades, rooms",
  "Khóa học (nhạc cụ, lớp nhóm hay 1-1), gói buổi 8 / 12 / 24 buổi có hạn dùng, cấp giáo viên với tiền dạy mỗi buổi, phòng học và phòng tập cho thuê theo giờ, chi nhánh.": "Courses (instrument, group or 1-on-1), 8 / 12 / 24-lesson packages with an expiry, teacher grades with a per-lesson rate, classrooms and practice rooms rented by the hour, branches.",
  "Bấm \"+ Thêm\" để tạo mục theo thẻ đang mở. Giáo viên thêm ở mục Nhân sự.": "Press \"+ Add\" to create an item in the open tab. Teachers are added under Staff.",
  "Bấm vào một dòng để sửa. Mục ngừng dùng thì tắt thay vì xóa, lịch sử cũ vẫn giữ nguyên.": "Click a row to edit. Turn off items you no longer use instead of deleting them, so history stays intact.",
  "Nhạc cụ cho thuê và bán": "Instrument rental and sales",
  "Danh sách nhạc cụ, cho thuê có cọc, nhận trả, bán.": "Instrument list, rentals with deposit, returns, sales.",
  "Thêm nhạc cụ": "Add an instrument",
  "Khai báo mã, tên, loại, giá thuê 30 ngày, tiền cọc và giá bán của từng cây đàn.": "Enter the code, name, type, 30-day rental price, deposit and sale price of each instrument.",
  "Danh sách, đang cho thuê, đã trả": "List, on rent, returned",
  "Xem nhạc cụ sẵn sàng, đang cho thuê (quá hẹn trả hiện chữ đỏ) và các lượt đã trả.": "See instruments available, on rent (overdue ones in red) and past rentals.",
  "Cho thuê, bán, nhận trả": "Rent, sell, take back",
  "Bấm \"Cho thuê\" để thu cọc và hẹn ngày trả, \"Bán\" để bán đứt. Khi nhận trả, phần mềm tự tính tiền thuê theo ngày và hoàn phần cọc còn lại. Tiền vào thẳng sổ quỹ.": "Press \"Rent\" to take a deposit and set a return date, \"Sell\" to sell outright. On return the app works out the rent by day and refunds the rest of the deposit. Money goes straight into the cash book.",
  "Giáo viên và nhân sự": "Teachers and staff",
  "Thêm giáo viên, cấp giáo viên, nhạc cụ dạy, tài khoản đăng nhập.": "Add teachers, their grade, instruments taught and login account.",
  "Thêm giáo viên": "Add a teacher",
  "Nhập tên, số điện thoại, nhạc cụ dạy và cấp giáo viên (quyết định tiền dạy mỗi buổi). Có thể gắn tài khoản để giáo viên tự xem lịch dạy và điểm danh.": "Enter the name, phone, instruments taught and teacher grade (which sets the per-lesson rate). Link a login so the teacher can see their schedule and take attendance.",
  "Danh sách nhân sự": "Staff list",
  "Bấm vào một người để sửa. Nhân viên không dạy (học vụ, thu ngân) cũng khai báo ở đây để tính lương cứng.": "Click a person to edit. Non-teaching staff (academic, cashier) are added here too for their base salary.",
  "Hồ sơ học viên và phụ huynh, đăng ký học 1-1 theo gói, ghi danh lớp nhóm, thu tiền.": "Student and parent records, 1-on-1 package sign-ups, group class enrolment, payments.",
  "Thêm học viên ngay khi phụ huynh hỏi thông tin: tên, phụ huynh, số điện thoại, nhạc cụ muốn học, mục tiêu.": "Add a student as soon as a parent enquires: name, parent, phone, instrument wanted, goal.",
  "Bấm vào một học viên để đăng ký học 1-1 theo gói buổi (chặn trùng giờ giáo viên, phòng), vào lớp nhóm, mua thêm gói, gia hạn, thu tiền, xem điểm danh, thi cấp độ và biểu diễn.": "Click a student to sign them up for 1-on-1 lessons by package (teacher and room clashes are blocked), join a group class, buy more lessons, extend, take payment, and see attendance, grade exams and recitals.",
  "Lớp nhóm (thanh nhạc, trống...) và các lớp 1-1, sinh lịch theo tuần, ghi danh.": "Group classes (voice, drums...) and 1-on-1 classes, weekly schedules, enrolment.",
  "Mở lớp nhóm": "Open a group class",
  "Chọn khóa học, phòng, giáo viên, ngày khai giảng và các buổi trong tuần. Phần mềm sinh lịch, bỏ qua ngày lễ và chặn trùng phòng, trùng giáo viên. Lớp 1-1 tạo từ hồ sơ học viên.": "Pick the course, room, teacher, start date and weekdays. The app generates the schedule, skips holidays and blocks room and teacher clashes. 1-on-1 classes are created from the student record.",
  "Xem buổi học trong tuần, điểm danh, báo nghỉ, xếp học bù.": "See the week's lessons, take attendance, record absences, book make-ups.",
  "Bấm vào buổi học: chọn có mặt, muộn, vắng có phép, vắng không phép, ghi nội dung bài rồi \"Lưu điểm danh\". Số buổi còn lại của gói tự trừ; báo nghỉ đủ sớm thì được học bù.": "Click a lesson: mark present, late, excused or unexcused, note what was covered, then \"Save attendance\". Package lessons left are deducted automatically; absences notified early enough earn a make-up.",
  "Buổi xanh lá đã điểm danh, buổi màu chủ đạo chưa dạy, buổi đỏ đã hủy. Giáo viên nghỉ thì học viên được học bù, không trừ buổi.": "Green lessons are marked, accent-coloured ones not yet taught, red ones cancelled. When a teacher is off, students get a make-up and no lesson is deducted.",
  "Phòng tập": "Practice rooms",
  "Lưới phòng theo ngày, đặt phòng tập theo giờ, thu tiền.": "Daily room grid, hourly practice-room bookings, payments.",
  "Lưới phòng trong ngày": "Room grid for the day",
  "Mỗi phòng một hàng theo giờ: buổi học, lượt thuê đã đặt, lượt đã thu tiền. Bấm ô trống của phòng cho thuê để đặt.": "One row per room by hour: lessons, booked rentals, paid rentals. Click an empty slot of a rentable room to book.",
  "Đặt phòng tập": "Book a practice room",
  "Chọn phòng, giờ, học viên hoặc khách ngoài. Phần mềm chặn trùng với buổi học và lượt thuê khác, tự tính tiền theo giá giờ của phòng.": "Choose the room, time, and a student or walk-in guest. The app blocks clashes with lessons and other bookings and prices it by the room's hourly rate.",
  "Lượt thuê sắp tới": "Upcoming bookings",
  "Thu tiền, hủy (hủy muộn tính phí theo %) hoặc ghi không đến. Tiền thuê vào thẳng sổ quỹ.": "Take payment, cancel (late cancellations are charged a %) or mark a no-show. Rent goes straight into the cash book.",
  "Tiền công giáo viên": "Teacher pay",
  "Tiền dạy theo cấp giáo viên, thưởng, phạt, tạm ứng, chốt kỳ.": "Teaching pay by teacher grade, bonuses, deductions, advances, closing a period.",
  "Chọn kỳ": "Pick a period",
  "Tuần này, tháng này, tháng trước hoặc khoảng ngày tùy ý. Giáo viên chỉ thấy tiền công của mình.": "This week, this month, last month or any date range. Teachers only see their own pay.",
  "Bảng tiền công": "Pay table",
  "Tiền dạy tính theo buổi đã điểm danh và cấp giáo viên; cộng lương cứng, thưởng, trừ phạt và tạm ứng. Quản lý chốt kỳ để khóa số liệu.": "Teaching pay comes from marked lessons and teacher grade; plus base salary and bonuses, minus deductions and advances. A manager closes the period to lock the figures.",
  "Thực thu, học phí, thuê phòng, nhạc cụ, buổi còn lại theo gói, công suất phòng; in và xuất Excel.": "Cash received, tuition, room rental, instruments, lessons left per package, room usage; print and export to Excel.",
  "Đã thu, chuyên cần, công nợ, doanh thu học phí, thuê phòng, thuê và bán nhạc cụ. Bên dưới là buổi còn lại theo gói, công suất phòng, tiến độ học viên.": "Collected, attendance, outstanding, revenue from tuition, room rental, instrument rental and sales. Below: lessons left per package, room usage, student progress.",
  "Tạo khóa học và gói buổi": "Create courses and lesson packages",
  "Đăng ký học 1-1 hoặc vào lớp nhóm": "Sign up a student for 1-on-1 or a group class",
  "Đi lần lượt qua các màn chính, từ chuẩn bị trung tâm, gói buổi, giáo viên, đăng ký học tới điểm danh, phòng tập, thu học phí, tiền công và báo cáo.": "Walks through the main screens in order, from setting up the school, packages and teachers, signing students up, to attendance, practice rooms, collecting fees, teacher pay and reports.",
  "Khóa, gói & phòng": "Courses, packages & rooms",
  "Nhạc cụ": "Instruments",
  "Nhân sự": "Staff",
  "Tiền công": "Pay",
};

export default en;
