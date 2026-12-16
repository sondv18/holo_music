// SPDX-License-Identifier: GPL-3.0-or-later
// Gói buổi & học cá nhân 1-1 (docs/02-dac-ta.md mục 14: BR-M01..M05).
import type { z } from 'zod';
import { addDays, packageExpiry, type EnrollmentDto, type ExtendInput, type PackageEnrollInput, type PrivateLessonInput, type TopUpInput } from '@music/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { compactDay, nextCode } from '../core/codes.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { shopDay } from './shop.ts';
import { assertBranch } from './scope.ts';
import { getPackageRow } from './catalog.ts';
import { addCharge, assertDiscountAllowed } from './fees.ts';
import { getEnrollmentDto, loadEnrollment, usedInPackage } from './enrollments.ts';
import { generateSessions, saveClass } from './schedule.ts';
import { reconcileOverage } from './attendance.ts';

function event(ctx: AppContext, actor: Actor, e: { enrollmentId: string; kind: string; packageId?: string | null; sessions?: number; days?: number; before?: string | null; after?: string | null; reason?: string; clientKey?: string | null }) {
  ctx.db.run(
    'INSERT INTO package_events(id, enrollment_id, kind, package_id, sessions, days, before_expires, after_expires, reason, client_key, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    uuidv7(),
    e.enrollmentId,
    e.kind,
    e.packageId ?? null,
    e.sessions ?? 0,
    e.days ?? 0,
    e.before ?? null,
    e.after ?? null,
    e.reason ?? '',
    e.clientKey ?? null,
    actor.userId,
    ctx.now(),
  );
}

interface PackageSale {
  clientKey: string;
  studentId: string;
  cls: Row;
  pkg: Row;
  startDay: string;
  discount: number;
  discountReason: string;
  note: string;
}

/** BR-M01: ghi danh bằng gói buổi — số buổi, hạn dùng, giá gói chốt lúc bán. */
function sellPackage(ctx: AppContext, actor: Actor, n: PackageSale): string {
  const c = n.cls;
  if (c.status === 'cancelled' || c.status === 'finished') throw conflict('CLASS_CLOSED', 'Lớp đã kết thúc hoặc đã hủy');
  if (n.pkg.course_id !== c.course_id) throw conflict('PACKAGE_COURSE', 'Gói buổi không thuộc khóa học của lớp');
  if (ctx.db.get("SELECT 1 FROM enrollments WHERE class_id = ? AND student_id = ? AND status IN ('active','reserved')", c.id, n.studentId))
    throw conflict('ALREADY_ENROLLED', 'Học viên đã ghi danh lớp này');
  const occupied = ctx.db.get<Row>("SELECT COUNT(*) AS n FROM enrollments WHERE class_id = ? AND status IN ('active','reserved')", c.id)!.n as number;
  if (occupied >= c.capacity) throw conflict('CLASS_FULL', `Lớp ${c.code} đã đủ ${c.capacity} học viên`);
  assertDiscountAllowed(ctx, actor, n.pkg.price, n.discount, n.discountReason);
  const id = uuidv7();
  const now = ctx.now();
  const expires = packageExpiry(n.startDay, n.pkg.valid_days);
  const code = nextCode(ctx.db, 'enrollments', `GD${compactDay(n.startDay).slice(0, 4)}`, 4);
  ctx.db.run(
    `INSERT INTO enrollments(id, code, student_id, class_id, fee_mode, unit_price, sessions, start_day, status, package_id, expires_day, note, client_key, created_by, created_at, updated_at)
     VALUES (?,?,?,?,'session',?,?,?,'active',?,?,?,?,?,?,?)`,
    id,
    code,
    n.studentId,
    c.id,
    Math.round(n.pkg.price / n.pkg.sessions),
    n.pkg.sessions,
    n.startDay,
    n.pkg.id,
    expires,
    n.note,
    n.clientKey,
    actor.userId,
    now,
    now,
  );
  addCharge(ctx, actor, {
    studentId: n.studentId,
    enrollmentId: id,
    kind: 'session',
    sessions: n.pkg.sessions,
    amount: n.pkg.price,
    discount: n.discount,
    discountReason: n.discountReason,
    note: `${n.pkg.name} · ${c.code}`,
    day: shopDay(ctx),
  });
  event(ctx, actor, { enrollmentId: id, kind: 'buy', packageId: n.pkg.id, sessions: n.pkg.sessions, days: n.pkg.valid_days, after: expires });
  ctx.db.run("UPDATE students SET status = 'active', updated_at = ? WHERE id = ? AND status <> 'active'", now, n.studentId);
  return id;
}

function loadStudent(ctx: AppContext, actor: Actor, id: string): Row {
  const st = ctx.db.get<Row>('SELECT * FROM students WHERE id = ?', id);
  if (!st) throw notFound('Học viên');
  assertBranch(actor, st.branch_id);
  return st;
}

/** Ghi danh lớp nhóm / lớp 1-1 có sẵn bằng gói buổi. */
export function enrollPackage(ctx: AppContext, actor: Actor, i: z.infer<typeof PackageEnrollInput>): EnrollmentDto {
  requirePerm(actor, 'enroll.manage');
  const dup = ctx.db.get<Row>('SELECT id FROM enrollments WHERE client_key = ?', i.clientKey);
  if (dup) return getEnrollmentDto(ctx, dup.id);
  let id = '';
  ctx.db.tx(() => {
    const c = ctx.db.get<Row>('SELECT * FROM classes WHERE id = ?', i.classId);
    if (!c) throw notFound('Lớp');
    assertBranch(actor, c.branch_id);
    loadStudent(ctx, actor, i.studentId);
    const today = shopDay(ctx);
    const startDay = i.startDay ?? (c.start_day > today ? c.start_day : today);
    id = sellPackage(ctx, actor, { ...i, cls: c, pkg: getPackageRow(ctx, i.packageId), startDay });
    ctx.audit(actor, 'enroll.package', 'enrollment', id, i);
  });
  ctx.notify('students', 'fees', 'schedule');
  return getEnrollmentDto(ctx, id);
}

/**
 * BR-M02: đăng ký học 1-1 — tạo lớp riêng (sĩ số 1) với giáo viên, phòng, lịch tuần; sinh đủ số buổi của gói,
 * chống trùng phòng / giáo viên (một buổi trùng thì không tạo gì); bán gói. Tất cả hoặc không.
 */
export function createPrivateLesson(ctx: AppContext, actor: Actor, i: z.infer<typeof PrivateLessonInput>): EnrollmentDto {
  requirePerm(actor, 'class.manage');
  requirePerm(actor, 'enroll.manage');
  const dup = ctx.db.get<Row>('SELECT id FROM enrollments WHERE client_key = ?', i.clientKey);
  if (dup) return getEnrollmentDto(ctx, dup.id);
  let id = '';
  ctx.db.tx(() => {
    const st = loadStudent(ctx, actor, i.studentId);
    const pkg = getPackageRow(ctx, i.packageId);
    if (!pkg.active) throw badRequest('Gói buổi đã ngừng bán');
    const course = ctx.db.get<Row>('SELECT * FROM courses WHERE id = ?', pkg.course_id)!;
    const base = `${st.code}-${(course.code || course.instrument || 'L').toUpperCase().replace(/\s+/g, '')}`.slice(0, 24);
    const n = ctx.db.get<Row>('SELECT COUNT(*) AS n FROM classes WHERE code LIKE ?', `${base}%`)!.n as number;
    const cls = saveClass(ctx, actor, null, {
      kind: 'private',
      code: n ? `${base}-${n + 1}` : base,
      name: `${st.name} · ${course.name}`,
      courseId: course.id,
      branchId: i.branchId,
      roomId: i.roomId,
      teacherId: i.teacherId,
      capacity: 1,
      startDay: i.startDay,
      totalSessions: pkg.sessions,
      sessionMinutes: course.session_minutes,
      feeMode: 'session',
      fee: Math.round(pkg.price / pkg.sessions),
      teacherRate: null,
      pattern: i.pattern,
      status: 'open',
      note: i.note,
    });
    generateSessions(ctx, actor, cls.id, { replace: false });
    const c = ctx.db.get<Row>('SELECT * FROM classes WHERE id = ?', cls.id)!;
    id = sellPackage(ctx, actor, { clientKey: i.clientKey, studentId: i.studentId, cls: c, pkg, startDay: i.startDay, discount: i.discount, discountReason: i.discountReason, note: i.note });
    ctx.audit(actor, 'lesson.private', 'enrollment', id, i);
  });
  ctx.notify('students', 'fees', 'schedule');
  return getEnrollmentDto(ctx, id);
}

/**
 * BR-M04: mua thêm gói cho ghi danh đang học. Hạn mới = (hạn cũ nếu còn, không thì hôm nay) + hạn gói mới;
 * gói cũ đã hết hạn thì buổi còn lại của gói cũ vẫn mất. Lớp 1-1 sinh thêm buổi theo lịch tuần.
 */
export function topUp(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof TopUpInput>): EnrollmentDto {
  requirePerm(actor, 'enroll.manage');
  if (ctx.db.get('SELECT 1 FROM package_events WHERE client_key = ?', i.clientKey)) return getEnrollmentDto(ctx, id);
  ctx.db.tx(() => {
    const e = loadEnrollment(ctx, actor, id);
    if (e.status !== 'active' && e.status !== 'reserved') throw conflict('BAD_STATUS', 'Ghi danh đã kết thúc');
    if (e.fee_mode !== 'session') throw conflict('NOT_PACKAGE', 'Chỉ mua thêm gói cho ghi danh theo buổi');
    const c = ctx.db.get<Row>('SELECT * FROM classes WHERE id = ?', e.class_id)!;
    const pkg = getPackageRow(ctx, i.packageId);
    if (pkg.course_id !== c.course_id) throw conflict('PACKAGE_COURSE', 'Gói buổi không thuộc khóa học của lớp');
    assertDiscountAllowed(ctx, actor, pkg.price, i.discount, i.discountReason);
    const today = shopDay(ctx);
    const expired = !!e.expires_day && today > e.expires_day;
    const used = usedInPackage(ctx, e);
    const sessions = (expired ? used : e.sessions) + pkg.sessions;
    const from = e.expires_day && !expired ? addDays(e.expires_day, 1) : today;
    const expires = pkg.valid_days > 0 ? packageExpiry(from, pkg.valid_days) : null;
    ctx.db.run('UPDATE enrollments SET sessions = ?, expires_day = ?, package_id = ?, updated_at = ? WHERE id = ?', sessions, expires, pkg.id, ctx.now(), id);
    addCharge(ctx, actor, {
      studentId: e.student_id,
      enrollmentId: id,
      kind: 'session',
      sessions: pkg.sessions,
      amount: pkg.price,
      discount: i.discount,
      discountReason: i.discountReason,
      note: `${pkg.name} · ${c.code}`,
      day: today,
      refType: 'topup',
      refId: id,
    });
    event(ctx, actor, { enrollmentId: id, kind: 'topup', packageId: pkg.id, sessions: pkg.sessions, days: pkg.valid_days, before: e.expires_day, after: expires, clientKey: i.clientKey });
    if (c.kind === 'private' && c.status === 'open') {
      ctx.db.run('UPDATE classes SET total_sessions = total_sessions + ?, updated_at = ? WHERE id = ?', pkg.sessions, ctx.now(), c.id);
      if (JSON.parse(c.pattern_json).length) generateSessions(ctx, actor, c.id, { replace: false });
    }
    reconcileOverage(ctx, actor, id);
    ctx.audit(actor, 'enroll.topup', 'enrollment', id, i);
  });
  ctx.notify('students', 'fees', 'schedule');
  return getEnrollmentDto(ctx, id);
}

/** BR-M05: gia hạn hạn dùng gói — bắt buộc lý do; phí gia hạn (nếu có) thành khoản điều chỉnh. */
export function extendPackage(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof ExtendInput>): EnrollmentDto {
  requirePerm(actor, 'enroll.manage');
  ctx.db.tx(() => {
    const e = loadEnrollment(ctx, actor, id);
    if (e.status !== 'active' && e.status !== 'reserved') throw conflict('BAD_STATUS', 'Ghi danh đã kết thúc');
    if (!e.expires_day) throw conflict('NO_EXPIRY', 'Gói không có hạn dùng');
    const after = addDays(e.expires_day, i.days);
    ctx.db.run('UPDATE enrollments SET expires_day = ?, updated_at = ? WHERE id = ?', after, ctx.now(), id);
    if (i.fee > 0)
      addCharge(ctx, actor, { studentId: e.student_id, enrollmentId: id, kind: 'adjust', sessions: 0, amount: i.fee, discount: 0, discountReason: '', note: `Phí gia hạn gói: ${i.reason}`, day: shopDay(ctx) });
    event(ctx, actor, { enrollmentId: id, kind: 'extend', days: i.days, before: e.expires_day, after, reason: i.reason });
    reconcileOverage(ctx, actor, id);
    ctx.audit(actor, 'enroll.extend', 'enrollment', id, { ...i, before: e.expires_day, after });
  });
  ctx.notify('students', 'fees');
  return getEnrollmentDto(ctx, id);
}

export function packageEvents(ctx: AppContext, actor: Actor, id: string) {
  requirePerm(actor, 'student.view');
  loadEnrollment(ctx, actor, id);
  return ctx.db
    .all<Row>(
      `SELECT x.*, p.name AS package_name, u.full_name AS user_name FROM package_events x LEFT JOIN packages p ON p.id = x.package_id
       LEFT JOIN users u ON u.id = x.created_by WHERE x.enrollment_id = ? ORDER BY x.created_at`,
      id,
    )
    .map((r) => ({
      id: r.id as string,
      kind: r.kind as string,
      packageName: (r.package_name as string) ?? null,
      sessions: r.sessions as number,
      days: r.days as number,
      beforeExpires: r.before_expires as string | null,
      afterExpires: r.after_expires as string | null,
      reason: r.reason as string,
      by: (r.user_name as string) ?? null,
      at: r.created_at as number,
    }));
}
