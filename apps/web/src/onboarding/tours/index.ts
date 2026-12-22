// SPDX-License-Identifier: GPL-3.0-or-later
// Nội dung các tour của HOLO Music. Chỉ là dữ liệu: câu tiếng Việt gốc (dịch ở ../i18n.ts) + tên data-tour.
// Thêm tour mới: viết một TourDef, thêm vào TOURS, gắn data-tour="..." vào JSX của màn tương ứng,
// thêm bản dịch tiếng Anh vào ../i18n.en.ts. onboarding.test.ts tự kiểm tra selector có trong mã nguồn.
// Quyền (perms) lấy theo menu ở components/Layout.tsx và ROLE_PERMISSIONS ở packages/shared/src/roles.ts.
import type { ChecklistItemDef, JourneyDef, TourDef } from '../types.ts';

const welcome: TourDef = {
  id: 'welcome',
  title: 'Chào mừng đến HOLO Music',
  screen: 'Tổng quan',
  summary: 'Làm quen menu, ngôn ngữ và danh sách việc cần làm.',
  routes: ['/dashboard'],
  steps: [
    {
      route: '/dashboard',
      title: 'Chào mừng đến HOLO Music',
      body: 'Hướng dẫn sẽ đi lần lượt qua các màn chính của trung tâm. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.',
    },
    {
      target: ['nav-main', 'nav-mobile-menu'],
      title: 'Menu chính',
      body: 'Lịch học, học viên, học phí, phòng tập, nhạc cụ, tiền công... Bạn chỉ thấy các màn mà tài khoản được phép dùng; giáo viên chỉ thấy lịch dạy, phòng tập và tiền công của mình.',
      side: 'right',
    },
    {
      target: 'lang-switch',
      optional: true,
      title: 'Tiếng Việt / English',
      body: 'Đổi ngôn ngữ giao diện ngay tại đây. Lưu riêng trên từng máy.',
      side: 'top',
    },
    {
      target: 'onb-checklist',
      route: '/dashboard',
      optional: true,
      title: 'Việc cần làm để bắt đầu',
      body: 'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của trung tâm). Bấm một việc để được hướng dẫn từng bước.',
      side: 'bottom',
    },
    {
      target: 'onb-help',
      title: 'Cần trợ giúp?',
      body: 'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.',
      side: 'left',
    },
  ],
};

const centerInfo: TourDef = {
  id: 'center-info',
  title: 'Thông tin trung tâm',
  screen: 'Cài đặt trung tâm',
  summary: 'Tên, địa chỉ, số điện thoại, quy định báo nghỉ, học bù, giờ mở cửa, tài khoản nhận chuyển khoản.',
  routes: ['/settings'],
  perms: ['settings.manage'],
  steps: [
    {
      target: 'settings-shop',
      route: '/settings',
      title: 'Thông tin trung tâm',
      body: 'Điền tên, địa chỉ, số điện thoại. Các thông tin này hiện trên giao diện và in trên phiếu thu.',
      side: 'bottom',
    },
    {
      target: 'settings-policy',
      optional: true,
      title: 'Báo nghỉ, học bù, giờ mở cửa',
      body: 'Báo nghỉ trước bao nhiêu giờ thì được học bù, hạn học bù, phí hủy phòng tập muộn, giờ mở và đóng cửa, ngày nghỉ lễ khi sinh lịch, tỷ lệ hoàn khi thôi học.',
      side: 'top',
    },
    {
      target: 'settings-bank',
      optional: true,
      title: 'Tài khoản nhận chuyển khoản',
      body: 'Chọn ngân hàng và số tài khoản để phiếu thu hiện mã VietQR: phụ huynh quét là chuyển đúng số tiền.',
      side: 'top',
    },
    {
      target: 'settings-save',
      title: 'Lưu thay đổi',
      body: 'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.',
      side: 'bottom',
    },
  ],
};

const catalog: TourDef = {
  id: 'catalog',
  title: 'Khóa, gói buổi và phòng',
  screen: 'Khóa, gói & phòng',
  summary: 'Khai báo khóa học, gói buổi 1-1, cấp giáo viên, phòng học / phòng tập và chi nhánh.',
  routes: ['/catalog'],
  perms: ['catalog.manage'],
  steps: [
    {
      target: 'catalog-tabs',
      route: '/catalog',
      title: 'Khóa học, gói buổi, cấp giáo viên, phòng',
      body: 'Khóa học (nhạc cụ, lớp nhóm hay 1-1), gói buổi 8 / 12 / 24 buổi có hạn dùng, cấp giáo viên với tiền dạy mỗi buổi, phòng học và phòng tập cho thuê theo giờ, chi nhánh.',
      side: 'bottom',
    },
    {
      target: 'catalog-add',
      title: 'Thêm mới',
      body: 'Bấm "+ Thêm" để tạo mục theo thẻ đang mở. Giáo viên thêm ở mục Nhân sự.',
      side: 'bottom',
    },
    {
      target: 'catalog-list',
      optional: true,
      title: 'Danh sách',
      body: 'Bấm vào một dòng để sửa. Mục ngừng dùng thì tắt thay vì xóa, lịch sử cũ vẫn giữ nguyên.',
      side: 'top',
    },
  ],
};

const instruments: TourDef = {
  id: 'instruments',
  title: 'Nhạc cụ cho thuê và bán',
  screen: 'Nhạc cụ',
  summary: 'Danh sách nhạc cụ, cho thuê có cọc, nhận trả, bán.',
  routes: ['/instruments'],
  perms: ['instrument.manage'],
  steps: [
    {
      target: 'instruments-add',
      route: '/instruments',
      title: 'Thêm nhạc cụ',
      body: 'Khai báo mã, tên, loại, giá thuê 30 ngày, tiền cọc và giá bán của từng cây đàn.',
      side: 'bottom',
    },
    {
      target: 'instruments-tabs',
      title: 'Danh sách, đang cho thuê, đã trả',
      body: 'Xem nhạc cụ sẵn sàng, đang cho thuê (quá hẹn trả hiện chữ đỏ) và các lượt đã trả.',
      side: 'bottom',
    },
    {
      target: 'instruments-list',
      optional: true,
      title: 'Cho thuê, bán, nhận trả',
      body: 'Bấm "Cho thuê" để thu cọc và hẹn ngày trả, "Bán" để bán đứt. Khi nhận trả, phần mềm tự tính tiền thuê theo ngày và hoàn phần cọc còn lại. Tiền vào thẳng sổ quỹ.',
      side: 'top',
    },
  ],
};

const staff: TourDef = {
  id: 'staff',
  title: 'Giáo viên và nhân sự',
  screen: 'Nhân sự',
  summary: 'Thêm giáo viên, cấp giáo viên, nhạc cụ dạy, tài khoản đăng nhập.',
  routes: ['/staff'],
  perms: ['catalog.manage'],
  steps: [
    {
      target: 'staff-add',
      route: '/staff',
      title: 'Thêm giáo viên',
      body: 'Nhập tên, số điện thoại, nhạc cụ dạy và cấp giáo viên (quyết định tiền dạy mỗi buổi). Có thể gắn tài khoản để giáo viên tự xem lịch dạy và điểm danh.',
      side: 'bottom',
    },
    {
      target: 'staff-list',
      optional: true,
      title: 'Danh sách nhân sự',
      body: 'Bấm vào một người để sửa. Nhân viên không dạy (học vụ, thu ngân) cũng khai báo ở đây để tính lương cứng.',
      side: 'top',
    },
  ],
};

const classes: TourDef = {
  id: 'classes',
  title: 'Lớp học',
  screen: 'Lớp học',
  summary: 'Lớp nhóm (thanh nhạc, trống...) và các lớp 1-1, sinh lịch theo tuần, ghi danh.',
  routes: ['/classes'],
  perms: ['class.manage'],
  steps: [
    {
      target: 'classes-new',
      route: '/classes',
      title: 'Mở lớp nhóm',
      body: 'Chọn khóa học, phòng, giáo viên, ngày khai giảng và các buổi trong tuần. Phần mềm sinh lịch, bỏ qua ngày lễ và chặn trùng phòng, trùng giáo viên. Lớp 1-1 tạo từ hồ sơ học viên.',
      side: 'bottom',
    },
    {
      target: 'classes-filter',
      title: 'Tìm và lọc lớp',
      body: 'Tìm theo mã lớp, tên, giáo viên; lọc theo trạng thái và khóa học.',
      side: 'bottom',
    },
    {
      target: 'classes-list',
      optional: true,
      title: 'Chi tiết lớp',
      body: 'Bấm vào một lớp để ghi danh học viên, xem buổi học, đổi lịch, thêm buổi, bảo lưu, chuyển lớp hoặc thôi học.',
      side: 'top',
    },
  ],
};

const students: TourDef = {
  id: 'students',
  title: 'Học viên',
  screen: 'Học viên',
  summary: 'Hồ sơ học viên và phụ huynh, đăng ký học 1-1 theo gói, ghi danh lớp nhóm, thu tiền.',
  routes: ['/students'],
  perms: ['student.view'],
  steps: [
    {
      target: 'students-add',
      route: '/students',
      optional: true,
      title: 'Thêm học viên',
      body: 'Thêm học viên ngay khi phụ huynh hỏi thông tin: tên, phụ huynh, số điện thoại, nhạc cụ muốn học, mục tiêu.',
      side: 'bottom',
    },
    {
      target: 'students-filter',
      route: '/students',
      title: 'Tìm học viên',
      body: 'Tìm theo tên, mã hoặc số điện thoại; lọc theo trạng thái (tiềm năng, đang học, ngừng học).',
      side: 'bottom',
    },
    {
      target: 'students-list',
      optional: true,
      title: 'Hồ sơ học viên',
      body: 'Bấm vào một học viên để đăng ký học 1-1 theo gói buổi (chặn trùng giờ giáo viên, phòng), vào lớp nhóm, mua thêm gói, gia hạn, thu tiền, xem điểm danh, thi cấp độ và biểu diễn.',
      side: 'top',
    },
  ],
};

const schedule: TourDef = {
  id: 'schedule',
  title: 'Lịch học và điểm danh',
  screen: 'Lịch học & điểm danh',
  summary: 'Xem buổi học trong tuần, điểm danh, báo nghỉ, xếp học bù.',
  routes: ['/schedule'],
  perms: ['class.view'],
  steps: [
    {
      target: 'schedule-week',
      route: '/schedule',
      title: 'Chọn tuần',
      body: 'Xem tuần trước, tuần sau hoặc quay về tuần này. Ngày hôm nay có viền màu.',
      side: 'bottom',
    },
    {
      target: 'schedule-filter',
      optional: true,
      title: 'Lọc theo giáo viên, phòng',
      body: 'Xem lịch của một giáo viên hoặc một phòng; bật "Hiện buổi đã hủy" khi cần.',
      side: 'bottom',
    },
    {
      // có buổi thì chỉ vào buổi; tuần trống hoặc dữ liệu còn đang tải thì chỉ vào lưới (tổng "Bước x/y" không đổi)
      target: ['schedule-session', 'schedule-grid'],
      optional: true,
      title: 'Điểm danh một buổi',
      body: 'Bấm vào buổi học: chọn có mặt, muộn, vắng có phép, vắng không phép, ghi nội dung bài rồi "Lưu điểm danh". Số buổi còn lại của gói tự trừ; báo nghỉ đủ sớm thì được học bù.',
      side: 'right',
    },
    {
      target: 'schedule-grid',
      title: 'Lịch trong tuần',
      body: 'Buổi xanh lá đã điểm danh, buổi màu chủ đạo chưa dạy, buổi đỏ đã hủy. Giáo viên nghỉ thì học viên được học bù, không trừ buổi.',
      side: 'top',
    },
  ],
};

const practice: TourDef = {
  id: 'practice',
  title: 'Phòng tập',
  screen: 'Phòng tập',
  summary: 'Lưới phòng theo ngày, đặt phòng tập theo giờ, thu tiền.',
  routes: ['/practice'],
  perms: ['room.view'],
  steps: [
    {
      target: 'practice-grid',
      route: '/practice',
      title: 'Lưới phòng trong ngày',
      body: 'Mỗi phòng một hàng theo giờ: buổi học, lượt thuê đã đặt, lượt đã thu tiền. Bấm ô trống của phòng cho thuê để đặt.',
      side: 'bottom',
    },
    {
      target: 'practice-book',
      optional: true,
      title: 'Đặt phòng tập',
      body: 'Chọn phòng, giờ, học viên hoặc khách ngoài. Phần mềm chặn trùng với buổi học và lượt thuê khác, tự tính tiền theo giá giờ của phòng.',
      side: 'left',
    },
    {
      target: 'practice-bookings',
      optional: true,
      title: 'Lượt thuê sắp tới',
      body: 'Thu tiền, hủy (hủy muộn tính phí theo %) hoặc ghi không đến. Tiền thuê vào thẳng sổ quỹ.',
      side: 'top',
    },
  ],
};

const fees: TourDef = {
  id: 'fees',
  title: 'Học phí và công nợ',
  screen: 'Học phí',
  summary: 'Công nợ từng học viên, phiếu thu / phiếu chi, lập học phí tháng.',
  routes: ['/fees'],
  perms: ['fee.view'],
  steps: [
    {
      target: 'fees-tabs',
      route: '/fees',
      title: 'Công nợ, phiếu thu, học phí tháng',
      body: 'Công nợ: ai còn nợ bao nhiêu. Phiếu thu, phiếu chi: in lại, hủy có lý do. Lập học phí tháng: tạo khoản phải thu cho các lớp học theo tháng.',
      side: 'bottom',
    },
    {
      target: 'fees-debts',
      title: 'Ai còn nợ',
      body: 'Tìm học viên, xem tổng nợ. Thu tiền ở hồ sơ học viên (nút "Thu tiền"): tiền mặt, chuyển khoản VietQR hoặc thẻ, in phiếu 58/80 mm.',
      side: 'bottom',
    },
    {
      target: 'fees-export',
      title: 'Xuất Excel',
      body: 'Tải danh sách công nợ về máy để gọi nhắc phụ huynh hoặc gửi kế toán.',
      side: 'left',
    },
  ],
};

const cash: TourDef = {
  id: 'cash',
  title: 'Thu chi và kiểm két',
  screen: 'Thu chi',
  summary: 'Sổ quỹ tiền mặt theo ngày, phiếu thu chi khác, kiểm két cuối ngày.',
  routes: ['/cash'],
  perms: ['cash.manage'],
  steps: [
    {
      target: 'cash-book',
      route: '/cash',
      title: 'Sổ quỹ tiền mặt',
      body: 'Tiền mặt của phiếu thu học phí và phiếu hoàn phí tự vào sổ. Tồn đầu lấy từ lần kiểm két trước, cộng thu, trừ chi ra tồn cuối dự kiến. Dòng dưới cùng là tiền chuyển khoản trong ngày để đối chiếu sao kê.',
      side: 'right',
    },
    {
      target: 'cash-day',
      title: 'Chọn ngày',
      body: 'Mặc định là hôm nay. Chọn ngày khác để xem lại sổ quỹ và phiếu thu chi của ngày đó.',
      side: 'bottom',
    },
    {
      target: 'cash-entry',
      title: 'Phiếu thu, phiếu chi khác',
      body: 'Ghi các khoản ngoài học phí: bán giáo trình, bán phụ kiện nhạc cụ, mặt bằng, điện nước, tài liệu, marketing, ứng lương. Chọn nhóm có sẵn hoặc gõ nhóm khác.',
      side: 'bottom',
    },
    {
      target: 'cash-count',
      title: 'Kiểm két cuối ngày',
      body: 'Đếm tiền mặt thật trong két và nhập vào, phần mềm báo khớp, thừa hay thiếu so với sổ. Số đếm được là tồn đầu của ngày hôm sau.',
      side: 'bottom',
    },
    {
      target: 'cash-entries',
      title: 'Phiếu thu chi trong ngày',
      body: 'Các phiếu đã ghi trong ngày, có người ghi và cách trả. Ghi nhầm thì xóa và ghi lại.',
      side: 'top',
    },
  ],
};

const payroll: TourDef = {
  id: 'payroll',
  title: 'Tiền công giáo viên',
  screen: 'Tiền công',
  summary: 'Tiền dạy theo cấp giáo viên, thưởng, phạt, tạm ứng, chốt kỳ.',
  routes: ['/payroll'],
  steps: [
    {
      target: 'payroll-period',
      route: '/payroll',
      title: 'Chọn kỳ',
      body: 'Tuần này, tháng này, tháng trước hoặc khoảng ngày tùy ý. Giáo viên chỉ thấy tiền công của mình.',
      side: 'bottom',
    },
    {
      target: 'payroll-table',
      optional: true,
      title: 'Bảng tiền công',
      body: 'Tiền dạy tính theo buổi đã điểm danh và cấp giáo viên; cộng lương cứng, thưởng, trừ phạt và tạm ứng. Quản lý chốt kỳ để khóa số liệu.',
      side: 'top',
    },
  ],
};

const reports: TourDef = {
  id: 'reports',
  title: 'Báo cáo',
  screen: 'Báo cáo',
  summary: 'Thực thu, học phí, thuê phòng, nhạc cụ, buổi còn lại theo gói, công suất phòng; in và xuất Excel.',
  routes: ['/dashboard'],
  perms: ['report.view'],
  steps: [
    {
      target: 'reports-filter',
      route: '/dashboard',
      title: 'Chọn kỳ báo cáo',
      body: 'Hôm nay, tuần này, tháng này, tháng trước hoặc khoảng ngày tùy ý.',
      side: 'bottom',
    },
    {
      target: 'reports-stats',
      optional: true,
      title: 'Số liệu chính',
      body: 'Đã thu, chuyên cần, công nợ, doanh thu học phí, thuê phòng, thuê và bán nhạc cụ. Bên dưới là buổi còn lại theo gói, công suất phòng, tiến độ học viên.',
      side: 'bottom',
    },
    {
      target: 'reports-export',
      title: 'In và xuất Excel',
      body: 'In báo cáo hoặc tải file Excel để lưu trữ, gửi kế toán.',
      side: 'left',
    },
  ],
};

export const TOURS: TourDef[] = [welcome, centerInfo, catalog, instruments, staff, students, classes, schedule, practice, fees, cash, payroll, reports];

/**
 * Hành trình đầy đủ theo thứ tự nghiệp vụ trung tâm âm nhạc: cài đặt → khóa, gói, phòng → nhạc cụ → giáo viên → học viên
 * (đăng ký 1-1) → lớp nhóm → lịch học, điểm danh → phòng tập → học phí → thu chi → tiền công → báo cáo. Màn không có quyền thì tự
 * bỏ qua (giáo viên: Tổng quan → Lịch học → Phòng tập → Tiền công).
 */
export const FULL_JOURNEY: JourneyDef = {
  id: 'journey-full',
  title: 'Hướng dẫn đầy đủ',
  summary: 'Đi lần lượt qua các màn chính, từ chuẩn bị trung tâm, gói buổi, giáo viên, đăng ký học tới điểm danh, phòng tập, thu học phí, tiền công và báo cáo.',
  tourIds: ['welcome', 'center-info', 'catalog', 'instruments', 'staff', 'students', 'classes', 'schedule', 'practice', 'fees', 'cash', 'payroll', 'reports'],
  autoStartRoles: ['owner'],
};
export const JOURNEYS: JourneyDef[] = [FULL_JOURNEY];

/** Checklist người mới (chỉ hiện cho chủ trung tâm, xem CHECKLIST_PERM). Mọi việc tính từ dữ liệu thật (facts.ts). */
export const CHECKLIST: ChecklistItemDef[] = [
  { id: 'center-info', title: 'Điền thông tin trung tâm', tourId: 'center-info', fact: 'centerInfo' },
  { id: 'first-course', title: 'Tạo khóa học và gói buổi', tourId: 'catalog', fact: 'hasCourse' },
  { id: 'first-teacher', title: 'Thêm giáo viên', tourId: 'staff', fact: 'hasTeacher' },
  { id: 'first-enroll', title: 'Đăng ký học 1-1 hoặc vào lớp nhóm', tourId: 'students', fact: 'hasEnrollment' },
  { id: 'attendance', title: 'Điểm danh buổi học đầu tiên', tourId: 'schedule', fact: 'hasAttendance' },
  { id: 'first-payment', title: 'Thu học phí đầu tiên', tourId: 'fees', fact: 'hasPayment' },
];

/** Quyền cần có để thấy checklist người mới (chủ trung tâm). */
export const CHECKLIST_PERM = 'settings.manage';
