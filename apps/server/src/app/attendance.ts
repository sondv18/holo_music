// SPDX-License-Identifier: GPL-3.0-or-later
// Điểm danh, trừ buổi, học bù, tiền dạy (docs/02-dac-ta.md mục 5, 8: BR-12..16, BR-27..30).
import type { z } from 'zod';
import { gradePay, makeupDeadline, minToHm, noticeOutcome, zonedMs, type AttendanceInput, type MakeupInput, type MakeupSessionInput, type NoticeInput, type RosterItemDto, type SessionDetailDto } from '@music/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { getShop, shopDay } from './shop.ts';
import { getPolicy } from './policy.ts';
import { assertOpen, isClosed } from './payroll.ts';
import { addCharge } from './fees.ts';
import { countedStatuses, pausesOf, statsOf, studiesOn } from './enrollments.ts';
import { addSession, assertTeacherOwns, cancelSession, getSessionDto, loadSession } from './schedule.ts';
import { teacherFilter } from './scope.ts';

interface RosterEntry {
  studentId: string;
  enrollmentId: string;
  makeupOf: string | null;
}

/** Danh sách học viên của buổi: đã điểm danh + đang học ngày đó (BR-15) + được xếp học bù vào buổi (BR-14). */
function rosterOf(ctx: AppContext, s: Row): Map<string, RosterEntry> {
  const out = new Map<string, RosterEntry>();
  for (const a of ctx.db.all<Row>('SELECT * FROM attendance WHERE session_id = ?', s.id)) out.set(a.student_id, { studentId: a.student_id, enrollmentId: a.enrollment_id, makeupOf: a.makeup_of });
  if (s.kind !== 'makeup')
    for (const e of ctx.db.all<Row>('SELECT * FROM enrollments WHERE class_id = ? ORDER BY created_at', s.class_id))
      if (!out.has(e.student_id) && studiesOn(e, pausesOf(ctx, e.id), s.day)) out.set(e.student_id, { studentId: e.student_id, enrollmentId: e.id, makeupOf: null });
  for (const m of ctx.db.all<Row>('SELECT * FROM makeup_slots WHERE session_id = ?', s.id))
    if (!out.has(m.student_id)) out.set(m.student_id, { studentId: m.student_id, enrollmentId: m.enrollment_id, makeupOf: m.attendance_id });
  return out;
}

export function sessionDetail(ctx: AppContext, actor: Actor, id: string): SessionDetailDto {
  requirePerm(actor, 'class.view');
  const s = loadSession(ctx, actor, id);
  const tf = teacherFilter(actor);
  if (tf && s.teacher_id !== tf) assertTeacherOwns(actor, s);
  const roster: RosterItemDto[] = [];
  for (const r of rosterOf(ctx, s).values()) {
    const st = ctx.db.get<Row>('SELECT code, name FROM students WHERE id = ?', r.studentId)!;
    const a = ctx.db.get<Row>('SELECT * FROM attendance WHERE session_id = ? AND student_id = ?', s.id, r.studentId);
    const e = ctx.db.get<Row>('SELECT * FROM enrollments WHERE id = ?', r.enrollmentId)!;
    let makeupInfo: string | null = null;
    if (r.makeupOf) {
      const o = ctx.db.get<Row>('SELECT s.day, s.start_min, c.code FROM attendance a JOIN class_sessions s ON s.id = a.session_id JOIN classes c ON c.id = s.class_id WHERE a.id = ?', r.makeupOf);
      if (o) makeupInfo = `${o.code} ${o.day} ${minToHm(o.start_min)}`;
    }
    roster.push({
      studentId: r.studentId,
      studentCode: st.code,
      studentName: st.name,
      enrollmentId: r.enrollmentId,
      status: a?.status ?? null,
      note: a?.note ?? '',
      attendanceId: a?.id ?? null,
      makeupOf: r.makeupOf,
      makeupInfo,
      remaining: statsOf(ctx, e).remaining,
      noticeAt: a?.notice_at ?? null,
    });
  }
  roster.sort((a, b) => Number(!!a.makeupOf) - Number(!!b.makeupOf) || a.studentName.localeCompare(b.studentName, 'vi'));
  const canMark = actor.role === 'teacher' ? s.teacher_id === actor.staffId : ['owner', 'manager', 'academic'].includes(actor.role);
  return { ...getSessionDto(ctx, id), roster, canMark, locked: isClosed(ctx, s.day) };
}

/**
 * Tiền dạy một buổi (BR-27, BR-M10): đơn giá riêng của lớp; không có thì theo cấp giáo viên (đơn giá buổi 60 phút
 * × số phút ÷ 60); không có cấp thì đơn giá của giáo viên (theo giờ thì nhân số giờ). Buổi mà mọi học viên đều vắng
 * có phép (đã báo nghỉ đúng hạn) thì không tính tiền dạy.
 */
function teacherPay(ctx: AppContext, s: Row): number {
  if (!s.teacher_id) return 0;
  const marks = ctx.db.get<Row>("SELECT COUNT(*) AS n, SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END) AS ex FROM attendance WHERE session_id = ?", s.id)!;
  if ((marks.n as number) > 0 && marks.n === marks.ex) return 0;
  const t = ctx.db.get<Row>('SELECT s.pay_kind, s.pay_rate, g.rate AS grade_rate FROM staff s LEFT JOIN teacher_grades g ON g.id = s.grade_id WHERE s.id = ?', s.teacher_id);
  const c = ctx.db.get<Row>('SELECT teacher_rate FROM classes WHERE id = ?', s.class_id)!;
  const minutes = s.end_min - s.start_min;
  if (c.teacher_rate == null && t?.grade_rate != null) return gradePay(t.grade_rate as number, minutes);
  const rate = (c.teacher_rate as number | null) ?? (t?.pay_rate as number) ?? 0;
  return t?.pay_kind === 'hour' ? Math.round((rate * minutes) / 60) : rate;
}

/** BR-16: gói buổi dùng vượt → mỗi buổi vượt một khoản phải thu (liên kết dòng điểm danh); không còn vượt thì hủy khoản. */
export function reconcileOverage(ctx: AppContext, actor: Actor, enrollmentId: string): void {
  const e = ctx.db.get<Row>('SELECT * FROM enrollments WHERE id = ?', enrollmentId)!;
  if (e.fee_mode !== 'session') return;
  const st = countedStatuses(ctx);
  const counted = ctx.db
    .all<Row>(
      `SELECT a.id, s.day FROM attendance a JOIN class_sessions s ON s.id = a.session_id WHERE a.enrollment_id = ? AND a.status IN (${st.map(() => '?').join(',')}) ORDER BY s.day, s.start_min, a.marked_at`,
      enrollmentId,
      ...st,
    );
  // BR-M03: buổi sau hạn gói không dùng buổi của gói → tính như buổi vượt gói
  const inPkg = counted.filter((r) => !e.expires_day || r.day <= e.expires_day).map((r) => r.id as string);
  const after = counted.filter((r) => e.expires_day && r.day > e.expires_day).map((r) => r.id as string);
  const over = new Set([...inPkg.slice(e.sessions), ...after]);
  const existing = ctx.db.all<Row>("SELECT id, ref_id FROM fee_charges WHERE enrollment_id = ? AND ref_type = 'attendance' AND status = 'open'", enrollmentId);
  for (const c of existing)
    if (!over.has(c.ref_id)) ctx.db.run("UPDATE fee_charges SET status='void', voided_by=?, voided_at=?, void_reason=? WHERE id=?", actor.userId, ctx.now(), 'Điểm danh sửa: không còn vượt gói', c.id);
  const has = new Set(existing.map((c) => c.ref_id as string));
  for (const aid of over)
    if (!has.has(aid))
      addCharge(ctx, actor, {
        studentId: e.student_id,
        enrollmentId,
        kind: 'session',
        sessions: 1,
        amount: e.unit_price,
        discount: 0,
        discountReason: '',
        note: e.expires_day && aid && after.includes(aid) ? 'Học sau hạn gói' : 'Học vượt gói buổi',
        day: shopDay(ctx),
        refType: 'attendance',
        refId: aid,
      });
}

/** BR-12: điểm danh (lần sau cập nhật, không thêm dòng); buổi chuyển đã dạy, chốt tiền dạy. */
export function markAttendance(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof AttendanceInput>): SessionDetailDto {
  requirePerm(actor, 'attendance.mark');
  ctx.db.tx(() => {
    const s = loadSession(ctx, actor, id);
    assertTeacherOwns(actor, s);
    if (s.status === 'cancelled') throw conflict('SESSION_CANCELLED', 'Buổi học đã hủy');
    if (s.day > shopDay(ctx)) throw conflict('FUTURE_SESSION', 'Chưa đến ngày học, chưa điểm danh được');
    assertOpen(ctx, s.day);
    const roster = rosterOf(ctx, s);
    const now = ctx.now();
    const touched = new Set<string>();
    for (const it of i.items) {
      const r = roster.get(it.studentId);
      if (!r) throw badRequest('Học viên không thuộc buổi học này');
      const cur = ctx.db.get<Row>('SELECT * FROM attendance WHERE session_id = ? AND student_id = ?', id, it.studentId);
      if (cur) {
        if (cur.status === it.status && cur.note === it.note) continue;
        // Buổi vắng đã được bù thì không đổi thành có mặt
        if (cur.status === 'excused' && it.status !== 'excused' && ctx.db.get('SELECT 1 FROM attendance WHERE makeup_of = ?', cur.id))
          throw conflict('MADE_UP', 'Buổi vắng này đã được học bù');
        if (cur.status === 'excused' && it.status !== 'excused') ctx.db.run('DELETE FROM makeup_slots WHERE attendance_id = ?', cur.id);
        ctx.db.run('UPDATE attendance SET status=?, note=?, marked_by=?, marked_at=? WHERE id=?', it.status, it.note, actor.userId, now, cur.id);
        ctx.audit(actor, 'attendance.update', 'attendance', cur.id, { before: cur.status, after: it.status });
      } else {
        ctx.db.run(
          'INSERT INTO attendance(id, session_id, enrollment_id, student_id, status, note, makeup_of, marked_by, marked_at) VALUES (?,?,?,?,?,?,?,?,?)',
          uuidv7(),
          id,
          r.enrollmentId,
          it.studentId,
          it.status,
          it.note,
          r.makeupOf,
          actor.userId,
          now,
        );
        if (r.makeupOf) ctx.db.run('DELETE FROM makeup_slots WHERE attendance_id = ?', r.makeupOf);
      }
      touched.add(r.enrollmentId);
    }
    if (s.status !== 'done') {
      ctx.db.run("UPDATE class_sessions SET status='done', teacher_pay=?, done_by=?, done_at=?, updated_at=? WHERE id=?", teacherPay(ctx, s), actor.userId, now, now, id);
      ctx.audit(actor, 'session.done', 'session', id, null);
    }
    ctx.db.run('UPDATE class_sessions SET content=?, homework=?, updated_at=? WHERE id=?', i.content, i.homework, now, id);
    for (const eid of touched) reconcileOverage(ctx, actor, eid);
  });
  ctx.notify('schedule', 'students', 'fees');
  return sessionDetail(ctx, actor, id);
}

/** Buổi vắng có phép chưa bù, cùng khóa với buổi đích (để xếp học bù). */
export function makeupCandidates(ctx: AppContext, actor: Actor, sessionId: string): { attendanceId: string; studentId: string; studentName: string; studentCode: string; from: string }[] {
  requirePerm(actor, 'class.manage');
  const s = loadSession(ctx, actor, sessionId);
  return ctx.db
    .all<Row>(
      `SELECT a.id, a.student_id, st.name, st.code, x.day, x.start_min, c.code AS class_code FROM attendance a
       JOIN class_sessions x ON x.id = a.session_id JOIN classes c ON c.id = x.class_id JOIN students st ON st.id = a.student_id
       WHERE a.status = 'excused' AND c.course_id = ? AND a.session_id <> ?
       AND NOT EXISTS (SELECT 1 FROM attendance b WHERE b.makeup_of = a.id) AND NOT EXISTS (SELECT 1 FROM makeup_slots m WHERE m.attendance_id = a.id)
       AND NOT EXISTS (SELECT 1 FROM attendance b WHERE b.session_id = ? AND b.student_id = a.student_id)
       ORDER BY x.day DESC LIMIT 200`,
      s.course_id,
      sessionId,
      sessionId,
    )
    .map((r) => ({ attendanceId: r.id, studentId: r.student_id, studentName: r.name, studentCode: r.code, from: `${r.class_code} ${r.day} ${minToHm(r.start_min)}` }));
}

/** BR-14: xếp học bù một buổi vắng có phép vào buổi khác cùng khóa, mỗi buổi vắng bù một lần. */
export function addMakeup(ctx: AppContext, actor: Actor, sessionId: string, i: z.infer<typeof MakeupInput>): SessionDetailDto {
  requirePerm(actor, 'class.manage');
  ctx.db.tx(() => {
    const s = loadSession(ctx, actor, sessionId);
    if (s.status === 'cancelled') throw conflict('SESSION_CANCELLED', 'Buổi học đã hủy');
    const a = ctx.db.get<Row>(
      'SELECT a.*, c.course_id FROM attendance a JOIN class_sessions x ON x.id = a.session_id JOIN classes c ON c.id = x.class_id WHERE a.id = ?',
      i.attendanceId,
    );
    if (!a) throw notFound('Buổi vắng');
    if (a.status !== 'excused') throw conflict('NOT_EXCUSED', 'Chỉ buổi vắng có phép mới được học bù');
    if (a.session_id === sessionId) throw badRequest('Chọn buổi khác buổi đã vắng');
    if (a.course_id !== s.course_id) throw conflict('OTHER_COURSE', 'Buổi học bù phải cùng khóa học');
    if (ctx.db.get('SELECT 1 FROM attendance WHERE makeup_of = ?', a.id) || ctx.db.get('SELECT 1 FROM makeup_slots WHERE attendance_id = ?', a.id))
      throw conflict('ALREADY_MADE_UP', 'Buổi vắng này đã được xếp học bù');
    if (rosterOf(ctx, s).has(a.student_id)) throw conflict('ALREADY_IN_SESSION', 'Học viên đã có trong buổi này');
    assertMakeupInTime(ctx, a, s.day);
    const mid = uuidv7();
    ctx.db.run('INSERT INTO makeup_slots(id, attendance_id, session_id, enrollment_id, student_id, created_by, created_at) VALUES (?,?,?,?,?,?,?)', mid, a.id, sessionId, a.enrollment_id, a.student_id, actor.userId, ctx.now());
    ctx.audit(actor, 'makeup.add', 'makeup', mid, { attendanceId: a.id, sessionId });
  });
  ctx.notify('schedule', 'students');
  return sessionDetail(ctx, actor, sessionId);
}

export function removeMakeup(ctx: AppContext, actor: Actor, sessionId: string, attendanceId: string): SessionDetailDto {
  requirePerm(actor, 'class.manage');
  ctx.db.tx(() => {
    loadSession(ctx, actor, sessionId);
    const r = ctx.db.run('DELETE FROM makeup_slots WHERE session_id = ? AND attendance_id = ?', sessionId, attendanceId);
    if (!r.changes) throw notFound('Lịch học bù');
    ctx.audit(actor, 'makeup.remove', 'makeup', attendanceId, { sessionId });
  });
  ctx.notify('schedule', 'students');
  return sessionDetail(ctx, actor, sessionId);
}

/** BR-M08: buổi học bù phải trước hạn học bù (ngày vắng + số ngày cho phép, không quá hạn gói). */
function assertMakeupInTime(ctx: AppContext, a: Row, targetDay: string): void {
  const absent = ctx.db.get<Row>('SELECT day FROM class_sessions WHERE id = ?', a.session_id)!.day as string;
  const e = ctx.db.get<Row>('SELECT expires_day FROM enrollments WHERE id = ?', a.enrollment_id)!;
  const deadline = makeupDeadline(absent, getPolicy(ctx).makeupDays, e.expires_day ?? null);
  if (deadline && targetDay > deadline) throw conflict('MAKEUP_EXPIRED', `Quá hạn học bù (hạn đến ${deadline.split('-').reverse().join('/')})`);
}

/**
 * BR-M06/M07: học viên báo nghỉ một buổi chưa học. Báo trước đủ số giờ quy định → vắng có phép (không trừ buổi,
 * được học bù); báo muộn → vắng không phép (trừ buổi). Lớp 1-1 báo đúng hạn thì hủy buổi để trả phòng và giáo
 * viên (không tính tiền dạy).
 */
export function notice(ctx: AppContext, actor: Actor, sessionId: string, i: z.infer<typeof NoticeInput>): SessionDetailDto {
  requirePerm(actor, 'attendance.mark');
  ctx.db.tx(() => {
    const s = loadSession(ctx, actor, sessionId);
    assertTeacherOwns(actor, s);
    if (s.status !== 'scheduled') throw conflict('SESSION_LOCKED', 'Chỉ báo nghỉ buổi chưa học');
    assertOpen(ctx, s.day);
    const roster = rosterOf(ctx, s);
    const r = roster.get(i.studentId);
    if (!r) throw badRequest('Học viên không thuộc buổi học này');
    if (ctx.db.get('SELECT 1 FROM attendance WHERE session_id = ? AND student_id = ?', sessionId, i.studentId)) throw conflict('ALREADY_MARKED', 'Học viên đã có điểm danh / báo nghỉ ở buổi này');
    const now = ctx.now();
    const at = Math.min(i.at ?? now, now);
    const start = zonedMs(s.day, s.start_min, getShop(ctx).timezone || undefined);
    const status = noticeOutcome(start, at, getPolicy(ctx).noticeHours);
    const note = [status === 'absent' ? 'Báo nghỉ muộn' : 'Báo nghỉ', i.note].filter(Boolean).join(': ');
    const aid = uuidv7();
    ctx.db.run(
      'INSERT INTO attendance(id, session_id, enrollment_id, student_id, status, note, makeup_of, marked_by, marked_at, notice_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      aid,
      sessionId,
      r.enrollmentId,
      i.studentId,
      status,
      note,
      r.makeupOf,
      actor.userId,
      now,
      at,
    );
    if (r.makeupOf) ctx.db.run('DELETE FROM makeup_slots WHERE attendance_id = ?', r.makeupOf);
    ctx.audit(actor, 'attendance.notice', 'attendance', aid, { sessionId, studentId: i.studentId, at, status });
    reconcileOverage(ctx, actor, r.enrollmentId);
    const c = ctx.db.get<Row>('SELECT kind FROM classes WHERE id = ?', s.class_id)!;
    if (c.kind === 'private' && status === 'excused' && roster.size === 1 && actor.role !== 'teacher') {
      cancelSession(ctx, actor, sessionId, { reason: note, cause: 'other', addReplacement: false });
      ctx.db.run("UPDATE class_sessions SET cancel_cause = 'student' WHERE id = ?", sessionId);
    }
  });
  ctx.notify('schedule', 'students', 'fees');
  return sessionDetail(ctx, actor, sessionId);
}

/** Xếp học bù bằng một buổi bù riêng mới của lớp học viên (chống trùng phòng / giáo viên, BR-M08 hạn học bù). */
export function makeupSession(ctx: AppContext, actor: Actor, attendanceId: string, i: z.infer<typeof MakeupSessionInput>): SessionDetailDto {
  requirePerm(actor, 'class.manage');
  let sid = '';
  ctx.db.tx(() => {
    const a = ctx.db.get<Row>('SELECT a.*, e.class_id FROM attendance a JOIN enrollments e ON e.id = a.enrollment_id WHERE a.id = ?', attendanceId);
    if (!a) throw notFound('Buổi vắng');
    if (a.status !== 'excused') throw conflict('NOT_EXCUSED', 'Chỉ buổi vắng có phép mới được học bù');
    assertMakeupInTime(ctx, a, i.day);
    const c = ctx.db.get<Row>('SELECT session_minutes FROM classes WHERE id = ?', a.class_id)!;
    const s = addSession(ctx, actor, a.class_id, { day: i.day, start: i.start, minutes: i.minutes ?? c.session_minutes, roomId: i.roomId, teacherId: i.teacherId, kind: 'makeup' });
    sid = s.id;
    addMakeup(ctx, actor, sid, { attendanceId });
  });
  return sessionDetail(ctx, actor, sid);
}
