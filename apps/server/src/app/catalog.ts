// SPDX-License-Identifier: GPL-3.0-or-later
// Danh mục: chi nhánh, phòng, khóa học, nhân sự / giáo viên (docs/02-dac-ta.md mục 2).
import type { z } from 'zod';
import type { BranchDto, BranchInput, CourseDto, CourseInput, GradeDto, GradeInput, PackageDto, PackageInput, RoomDto, RoomInput, StaffDto, StaffInput } from '@music/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { shopDay } from './shop.ts';
import { setSalary } from './payroll.ts';
import { assertBranch } from './scope.ts';

const b = (v: boolean) => (v ? 1 : 0);

// ---------- chi nhánh
const branchDto = (r: Row): BranchDto => ({ id: r.id, name: r.name, address: r.address, active: !!r.active });
export function listBranches(ctx: AppContext): BranchDto[] {
  return ctx.db.all<Row>('SELECT * FROM branches ORDER BY active DESC, created_at').map(branchDto);
}
export function saveBranch(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof BranchInput>): BranchDto {
  requirePerm(actor, 'catalog.manage');
  assertBranch(actor, id);
  const bid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      if (!ctx.db.run('UPDATE branches SET name=?, address=?, active=? WHERE id=?', i.name, i.address, b(i.active), id).changes) throw notFound('Chi nhánh');
    } else ctx.db.run('INSERT INTO branches(id, name, address, active, created_at) VALUES (?,?,?,?,?)', bid, i.name, i.address, b(i.active), ctx.now());
    ctx.audit(actor, id ? 'branch.update' : 'branch.create', 'branch', bid, i);
  });
  ctx.notify('catalog');
  return branchDto(ctx.db.get<Row>('SELECT * FROM branches WHERE id = ?', bid)!);
}

// ---------- phòng
const roomDto = (r: Row): RoomDto => ({ id: r.id, branchId: r.branch_id, branchName: r.branch_name ?? '', name: r.name, capacity: r.capacity, rentable: !!r.rentable, hourlyRate: r.hourly_rate, equipment: r.equipment, active: !!r.active });
export function listRooms(ctx: AppContext, actor: Actor): RoomDto[] {
  return ctx.db
    .all<Row>(
      `SELECT r.*, b.name AS branch_name FROM rooms r JOIN branches b ON b.id = r.branch_id
       WHERE (? IS NULL OR r.branch_id = ?) ORDER BY r.active DESC, b.created_at, r.name COLLATE NOCASE`,
      actor.branchId,
      actor.branchId,
    )
    .map(roomDto);
}
export function saveRoom(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof RoomInput>): RoomDto {
  requirePerm(actor, 'catalog.manage');
  assertBranch(actor, i.branchId);
  if (!ctx.db.get('SELECT 1 FROM branches WHERE id = ?', i.branchId)) throw notFound('Chi nhánh');
  const rid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const cur = ctx.db.get<Row>('SELECT * FROM rooms WHERE id = ?', id);
      if (!cur) throw notFound('Phòng');
      assertBranch(actor, cur.branch_id);
      ctx.db.run('UPDATE rooms SET branch_id=?, name=?, capacity=?, rentable=?, hourly_rate=?, equipment=?, active=? WHERE id=?', i.branchId, i.name, i.capacity, b(i.rentable), i.hourlyRate, i.equipment, b(i.active), id);
    } else
      ctx.db.run(
        'INSERT INTO rooms(id, branch_id, name, capacity, rentable, hourly_rate, equipment, active, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        rid,
        i.branchId,
        i.name,
        i.capacity,
        b(i.rentable),
        i.hourlyRate,
        i.equipment,
        b(i.active),
        ctx.now(),
      );
    ctx.audit(actor, id ? 'room.update' : 'room.create', 'room', rid, i);
  });
  ctx.notify('catalog');
  return roomDto(ctx.db.get<Row>('SELECT r.*, b.name AS branch_name FROM rooms r JOIN branches b ON b.id = r.branch_id WHERE r.id = ?', rid)!);
}

// ---------- khóa học
export const courseDto = (r: Row): CourseDto => ({
  id: r.id,
  code: r.code,
  name: r.name,
  level: r.level,
  instrument: r.instrument,
  totalSessions: r.total_sessions,
  sessionMinutes: r.session_minutes,
  feeMode: r.fee_mode,
  fee: r.fee,
  description: r.description,
  active: !!r.active,
});
export function listCourses(ctx: AppContext): CourseDto[] {
  return ctx.db.all<Row>('SELECT * FROM courses ORDER BY active DESC, name COLLATE NOCASE').map(courseDto);
}
export function saveCourse(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof CourseInput>): CourseDto {
  requirePerm(actor, 'catalog.manage');
  const now = ctx.now();
  const cid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const r = ctx.db.run(
        'UPDATE courses SET code=?, name=?, level=?, instrument=?, total_sessions=?, session_minutes=?, fee_mode=?, fee=?, description=?, active=?, updated_at=? WHERE id=?',
        i.code,
        i.name,
        i.level,
        i.instrument,
        i.totalSessions,
        i.sessionMinutes,
        i.feeMode,
        i.fee,
        i.description,
        b(i.active),
        now,
        id,
      );
      if (!r.changes) throw notFound('Khóa học');
    } else
      ctx.db.run(
        'INSERT INTO courses(id, code, name, level, instrument, total_sessions, session_minutes, fee_mode, fee, description, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        cid,
        i.code,
        i.name,
        i.level,
        i.instrument,
        i.totalSessions,
        i.sessionMinutes,
        i.feeMode,
        i.fee,
        i.description,
        b(i.active),
        now,
        now,
      );
    ctx.audit(actor, id ? 'course.update' : 'course.create', 'course', cid, i);
  });
  ctx.notify('catalog');
  return courseDto(ctx.db.get<Row>('SELECT * FROM courses WHERE id = ?', cid)!);
}

// ---------- nhân sự
export const staffDto = (r: Row): StaffDto => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  userId: r.user_id,
  isTeacher: !!r.is_teacher,
  payKind: r.pay_kind,
  payRate: r.pay_rate,
  gradeId: r.grade_id ?? null,
  gradeName: r.grade_name ?? null,
  instruments: r.instruments,
  sort: r.sort,
  active: !!r.active,
});
/** Ai đăng nhập cũng xem được danh sách (để chọn giáo viên); đơn giá dạy chỉ người quản lý danh mục / tiền công thấy. */
export function listStaff(ctx: AppContext, actor: Actor): StaffDto[] {
  const full = ['owner', 'manager'].includes(actor.role);
  return ctx.db
    .all<Row>('SELECT s.*, g.name AS grade_name FROM staff s LEFT JOIN teacher_grades g ON g.id = s.grade_id ORDER BY s.active DESC, s.sort, s.name COLLATE NOCASE')
    .map(staffDto)
    .map((s) => (full ? s : { ...s, payRate: 0 }));
}
export function saveStaff(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof StaffInput>): StaffDto {
  requirePerm(actor, 'catalog.manage');
  if (i.userId) {
    if (!ctx.db.get('SELECT 1 FROM users WHERE id = ?', i.userId)) throw badRequest('Tài khoản không tồn tại');
    if (ctx.db.get('SELECT 1 FROM staff WHERE user_id = ? AND id <> ?', i.userId, id ?? '')) throw badRequest('Tài khoản này đã gắn với nhân sự khác');
  }
  if (i.gradeId && !ctx.db.get('SELECT 1 FROM teacher_grades WHERE id = ?', i.gradeId)) throw notFound('Cấp giáo viên');
  const now = ctx.now();
  const sid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const cur = ctx.db.get<Row>('SELECT * FROM staff WHERE id = ?', id);
      if (!cur) throw notFound('Nhân sự');
      ctx.db.run(
        'UPDATE staff SET name=?, phone=?, user_id=?, is_teacher=?, pay_kind=?, pay_rate=?, grade_id=?, instruments=?, sort=?, active=?, updated_at=? WHERE id=?',
        i.name,
        i.phone,
        i.userId,
        b(i.isTeacher),
        i.payKind,
        i.payRate,
        i.gradeId,
        i.instruments,
        i.sort,
        b(i.active),
        now,
        id,
      );
      // Cho nghỉ việc: thôi tính lương cứng từ hôm nay
      if (!i.active && cur.active) setSalary(ctx, actor, id, shopDay(ctx), 0);
    } else
      ctx.db.run(
        'INSERT INTO staff(id, name, phone, user_id, is_teacher, pay_kind, pay_rate, grade_id, instruments, sort, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        sid,
        i.name,
        i.phone,
        i.userId,
        b(i.isTeacher),
        i.payKind,
        i.payRate,
        i.gradeId,
        i.instruments,
        i.sort,
        b(i.active),
        now,
        now,
      );
    ctx.audit(actor, id ? 'staff.update' : 'staff.create', 'staff', sid, i);
  });
  ctx.notify('catalog');
  return staffDto(ctx.db.get<Row>('SELECT s.*, g.name AS grade_name FROM staff s LEFT JOIN teacher_grades g ON g.id = s.grade_id WHERE s.id = ?', sid)!);
}

// ---------- gói buổi (BR-M01)
const PKG_SQL = 'SELECT p.*, c.name AS course_name, c.instrument, c.session_minutes FROM packages p JOIN courses c ON c.id = p.course_id';
export const packageDto = (r: Row): PackageDto => ({
  id: r.id,
  courseId: r.course_id,
  courseName: r.course_name,
  instrument: r.instrument,
  sessionMinutes: r.session_minutes,
  name: r.name,
  sessions: r.sessions,
  validDays: r.valid_days,
  price: r.price,
  active: !!r.active,
});
export function listPackages(ctx: AppContext): PackageDto[] {
  return ctx.db.all<Row>(`${PKG_SQL} ORDER BY p.active DESC, c.name COLLATE NOCASE, p.sessions`).map(packageDto);
}
export const getPackageRow = (ctx: AppContext, id: string): Row => {
  const p = ctx.db.get<Row>(`${PKG_SQL} WHERE p.id = ?`, id);
  if (!p) throw notFound('Gói buổi');
  return p;
};
export function savePackage(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof PackageInput>): PackageDto {
  requirePerm(actor, 'catalog.manage');
  if (!ctx.db.get('SELECT 1 FROM courses WHERE id = ?', i.courseId)) throw notFound('Khóa học');
  const now = ctx.now();
  const pid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      // Đổi giá gói không đổi ghi danh đã bán (giá đã chốt vào khoản phải thu)
      if (!ctx.db.run('UPDATE packages SET course_id=?, name=?, sessions=?, valid_days=?, price=?, active=?, updated_at=? WHERE id=?', i.courseId, i.name, i.sessions, i.validDays, i.price, b(i.active), now, id).changes)
        throw notFound('Gói buổi');
    } else
      ctx.db.run(
        'INSERT INTO packages(id, course_id, name, sessions, valid_days, price, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
        pid,
        i.courseId,
        i.name,
        i.sessions,
        i.validDays,
        i.price,
        b(i.active),
        now,
        now,
      );
    ctx.audit(actor, id ? 'package.update' : 'package.create', 'package', pid, i);
  });
  ctx.notify('catalog');
  return packageDto(getPackageRow(ctx, pid));
}

// ---------- cấp giáo viên (BR-M10)
const gradeDto = (r: Row): GradeDto => ({ id: r.id, name: r.name, rate: r.rate, sort: r.sort, active: !!r.active, teachers: r.teachers ?? 0 });
export function listGrades(ctx: AppContext, actor: Actor): GradeDto[] {
  const full = ['owner', 'manager'].includes(actor.role);
  return ctx.db
    .all<Row>('SELECT g.*, (SELECT COUNT(*) FROM staff s WHERE s.grade_id = g.id AND s.active = 1) AS teachers FROM teacher_grades g ORDER BY g.active DESC, g.sort, g.name')
    .map(gradeDto)
    .map((g) => (full ? g : { ...g, rate: 0 }));
}
export function saveGrade(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof GradeInput>): GradeDto {
  requirePerm(actor, 'catalog.manage');
  const gid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      if (!ctx.db.run('UPDATE teacher_grades SET name=?, rate=?, sort=?, active=? WHERE id=?', i.name, i.rate, i.sort, b(i.active), id).changes) throw notFound('Cấp giáo viên');
    } else ctx.db.run('INSERT INTO teacher_grades(id, name, rate, sort, active, created_at) VALUES (?,?,?,?,?,?)', gid, i.name, i.rate, i.sort, b(i.active), ctx.now());
    ctx.audit(actor, id ? 'grade.update' : 'grade.create', 'grade', gid, i);
  });
  ctx.notify('catalog');
  return gradeDto(ctx.db.get<Row>('SELECT g.*, 0 AS teachers FROM teacher_grades g WHERE g.id = ?', gid)!);
}
