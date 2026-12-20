// SPDX-License-Identifier: GPL-3.0-or-later
// Nghiệp vụ trung tâm âm nhạc theo mã BR-M trong docs/02-dac-ta.md (mục 14–19).
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { canCancelBooking, dmy, gradePay, makeupDeadline, vndText, noticeOutcome, packageExpiry, rentalFee, roomRefund, zonedMs } from '../packages/shared/src/index.ts';
import { Client, makeApp, setupOwner, type TestApp } from './helpers.ts';

let t: TestApp;
let owner: Client;
let clock = 0;
let branch = '';
const room: Record<string, string> = {};
const teacher: Record<string, string> = {};
const pkg: Record<string, string> = {};
let piano = '';
let grade = '';

/** Đặt "bây giờ" theo giờ Việt Nam (mặc định 9h sáng). */
const setNow = (d: string, hm = '09:00') => {
  clock = Date.parse(`${d}T${hm}:00+07:00`);
};
const key = () => randomUUID();
const student = async (name: string, extra: Record<string, unknown> = {}) => owner.ok('POST', '/students', { name, instrument: 'Piano', ...extra });
const sessionsOf = async (classId: string, cancelled = false) => owner.ok('GET', `/sessions?from=2026-01-01&to=2028-12-31&classId=${classId}${cancelled ? '&cancelled=1' : ''}`);
const detail = (id: string) => owner.ok('GET', `/students/${id}`);
const mark = (sessionId: string, items: { studentId: string; status: string }[]) => owner.ok('PUT', `/sessions/${sessionId}/attendance`, { items });
const lesson = (studentId: string, body: Record<string, unknown> = {}) =>
  owner.req('POST', '/private-lessons', {
    clientKey: key(),
    studentId,
    packageId: pkg.p12,
    branchId: branch,
    teacherId: teacher.an,
    roomId: room.p1,
    startDay: '2026-12-14',
    pattern: [
      { weekday: 1, start: '18:00' },
      { weekday: 3, start: '18:00' },
    ],
    ...body,
  });
const okLesson = async (studentId: string, body: Record<string, unknown> = {}) => {
  const r = await lesson(studentId, body);
  if (r.statusCode !== 200) throw new Error(r.body);
  return r.json();
};

beforeEach(async () => {
  setNow('2026-12-14');
  t = await makeApp();
  (t.ctx.opts as { now?: () => number }).now = () => clock++;
  owner = await setupOwner(t.app);
  await owner.ok('PUT', '/shop', { name: 'Nhạc viện Thử', timezone: 'Asia/Ho_Chi_Minh' });
  branch = (await owner.ok('GET', '/branches'))[0].id;
  room.p1 = (await owner.ok('POST', '/rooms', { branchId: branch, name: 'Phòng Piano 1', capacity: 2, rentable: true, hourlyRate: 100_000, equipment: 'Piano cơ' })).id;
  room.p2 = (await owner.ok('POST', '/rooms', { branchId: branch, name: 'Phòng nhóm', capacity: 12 })).id;
  grade = (await owner.ok('POST', '/grades', { name: 'Cấp 2', rate: 240_000 })).id;
  teacher.an = (await owner.ok('POST', '/staff', { name: 'Cô An', gradeId: grade, instruments: 'Piano' })).id;
  teacher.binh = (await owner.ok('POST', '/staff', { name: 'Thầy Bình', payKind: 'session', payRate: 150_000 })).id;
  piano = (await owner.ok('POST', '/courses', { code: 'PIA', name: 'Piano cá nhân', instrument: 'Piano', totalSessions: 12, sessionMinutes: 45, feeMode: 'session', fee: 300_000 })).id;
  pkg.p4 = (await owner.ok('POST', '/packages', { courseId: piano, name: 'Gói 4 buổi', sessions: 4, validDays: 14, price: 1_200_000 })).id;
  pkg.p8 = (await owner.ok('POST', '/packages', { courseId: piano, name: 'Gói 8 buổi', sessions: 8, validDays: 60, price: 2_400_000 })).id;
  pkg.p12 = (await owner.ok('POST', '/packages', { courseId: piano, name: 'Gói 12 buổi', sessions: 12, validDays: 90, price: 3_400_000 })).id;
});
afterEach(async () => {
  await t.app.close();
});

describe('Câu chữ hiện ra: ngày dd/mm/yyyy, tiền có dấu chấm', () => {
  it('dmy, vndText', () => {
    expect(dmy('2026-12-05')).toBe('05/12/2026');
    expect(vndText(1_200_000)).toBe('1.200.000 đ');
    expect(vndText(-0)).toBe('0 đ');
    expect(vndText(-50_000)).toBe('-50.000 đ');
  });
});

describe('hàm thuần', () => {
  it('BR-M01 hạn dùng gói tính cả ngày bắt đầu', () => {
    expect(packageExpiry('2026-12-14', 90)).toBe('2027-03-13');
    expect(packageExpiry('2026-12-14', 0)).toBeNull();
  });
  it('BR-M06 báo nghỉ trước đủ giờ → có phép; muộn → không phép', () => {
    const start = zonedMs('2026-12-16', 18 * 60, 'Asia/Ho_Chi_Minh');
    expect(start).toBe(Date.parse('2026-12-16T11:00:00Z'));
    expect(noticeOutcome(start, start - 24 * 3_600_000, 24)).toBe('excused');
    expect(noticeOutcome(start, start - 23 * 3_600_000, 24)).toBe('absent');
  });
  it('BR-M08 hạn học bù không quá hạn gói', () => {
    expect(makeupDeadline('2026-12-16', 30, null)).toBe('2027-01-15');
    expect(makeupDeadline('2026-12-16', 30, '2026-12-31')).toBe('2026-12-31');
    expect(makeupDeadline('2026-12-16', 0, null)).toBeNull();
    expect(makeupDeadline('2026-12-16', 0, '2026-12-31')).toBe('2026-12-31');
  });
  it('BR-M10 BR-M11 BR-M13 BR-M15 tiền dạy theo cấp, thuê phòng, hoàn phòng, thuê nhạc cụ', () => {
    expect(gradePay(240_000, 45)).toBe(180_000);
    expect(roomRefund(150_000, 100 * 3_600_000, 0, 24, 50)).toEqual({ refund: 150_000, fee: 0 });
    expect(roomRefund(150_000, 10 * 3_600_000, 0, 24, 50)).toEqual({ refund: 75_000, fee: 75_000 });
    expect(rentalFee(600_000, '2026-12-14', '2026-12-23')).toBe(200_000);
    expect(rentalFee(600_000, '2026-12-14', '2026-12-14')).toBe(20_000);
  });
});

describe('gói buổi & học 1-1', () => {
  it('BR-M01 BR-M02 đăng ký học 1-1: tạo lớp riêng, sinh đủ buổi, bán gói chốt giá và hạn', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id);
    expect(e.classKind).toBe('private');
    expect(e.packageName).toBe('Gói 12 buổi');
    expect(e.sessions).toBe(12);
    expect(e.remaining).toBe(12);
    expect(e.expiresDay).toBe('2027-03-13');
    expect(e.teacherName).toBe('Cô An');
    const s = await sessionsOf(e.classId);
    expect(s.length).toBe(12);
    expect(s[0].day).toBe('2026-12-14');
    const d = await detail(a.id);
    expect(d.totals.charged).toBe(3_400_000);
    expect(d.student.status).toBe('active');
    // Đổi giá gói sau đó không đổi khoản đã lập
    await owner.ok('PUT', `/packages/${pkg.p12}`, { courseId: piano, name: 'Gói 12 buổi', sessions: 12, validDays: 90, price: 4_000_000 });
    expect((await detail(a.id)).totals.charged).toBe(3_400_000);
  });

  it('BR-M02 chống trùng giáo viên / phòng: trùng thì không tạo lớp, không bán gói', async () => {
    const a = await student('Lan');
    const b = await student('Minh');
    await okLesson(a.id);
    const r = await lesson(b.id, { roomId: room.p2 });
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('TEACHER_CONFLICT');
    const r2 = await lesson(b.id, { teacherId: teacher.binh });
    expect(r2.json().code).toBe('ROOM_CONFLICT');
    expect((await detail(b.id)).enrollments.length).toBe(0);
    expect((await owner.ok('GET', '/classes')).length).toBe(1);
    // Lớp 1-1 chỉ một học viên
    const cls = (await owner.ok('GET', '/classes'))[0];
    const full = await owner.req('POST', '/enrollments/package', { clientKey: key(), studentId: b.id, classId: cls.id, packageId: pkg.p8 });
    expect(full.json().code).toBe('CLASS_FULL');
    expect((await owner.req('PUT', `/classes/${cls.id}`, { ...cls, capacity: 2 })).statusCode).toBe(422);
    // Gửi lại cùng client_key không tạo thêm
    const k = key();
    const x1 = await okLesson(b.id, { clientKey: k, teacherId: teacher.binh, roomId: room.p2 });
    const x2 = await okLesson(b.id, { clientKey: k, teacherId: teacher.binh, roomId: room.p2 });
    expect(x2.id).toBe(x1.id);
  });

  it('BR-M03 gói hết hạn: buổi chưa học bị mất, học sau hạn tính như vượt gói', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id, { packageId: pkg.p4, pattern: [{ weekday: 1, start: '18:00' }] });
    expect(e.expiresDay).toBe('2026-12-27');
    const s = await sessionsOf(e.classId);
    expect(s.map((x: any) => x.day)).toEqual(['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04']);
    await mark(s[0].id, [{ studentId: a.id, status: 'present' }]);
    setNow('2026-12-28', '20:00');
    await mark(s[2].id, [{ studentId: a.id, status: 'present' }]);
    const d = await detail(a.id);
    const en = d.enrollments[0];
    expect(en.expired).toBe(true);
    expect(en.remaining).toBe(0);
    expect(en.forfeited).toBe(3);
    const over = d.charges.filter((c: any) => c.note === 'Học sau hạn gói');
    expect(over.length).toBe(1);
    expect(over[0].net).toBe(300_000);
    // Gói hết hạn không còn giá trị hoàn khi thôi học
    const w = await owner.ok('POST', `/enrollments/${en.id}/withdraw`, { day: '2026-12-29', reason: 'Nghỉ' });
    expect(w.remainingValue).toBe(0);
  });

  it('BR-M04 mua thêm gói: cộng buổi, hạn nối tiếp, lớp 1-1 sinh thêm buổi; hết hạn thì buổi cũ vẫn mất', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id, { packageId: pkg.p4, pattern: [{ weekday: 1, start: '18:00' }] });
    const k = key();
    const up = await owner.ok('POST', `/enrollments/${e.id}/topup`, { clientKey: k, packageId: pkg.p8 });
    expect(up.sessions).toBe(12);
    expect(up.expiresDay).toBe('2027-02-25'); // 2026-12-28 + 60 ngày − 1
    expect((await sessionsOf(e.classId)).length).toBe(12);
    await owner.ok('POST', `/enrollments/${e.id}/topup`, { clientKey: k, packageId: pkg.p8 }); // gửi trùng
    expect((await detail(a.id)).totals.charged).toBe(1_200_000 + 2_400_000);

    const b = await student('Minh');
    const e2 = await okLesson(b.id, { packageId: pkg.p4, teacherId: teacher.binh, roomId: room.p2, pattern: [{ weekday: 2, start: '18:00' }] });
    const s2 = await sessionsOf(e2.classId);
    setNow('2026-12-15', '20:00');
    await mark(s2[0].id, [{ studentId: b.id, status: 'present' }]);
    setNow('2027-01-10');
    const up2 = await owner.ok('POST', `/enrollments/${e2.id}/topup`, { clientKey: key(), packageId: pkg.p8 });
    expect(up2.sessions).toBe(1 + 8);
    expect(up2.remaining).toBe(8);
    expect(up2.expiresDay).toBe('2027-03-10');
  });

  it('BR-M05 gia hạn có lý do + phí; bảo lưu xong học lại cộng số ngày bảo lưu vào hạn', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id, { packageId: pkg.p8 });
    expect(e.expiresDay).toBe('2027-02-11');
    expect((await owner.req('POST', `/enrollments/${e.id}/extend`, { days: 7, reason: '' })).statusCode).toBe(422);
    const x = await owner.ok('POST', `/enrollments/${e.id}/extend`, { days: 7, fee: 100_000, reason: 'Đi công tác' });
    expect(x.expiresDay).toBe('2027-02-18');
    expect((await detail(a.id)).totals.charged).toBe(2_500_000);
    await owner.ok('POST', `/enrollments/${e.id}/reserve`, { from: '2026-12-20', until: '2027-01-20', reason: 'Ốm' });
    setNow('2027-01-03');
    const r = await owner.ok('POST', `/enrollments/${e.id}/resume`, { day: '2027-01-03' });
    expect(r.expiresDay).toBe('2027-03-04'); // +14 ngày đã nghỉ
    const ev = await owner.ok('GET', `/enrollments/${e.id}/package-events`);
    expect(ev.map((v: any) => v.kind)).toEqual(['buy', 'extend', 'resume']);
  });
});

describe('báo nghỉ, học bù, giáo viên nghỉ', () => {
  it('BR-M06 BR-M07 báo nghỉ đúng hạn: không trừ, hủy buổi 1-1; báo muộn: trừ buổi', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id);
    const s = await sessionsOf(e.classId);
    // 12-14 9h báo nghỉ buổi 12-16 18h: trước 33 giờ
    const n1 = await owner.ok('POST', `/sessions/${s[1].id}/notice`, { studentId: a.id, note: 'Đi thi' });
    expect(n1.status).toBe('cancelled');
    expect(n1.cancelCause).toBe('student');
    expect(n1.roster[0].status).toBe('excused');
    expect(n1.roster[0].noticeAt).toBeTruthy();
    // Báo lại lần nữa → chặn
    expect((await owner.req('POST', `/sessions/${s[1].id}/notice`, { studentId: a.id })).statusCode).toBe(409);
    // 12-21 9h báo nghỉ buổi 12-21 18h: chỉ trước 9 giờ → trừ buổi
    setNow('2026-12-21');
    const n2 = await owner.ok('POST', `/sessions/${s[2].id}/notice`, { studentId: a.id });
    expect(n2.status).toBe('scheduled');
    expect(n2.roster[0].status).toBe('absent');
    expect(n2.roster[0].note).toContain('Báo nghỉ muộn');
    const en = (await detail(a.id)).enrollments[0];
    expect(en.remaining).toBe(11);
    expect(en.makeupDue).toBe(1);
  });

  it('BR-M08 học bù trong hạn (ngày vắng + số ngày, không quá hạn gói), chống trùng', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id);
    const s = await sessionsOf(e.classId);
    const n = await owner.ok('POST', `/sessions/${s[1].id}/notice`, { studentId: a.id });
    const aid = n.roster[0].attendanceId;
    const late = await owner.req('POST', `/attendance/${aid}/makeup-session`, { day: '2027-01-20', start: '10:00' });
    expect(late.json().code).toBe('MAKEUP_EXPIRED');
    const clash = await owner.req('POST', `/attendance/${aid}/makeup-session`, { day: '2026-12-21', start: '18:15' });
    expect(clash.json().code).toBe('ROOM_CONFLICT');
    const m = await owner.ok('POST', `/attendance/${aid}/makeup-session`, { day: '2026-12-19', start: '10:00' });
    expect(m.kind).toBe('makeup');
    expect(m.roster[0].makeupOf).toBe(aid);
    setNow('2026-12-19', '12:00');
    await mark(m.id, [{ studentId: a.id, status: 'present' }]);
    const en = (await detail(a.id)).enrollments[0];
    expect(en.makeupDue).toBe(0);
    expect(en.remaining).toBe(11);
  });

  it('BR-M09 giáo viên nghỉ: không trừ buổi, tự thêm buổi bù, hạn gói kéo theo nếu cần', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id, { packageId: pkg.p4, pattern: [{ weekday: 1, start: '18:00' }] });
    const s = await sessionsOf(e.classId);
    const r = await owner.ok('POST', `/sessions/${s[1].id}/cancel`, { reason: 'Cô An ốm', cause: 'teacher' });
    expect(r.cancelled.cancelCause).toBe('teacher');
    expect(r.replacement.day).toBe('2027-01-11');
    const en = (await detail(a.id)).enrollments[0];
    expect(en.remaining).toBe(4);
    expect(en.expiresDay).toBe('2027-01-11');
  });

  it('BR-M10 tiền dạy theo cấp × phút; buổi mọi học viên vắng có phép không tính công', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id);
    const s = await sessionsOf(e.classId);
    setNow('2026-12-14', '20:00');
    const d1 = await mark(s[0].id, [{ studentId: a.id, status: 'present' }]);
    expect(d1.teacherPay).toBe(180_000);
    setNow('2026-12-16', '20:00');
    const d2 = await mark(s[1].id, [{ studentId: a.id, status: 'excused' }]);
    expect(d2.teacherPay).toBe(0);
  });
});

describe('phòng tập cho thuê', () => {
  const book = (body: Record<string, unknown> = {}) => owner.req('POST', '/room-bookings', { clientKey: key(), roomId: room.p1, day: '2026-12-20', start: '10:00', minutes: 90, guestName: 'Khách tập', ...body });

  it('BR-M11 BR-M12 đặt phòng tập: phòng cho thuê, trong giờ mở cửa, chống trùng hai chiều với buổi học', async () => {
    expect((await book({ roomId: room.p2 })).json().code).toBe('ROOM_NOT_RENTABLE');
    expect((await book({ start: "07:00" })).statusCode).toBe(422);
    const k = key();
    const b = (await book({ clientKey: k })).json();
    expect(b.amount).toBe(150_000);
    expect((await book({ clientKey: k })).json().id).toBe(b.id);
    expect((await book({ start: '11:00' })).json().code).toBe('ROOM_CONFLICT');
    // Buổi học trùng giờ thuê → chặn
    const a = await student('Lan');
    const r = await lesson(a.id, { pattern: [{ weekday: 7, start: '10:30' }] });
    expect(r.json().code).toBe('ROOM_CONFLICT');
    // Buổi học đang có → không cho thuê trùng
    await okLesson(a.id);
    expect((await book({ day: '2026-12-14', start: '17:30' })).json().code).toBe('ROOM_CONFLICT');
    expect((await book({ day: '2026-12-14', start: '18:45', minutes: 60 })).statusCode).toBe(200);
    const day = await owner.ok('GET', '/room-day?day=2026-12-14');
    expect(day.items.map((x: any) => x.kind)).toEqual(['session', 'booking']);
  });

  it('BR-M13 thu tiền thuê vào sổ quỹ; hủy sớm hoàn đủ, hủy muộn giữ phí; phiếu liên kết không xóa tay', async () => {
    const b1 = (await book()).json();
    const p1 = await owner.ok('POST', `/room-bookings/${b1.id}/pay`, { method: 'cash' });
    expect(p1.status).toBe('paid');
    const c1 = await owner.ok('POST', `/room-bookings/${b1.id}/cancel`, { reason: 'Khách đổi ý' });
    expect(c1.refunded).toBe(150_000);
    const b2 = (await book({ day: '2026-12-14', start: '15:00' })).json();
    await owner.ok('POST', `/room-bookings/${b2.id}/pay`, {});
    const c2 = await owner.ok('POST', `/room-bookings/${b2.id}/cancel`, { reason: 'Bận' });
    expect(c2.refunded).toBe(75_000);
    const cash = await owner.ok('GET', '/cash?day=2026-12-14');
    expect(cash.cashIn).toBe(300_000);
    expect(cash.cashOut).toBe(225_000);
    const linked = cash.entries.find((x: any) => x.linked);
    expect(cash.entries.find((x: any) => x.category === 'Thuê phòng tập').note).toContain('14/12/2026 15:00');
    expect((await owner.req('DELETE', `/cash/entries/${linked.id}`)).json().code).toBe('LINKED_ENTRY');
    expect((await owner.req('POST', `/room-bookings/${b2.id}/cancel`, { reason: 'x' })).statusCode).toBe(409);
  });

  it('BR-M13 giáo vụ (đặt phòng, không giữ sổ quỹ) không thấy nút Hủy lượt đã thu, máy chủ cũng chặn hoàn tiền', async () => {
    await owner.ok('POST', '/users', { username: 'giaovu', fullName: 'Giáo vụ', role: 'academic', password: 'matkhau123' });
    const gv = new Client(t.app);
    const me = await gv.login('giaovu', 'matkhau123');
    const perms: string[] = me.permissions;
    const b = (await book({ day: '2026-12-21' })).json();
    expect(canCancelBooking('booked', perms)).toBe(true);
    await owner.ok('POST', `/room-bookings/${b.id}/pay`, { method: 'cash' });
    expect(canCancelBooking('paid', perms)).toBe(false);
    expect((await gv.req('POST', `/room-bookings/${b.id}/cancel`, { reason: 'Khách đổi ý' })).statusCode).toBe(403);
    expect(canCancelBooking('paid', (await owner.ok('GET', '/auth/me')).permissions)).toBe(true);
  });
});

describe('nhạc cụ', () => {
  it('BR-M14 BR-M15 cho thuê có cọc, không cho thuê trùng, trả tính tiền theo ngày + hư hỏng, hoàn cọc', async () => {
    const g = await owner.ok('POST', '/instruments', { code: 'GT01', name: 'Guitar Yamaha C40', kind: 'Guitar', rentMonthly: 600_000, deposit: 1_000_000, salePrice: 2_500_000 });
    const a = await student('Lan');
    const k = key();
    const r = await owner.ok('POST', '/rentals', { clientKey: k, instrumentId: g.id, studentId: a.id, fromDay: '2026-12-14', dueDay: '2027-01-13' });
    expect((await owner.ok('POST', '/rentals', { clientKey: k, instrumentId: g.id, studentId: a.id, fromDay: '2026-12-14', dueDay: '2027-01-13' })).id).toBe(r.id);
    expect(r.deposit).toBe(1_000_000);
    expect((await owner.req('POST', '/rentals', { clientKey: key(), instrumentId: g.id, renterName: 'B', fromDay: '2026-12-14', dueDay: '2026-12-20' })).json().code).toBe('INSTRUMENT_BUSY');
    expect((await owner.req('POST', '/instruments/sell', { clientKey: key(), instrumentId: g.id, buyerName: 'B', price: 2_500_000 })).json().code).toBe('INSTRUMENT_BUSY');
    setNow('2026-12-23');
    const back = await owner.ok('POST', `/rentals/${r.id}/return`, { day: '2026-12-23', damageFee: 50_000, condition: 'Xước mặt đàn' });
    expect(back.rentFee).toBe(200_000);
    expect(back.status).toBe('returned');
    const list = await owner.ok('GET', '/instruments');
    expect(list[0].status).toBe('available');
    expect(list[0].condition).toBe('Xước mặt đàn');
    const cash = await owner.ok('GET', '/cash?day=2026-12-23');
    expect(cash.cashIn).toBe(250_000);
    expect(cash.cashOut).toBe(1_000_000);
  });

  it('BR-M16 bán nhạc cụ: giảm giá theo mức, thu ngân giảm quá mức bị chặn', async () => {
    const g = await owner.ok('POST', '/instruments', { code: 'UK01', name: 'Ukulele', kind: 'Ukulele', salePrice: 800_000 });
    await owner.ok('POST', '/users', { username: 'thungan', fullName: 'Thu ngân', role: 'cashier', password: 'matkhau123' });
    const tn = new Client(t.app);
    await tn.login('thungan', 'matkhau123');
    expect((await tn.req('POST', '/instruments/sell', { clientKey: key(), instrumentId: g.id, buyerName: 'B', price: 800_000, discount: 200_000, discountReason: 'Quen' })).statusCode).toBe(403);
    const sold = await tn.ok('POST', '/instruments/sell', { clientKey: key(), instrumentId: g.id, buyerName: 'B', price: 800_000, discount: 50_000, discountReason: 'Khách quen' });
    expect(sold.status).toBe('sold');
    const rep = await owner.ok('GET', '/reports?from=2026-12-01&to=2026-12-31');
    expect(rep.music.revenue.instrumentSale).toBe(750_000);
  });
});

describe('màn Nhân sự với quản lý', () => {
  it('quản lý không xem được tài khoản (403) nhưng sửa hồ sơ vẫn giữ tài khoản đang gắn', async () => {
    await owner.ok('POST', '/users', { username: 'quanly', fullName: 'Quản lý', role: 'manager', password: 'matkhau123' });
    const gvUser = await owner.ok('POST', '/users', { username: 'coan', fullName: 'Cô An', role: 'teacher', password: 'matkhau123' });
    const st = (await owner.ok('GET', '/staff')).find((x: any) => x.id === teacher.an);
    await owner.ok('PUT', `/staff/${teacher.an}`, { ...st, userId: gvUser.id });
    const ql = new Client(t.app);
    await ql.login('quanly', 'matkhau123');
    expect((await ql.req('GET', '/users')).statusCode).toBe(403);
    const mine = (await ql.ok('GET', '/staff')).find((x: any) => x.id === teacher.an);
    expect(mine.userId).toBe(gvUser.id);
    // màn Nhân sự gửi lại userId đang gắn khi người sửa không có quyền tài khoản
    await ql.ok('PUT', `/staff/${teacher.an}`, { ...mine, phone: '0900000001', userId: mine.userId });
    const after = (await owner.ok('GET', '/staff')).find((x: any) => x.id === teacher.an);
    expect(after.userId).toBe(gvUser.id);
    expect(after.phone).toBe('0900000001');
  });
});

describe('thi cấp độ & báo cáo', () => {
  it('BR-M17 thi đạt có cấp → cập nhật trình độ; biểu diễn chỉ ghi nhận', async () => {
    const a = await student('Lan', { level: 'Cơ bản' });
    await owner.ok('POST', `/students/${a.id}/exams`, { day: '2026-12-14', kind: 'recital', title: 'Hòa nhạc cuối năm' });
    expect((await detail(a.id)).student.level).toBe('Cơ bản');
    const d = await owner.ok('POST', `/students/${a.id}/exams`, { day: '2026-12-15', kind: 'exam', title: 'Thi piano', board: 'ABRSM', gradeLevel: 'Grade 2', passed: true, result: 'Merit' });
    expect(d.student.level).toBe('ABRSM Grade 2');
    expect(d.exams.length).toBe(2);
    expect(d.exams[0].instrument).toBe('Piano');
  });

  it('báo cáo: buổi còn lại theo gói, công suất phòng, doanh thu theo nguồn', async () => {
    const a = await student('Lan');
    const e = await okLesson(a.id);
    const s = await sessionsOf(e.classId);
    setNow('2026-12-14', '20:00');
    await mark(s[0].id, [{ studentId: a.id, status: 'present' }]);
    const b = (await owner.req('POST', '/room-bookings', { clientKey: key(), roomId: room.p1, day: '2026-12-15', start: '10:00', minutes: 60, guestName: 'Khách' })).json();
    await owner.ok('POST', `/room-bookings/${b.id}/pay`, {});
    const r = await owner.ok('GET', '/reports?from=2026-12-14&to=2026-12-14');
    expect(r.music.packages[0].remaining).toBe(11);
    const p1 = r.music.rooms.find((x: any) => x.roomId === room.p1);
    expect(p1.lessonMinutes).toBe(45);
    expect(p1.utilization).toBe(Math.round((45 * 1000) / (13.5 * 60)) / 10);
    expect(r.music.progress[0].attended).toBe(1);
    const r2 = await owner.ok('GET', '/reports?from=2026-12-14&to=2026-12-31');
    expect(r2.music.revenue.roomRental).toBe(100_000);
    expect(r2.music.revenue.tuition).toBe(3_400_000);
    const x = await owner.req('GET', '/reports/export?from=2026-12-14&to=2026-12-31');
    expect(x.statusCode).toBe(200);
  });
});
