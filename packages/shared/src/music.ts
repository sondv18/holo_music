// SPDX-License-Identifier: GPL-3.0-or-later
// Lõi riêng của trung tâm âm nhạc (docs/02-dac-ta.md mục 14–19): gói buổi có hạn dùng, học cá nhân 1-1,
// báo nghỉ / học bù theo hạn, phòng tập cho thuê theo giờ, cho thuê / bán nhạc cụ, cấp giáo viên, thi cấp độ
// và biểu diễn. Tiền là số nguyên đồng; lịch = ngày YYYY-MM-DD + phút trong ngày; mốc thời gian ms UTC.
import { z } from 'zod';
import { addDays, DayStr, PAY_METHODS, PatternItem } from './edu.ts';

const str = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(10_000_000_000);
const id = z.string().min(1).max(64);
const optId = z
  .string()
  .max(64)
  .nullish()
  .transform((v) => v || null);
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ không hợp lệ (HH:MM)');
const reason = (msg: string) => str(300).min(1, msg);
const clientKey = z.string().min(8).max(64);

// ---------- nhạc cụ học (gợi ý; người dùng gõ tên khác được)
export const INSTRUMENT_SUGGESTIONS = ['Piano', 'Organ', 'Guitar', 'Ukulele', 'Violin', 'Cello', 'Trống', 'Thanh nhạc', 'Sáo', 'Đàn tranh'];

// ---------- gói buổi (BR-M01)
export const PackageInput = z.object({
  courseId: id,
  name: str(120).min(1, 'Nhập tên gói'),
  sessions: z.number().int().min(1, 'Số buổi tối thiểu 1').max(500),
  /** Hạn dùng tính từ ngày bắt đầu (ngày); 0 = không hạn. */
  validDays: z.number().int().min(0).max(3650),
  price: money,
  active: z.boolean().default(true),
});
export interface PackageDto extends z.infer<typeof PackageInput> {
  id: string;
  courseName: string;
  instrument: string;
  sessionMinutes: number;
}

// ---------- cấp giáo viên (BR-M10)
export const GradeInput = z.object({
  name: str(60).min(1, 'Nhập tên cấp'),
  /** Tiền dạy cho một buổi 60 phút; buổi dài / ngắn hơn tính theo tỷ lệ phút. */
  rate: money,
  sort: z.number().int().min(0).max(1000).default(0),
  active: z.boolean().default(true),
});
export interface GradeDto extends z.infer<typeof GradeInput> {
  id: string;
  teachers: number;
}

// ---------- học cá nhân 1-1 (BR-M02, BR-M03)
export const PrivateLessonInput = z.object({
  clientKey,
  studentId: id,
  packageId: id,
  branchId: id,
  teacherId: id,
  roomId: optId,
  startDay: DayStr,
  pattern: z.array(PatternItem).min(1, 'Chọn ít nhất một buổi trong tuần').max(14),
  discount: money.default(0),
  discountReason: str(300).default(''),
  note: str(500).default(''),
});
/** Ghi danh lớp (nhóm hoặc 1-1) bằng một gói buổi. */
export const PackageEnrollInput = z.object({
  clientKey,
  studentId: id,
  classId: id,
  packageId: id,
  startDay: DayStr.optional(),
  discount: money.default(0),
  discountReason: str(300).default(''),
  note: str(500).default(''),
});
/** Mua thêm gói cho ghi danh đang học (BR-M04). */
export const TopUpInput = z.object({
  clientKey,
  packageId: id,
  discount: money.default(0),
  discountReason: str(300).default(''),
});
/** Gia hạn hạn dùng gói (BR-M05). */
export const ExtendInput = z.object({
  days: z.number().int().min(1, 'Số ngày tối thiểu 1').max(3650),
  fee: money.default(0),
  reason: reason('Nhập lý do gia hạn'),
});

// ---------- báo nghỉ, học bù (BR-M06..M09)
export const NoticeInput = z.object({
  studentId: id,
  /** Thời điểm học viên báo (ms UTC); bỏ trống = bây giờ. */
  at: z.number().int().min(0).optional(),
  note: str(300).default(''),
});
export const MakeupSessionInput = z.object({
  day: DayStr,
  start: hm,
  minutes: z.number().int().min(10).max(600).optional(),
  roomId: optId,
  teacherId: optId,
});
export const CANCEL_CAUSES = ['teacher', 'center', 'student', 'other'] as const;
export type CancelCause = (typeof CANCEL_CAUSES)[number];
export const CANCEL_CAUSE_LABELS: Record<CancelCause, string> = {
  teacher: 'Giáo viên nghỉ',
  center: 'Trung tâm nghỉ',
  student: 'Học viên báo nghỉ',
  other: 'Lý do khác',
};

// ---------- phòng tập cho thuê (BR-M11..M13)
export const ROOM_BOOKING_STATUSES = ['booked', 'paid', 'cancelled', 'no_show'] as const;
export type RoomBookingStatus = (typeof ROOM_BOOKING_STATUSES)[number];
export const ROOM_BOOKING_STATUS_LABELS: Record<RoomBookingStatus, string> = { booked: 'Đã đặt', paid: 'Đã thu tiền', cancelled: 'Đã hủy', no_show: 'Không đến' };
export const RoomBookingInput = z.object({
  clientKey,
  roomId: id,
  day: DayStr,
  start: hm,
  minutes: z.number().int().min(15).max(24 * 60),
  studentId: optId,
  guestName: str(100).default(''),
  guestPhone: str(20).default(''),
  note: str(300).default(''),
});
export const RoomPayInput = z.object({ method: z.enum(PAY_METHODS).default('cash') });
export const RoomCancelInput = z.object({ reason: reason('Nhập lý do hủy'), method: z.enum(PAY_METHODS).default('cash') });
export interface RoomBookingDto {
  id: string;
  code: string;
  roomId: string;
  roomName: string;
  branchId: string;
  day: string;
  startMin: number;
  endMin: number;
  studentId: string | null;
  renter: string;
  phone: string;
  rate: number;
  amount: number;
  paid: number;
  refunded: number;
  status: RoomBookingStatus;
  note: string;
  cancelReason: string | null;
  createdAt: number;
}
export interface RoomDayDto {
  day: string;
  rooms: { id: string; name: string; hourlyRate: number; rentable: boolean; equipment: string }[];
  items: { roomId: string; kind: 'session' | 'booking'; id: string; startMin: number; endMin: number; title: string; status: string }[];
}

// ---------- nhạc cụ: cho thuê, bán (BR-M14..M16)
export const INSTRUMENT_STATUSES = ['available', 'rented', 'repair', 'sold'] as const;
export type InstrumentStatus = (typeof INSTRUMENT_STATUSES)[number];
export const INSTRUMENT_STATUS_LABELS: Record<InstrumentStatus, string> = { available: 'Sẵn sàng', rented: 'Đang cho thuê', repair: 'Đang sửa', sold: 'Đã bán' };
export const InstrumentInput = z.object({
  code: str(30).min(1, 'Nhập mã nhạc cụ'),
  name: str(120).min(1, 'Nhập tên nhạc cụ'),
  kind: str(60).default(''),
  branchId: optId,
  /** Giá thuê 30 ngày; thuê lẻ ngày tính theo tỷ lệ. */
  rentMonthly: money.default(0),
  deposit: money.default(0),
  salePrice: money.default(0),
  condition: str(300).default(''),
  /** Chỉ đổi được giữa Sẵn sàng / Đang sửa; Đang cho thuê, Đã bán do nghiệp vụ đặt. */
  status: z.enum(['available', 'repair']).default('available'),
});
export interface InstrumentDto extends Omit<z.infer<typeof InstrumentInput>, 'status'> {
  id: string;
  status: InstrumentStatus;
  branchName: string | null;
  rental: { id: string; renter: string; dueDay: string; overdue: boolean } | null;
}
export const RentalInput = z.object({
  clientKey,
  instrumentId: id,
  studentId: optId,
  renterName: str(100).default(''),
  renterPhone: str(20).default(''),
  fromDay: DayStr,
  dueDay: DayStr,
  deposit: money.optional(),
  method: z.enum(PAY_METHODS).default('cash'),
  note: str(300).default(''),
});
export const ReturnInput = z.object({
  day: DayStr,
  condition: str(300).default(''),
  damageFee: money.default(0),
  method: z.enum(PAY_METHODS).default('cash'),
  toRepair: z.boolean().default(false),
  note: str(300).default(''),
});
export interface RentalDto {
  id: string;
  code: string;
  instrumentId: string;
  instrumentName: string;
  instrumentCode: string;
  studentId: string | null;
  renter: string;
  phone: string;
  fromDay: string;
  dueDay: string;
  returnDay: string | null;
  rentMonthly: number;
  deposit: number;
  rentFee: number;
  damageFee: number;
  status: 'open' | 'returned';
  overdue: boolean;
  conditionOut: string;
  conditionIn: string;
  createdAt: number;
}
export const SaleInput = z.object({
  clientKey,
  instrumentId: id,
  studentId: optId,
  buyerName: str(100).default(''),
  price: money,
  discount: money.default(0),
  discountReason: str(300).default(''),
  method: z.enum(PAY_METHODS).default('cash'),
  note: str(300).default(''),
});

// ---------- thi cấp độ, biểu diễn (BR-M17)
export const EXAM_KINDS = ['exam', 'recital'] as const;
export type ExamKind = (typeof EXAM_KINDS)[number];
export const EXAM_KIND_LABELS: Record<ExamKind, string> = { exam: 'Thi cấp độ', recital: 'Biểu diễn' };
export const ExamInput = z.object({
  day: DayStr,
  kind: z.enum(EXAM_KINDS),
  title: str(160).min(1, 'Nhập tên kỳ thi / chương trình'),
  instrument: str(60).default(''),
  board: str(80).default(''),
  gradeLevel: str(60).default(''),
  result: str(120).default(''),
  passed: z.boolean().default(false),
  score: z.number().min(0).max(10000).nullish(),
  note: str(1000).default(''),
});
export interface ExamDto extends z.infer<typeof ExamInput> {
  id: string;
  studentId: string;
  createdBy: string | null;
  createdAt: number;
}

// ---------- báo cáo riêng
export interface PackageRowDto {
  enrollmentId: string;
  enrollmentCode: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  classCode: string;
  packageName: string;
  sessions: number;
  used: number;
  remaining: number;
  expiresDay: string | null;
  expired: boolean;
  makeupDue: number;
}
export interface MusicReportDto {
  packages: PackageRowDto[];
  rooms: { roomId: string; roomName: string; lessonMinutes: number; rentalMinutes: number; openMinutes: number; utilization: number; rentalRevenue: number }[];
  revenue: { tuition: number; roomRental: number; instrumentRental: number; instrumentSale: number };
  progress: { studentId: string; studentCode: string; studentName: string; instrument: string; level: string; attended: number; /** Buổi còn lại của các gói đang học; null = không học theo gói. */ remaining: number | null; lastExam: string | null }[];
}

// ---------- hàm thuần (dùng chung server, giao diện, test)
/** BR-M01: ngày cuối còn dùng được gói (gồm cả ngày đó); null = không hạn. */
export const packageExpiry = (startDay: string, validDays: number): string | null => (validDays > 0 ? addDays(startDay, validDays - 1) : null);

/** Số ngày từ a đến b (b − a). */
export const dayDiff = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * Mốc ms UTC của "ngày + phút trong ngày" theo múi giờ `tz` (trống = múi giờ máy).
 * Dùng để so mốc báo nghỉ với giờ bắt đầu buổi học.
 */
export function zonedMs(day: string, minute: number, tz?: string): number {
  const guess = Date.parse(`${day}T00:00:00Z`) + minute * 60_000;
  if (!tz) {
    const d = new Date(`${day}T00:00:00`);
    return d.getTime() + minute * 60_000;
  }
  const offsetAt = (ms: number) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(
      new Date(ms),
    );
    const g = (k: string) => Number(p.find((x) => x.type === k)!.value);
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - ms;
  };
  const first = guess - offsetAt(guess);
  return guess - offsetAt(first);
}

/**
 * BR-M06/M07: học viên báo nghỉ trước giờ học ít nhất `noticeHours` giờ → vắng có phép (không trừ buổi, được
 * học bù); báo muộn hơn (hoặc sau giờ học) → tính như vắng không phép (trừ buổi).
 */
export function noticeOutcome(lessonStartMs: number, noticeAtMs: number, noticeHours: number): 'excused' | 'absent' {
  return lessonStartMs - noticeAtMs >= noticeHours * 3_600_000 ? 'excused' : 'absent';
}

/** BR-M08: hạn học bù = ngày vắng + số ngày cho phép (0 = không giới hạn), không quá ngày hết hạn gói; null = không hạn. */
export function makeupDeadline(absentDay: string, makeupDays: number, expiresDay: string | null): string | null {
  const d = makeupDays > 0 ? addDays(absentDay, makeupDays) : null;
  if (!d) return expiresDay;
  return expiresDay && expiresDay < d ? expiresDay : d;
}

/** BR-M10: tiền dạy theo cấp = đơn giá buổi 60 phút × số phút ÷ 60, làm tròn đồng. */
export const gradePay = (rate: number, minutes: number): number => Math.round((rate * minutes) / 60);

/** BR-M11: tiền thuê phòng tập = giá giờ × số phút ÷ 60, làm tròn đồng. */
export const roomRentAmount = (hourlyRate: number, minutes: number): number => Math.round((hourlyRate * minutes) / 60);

/** BR-M13: hoàn tiền khi hủy thuê phòng đã thu: báo trước đủ giờ hoàn đủ; muộn hơn giữ lại `lateFeePercent`%. */
/** Nút "Hủy" lượt thuê phòng (BR-M13): lượt đã thu tiền khi hủy có thể phải hoàn tiền nên cần thêm quyền sổ quỹ. */
export const canCancelBooking = (status: string, perms: readonly string[]): boolean =>
  perms.includes('room.book') && (status === 'booked' || (status === 'paid' && perms.includes('cash.manage')));

export function roomRefund(paid: number, startMs: number, cancelAtMs: number, noticeHours: number, lateFeePercent: number): { refund: number; fee: number } {
  if (paid <= 0) return { refund: 0, fee: 0 };
  if (startMs - cancelAtMs >= noticeHours * 3_600_000) return { refund: paid, fee: 0 };
  const fee = Math.round((paid * lateFeePercent) / 100);
  return { refund: paid - fee, fee };
}

/** BR-M15: số ngày thuê (tính cả ngày nhận và ngày trả, tối thiểu 1) và tiền thuê theo giá 30 ngày. */
export function rentalDays(fromDay: string, toDay: string): number {
  return Math.max(1, dayDiff(fromDay, toDay) + 1);
}
export const rentalFee = (rentMonthly: number, fromDay: string, toDay: string): number => Math.round((rentMonthly * rentalDays(fromDay, toDay)) / 30);
