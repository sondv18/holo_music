// SPDX-License-Identifier: GPL-3.0-or-later
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { z } from 'zod';
import {
  AdjustInput,
  AttendanceInput,
  BranchInput,
  buildVietQr,
  CashCountInput,
  CashEntryInput,
  ChangePasswordInput,
  ClassCancelInput,
  ClassInput,
  CourseInput,
  DayStr,
  EnrollInput,
  GenerateInput,
  LoginInput,
  MakeupInput,
  MonthlyInput,
  PayrollItemInput,
  PeriodInput,
  permissionsOf,
  PolicySchema,
  ReceiptInput,
  RefundInput,
  ReopenInput,
  ReserveInput,
  ResumeInput,
  RoomInput,
  SessionAddInput,
  SessionCancelInput,
  SessionEditInput,
  SetupInput,
  ShopInput,
  StaffInput,
  StaffSalaryInput,
  StudentInput,
  TestInput,
  TransferInput,
  UserInput,
  VoidInput,
  WithdrawInput,
  ExamInput,
  ExtendInput,
  GradeInput,
  InstrumentInput,
  MakeupSessionInput,
  NoticeInput,
  PackageEnrollInput,
  PackageInput,
  PrivateLessonInput,
  RentalInput,
  ReturnInput,
  RoomBookingInput,
  RoomCancelInput,
  RoomPayInput,
  SaleInput,
  TopUpInput,
  type MeDto,
} from '@music/shared';
import type { Actor, AppContext } from '../core/context.ts';
import { forbidden, unauthorized } from '../core/errors.ts';
import * as auth from '../app/auth.ts';
import { resetTopPassword, topAccounts } from '../app/recovery.ts';
import * as users from '../app/users.ts';
import * as shop from '../app/shop.ts';
import * as catalog from '../app/catalog.ts';
import * as policy from '../app/policy.ts';
import * as schedule from '../app/schedule.ts';
import * as attendance from '../app/attendance.ts';
import * as students from '../app/students.ts';
import * as enrollments from '../app/enrollments.ts';
import * as fees from '../app/fees.ts';
import * as audit from '../app/audit.ts';
import * as cash from '../app/cash.ts';
import * as payroll from '../app/payroll.ts';
import * as reports from '../app/reports.ts';
import * as ordersExcel from '../app/ordersExcel.ts';
import * as packages from '../app/packages.ts';
import * as practice from '../app/practice.ts';
import * as instruments from '../app/instruments.ts';
import { checkForUpdate } from '../app/updateCheck.ts';
import { EXIT_INSTALL_UPDATE, prepareInstall, startUpdate, updateState } from '../app/selfUpdate.ts';
import { reqLang, SESSION_COOKIE } from './app.ts';
import { backupOptions, createBackup, listBackups } from '../core/backup.ts';
import { requirePerm } from '../app/perm.ts';

const actorOf = (req: FastifyRequest): Actor => {
  if (!req.actor) throw unauthorized();
  return req.actor;
};
const Id = z.object({ id: z.string().min(1).max(64) });
const Day = z.object({ day: DayStr.optional() });

export async function registerRoutes(app: FastifyInstance, ctx: AppContext): Promise<void> {
  /** Đóng máy chủ sau khi trả lời xong; launcher đọc mã thoát để biết việc tiếp theo. */
  const exitSoon = (code: number) => {
    if (ctx.opts.exit) return ctx.opts.exit(code);
    setTimeout(() => {
      app.close().finally(() => {
        ctx.db.close();
        process.exit(code);
      });
    }, 100);
  };
  /** Máy khác trong mạng LAN không được đóng phần mềm và mở bộ cài trên máy này. */
  const onThisPc = (req: FastifyRequest) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip);
  const ownerHere = (req: FastifyRequest) => {
    if (actorOf(req).role !== 'owner') throw forbidden();
    if (!onThisPc(req)) throw forbidden('Chỉ cập nhật được trên chính máy cài phần mềm');
  };
  const P = '/api/v1';

  // ---------- hệ thống / xác thực
  app.get(`${P}/health`, async () => ({ ok: true, version: ctx.opts.version }));

  // ---------- launcher bản Windows (xác thực bằng token trong file cục bộ, xem app.ts)
  app.post(`${P}/launcher/backup`, async () => {
    if (!auth.isSetupDone(ctx)) return { ok: false };
    return { ok: true, file: path.basename(createBackup(ctx.db, backupOptions(ctx.opts.dataDir), 'thu-cong')) };
  });
  // Đặt lại mật khẩu khi chủ quên (biểu tượng cạnh đồng hồ). Danh sách dạng văn bản: mỗi dòng tên đăng nhập<TAB>họ tên.
  app.get(`${P}/launcher/accounts`, async (_req, reply) => {
    const list = auth.isSetupDone(ctx) ? topAccounts(ctx) : [];
    return reply.type('text/plain; charset=utf-8').send(list.map((a) => `${a.username}\t${a.fullName.replace(/\s+/g, ' ')}\n`).join(''));
  });
  app.post(`${P}/launcher/reset-password`, async (req) => {
    const b = (req.body ?? {}) as { username?: unknown; password?: unknown };
    resetTopPassword(ctx, String(b.username ?? ''), String(b.password ?? ''), 'launcher');
    return { ok: true };
  });
  app.post(`${P}/launcher/shutdown`, async (_req, reply) => {
    if (auth.isSetupDone(ctx)) {
      try {
        createBackup(ctx.db, backupOptions(ctx.opts.dataDir), 'thoat');
      } catch (e) {
        app.log.error(e);
      }
    }
    reply.send({ ok: true });
    exitSoon(0);
    return reply;
  });
  // Mở trang hiện tại trong trình duyệt mặc định (Chrome, Edge…) của máy đang chạy máy chủ.
  // Chỉ bản chạy trên máy, và chỉ khi yêu cầu đến từ chính máy đó (không cho máy khác trong LAN mở trình duyệt ở đây).
  // Có bản phát hành mới hơn không (chỉ báo, không tự tải).
  // Cập nhật ngay (bản cài Windows): tải, sao lưu, rồi thoát để launcher mở bộ cài
  app.post(`${P}/system/update/start`, async (req) => {
    ownerHere(req);
    return startUpdate(ctx);
  });
  app.get(`${P}/system/update/status`, async (req) => {
    ownerHere(req);
    return updateState(ctx);
  });
  app.post(`${P}/system/update/install`, async (req, reply) => {
    ownerHere(req);
    const r = await prepareInstall(ctx, actorOf(req));
    reply.send({ ok: true, ...r });
    exitSoon(EXIT_INSTALL_UPDATE);
    return reply;
  });
  app.get(`${P}/system/update-check`, async (req) => {
    actorOf(req);
    const u = await checkForUpdate(ctx);
    return onThisPc(req) ? u : { ...u, canInstall: false };
  });
  app.post(`${P}/system/open-browser`, async (req) => {
    if (ctx.isServer) throw forbidden('Chức năng này chỉ dùng khi chạy trên một máy');
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip)) throw forbidden('Chỉ mở được trình duyệt trên chính máy chạy HOLO Music');
    const b = z.object({ path: z.string().max(500).regex(/^\/[\w\-/?=&.%]*$/) }).parse(req.body);
    // Host đã được kiểm tra ở app.ts (chỉ localhost khi chạy trên máy)
    const url = `http://${req.headers.host ?? '127.0.0.1'}${b.path}`;
    if (process.env.MU_NO_OPEN !== '1') {
      // Không đi qua cmd: dấu & trong địa chỉ sẽ bị cmd hiểu thành tách lệnh
      if (process.platform === 'win32') spawn('rundll32', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
    return { ok: true, url };
  });
  app.get(`${P}/setup/status`, async () => ({
    setup: auth.isSetupDone(ctx),
    mode: ctx.isServer ? 'server' : 'desktop',
    needsToken: !!ctx.opts.server?.setupToken,
    version: ctx.opts.version,
  }));
  app.post(`${P}/setup`, async (req) => {
    auth.setup(ctx, SetupInput.parse(req.body));
    return { ok: true };
  });
  app.post(`${P}/auth/login`, async (req, reply) => {
    const r = auth.login(ctx, LoginInput.parse(req.body), req.ip, String(req.headers['user-agent'] ?? ''));
    reply.setCookie(SESSION_COOKIE, r.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: !!ctx.opts.server?.secureCookie,
      maxAge: 30 * 24 * 3600,
    });
    return r.me;
  });
  app.post(`${P}/auth/logout`, async (req, reply) => {
    auth.logout(ctx, actorOf(req));
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });
  app.get(`${P}/auth/me`, async (req) => {
    const a = actorOf(req);
    const me: MeDto = { id: a.userId, username: a.username, fullName: a.fullName, role: a.role, permissions: permissionsOf(a.role), csrfToken: req.csrf ?? '', branchId: a.branchId, staffId: a.staffId };
    return me;
  });
  app.post(`${P}/auth/password`, async (req) => {
    auth.changePassword(ctx, actorOf(req), ChangePasswordInput.parse(req.body));
    return { ok: true };
  });

  // ---------- thông tin trung tâm, chính sách
  app.get(`${P}/shop`, async (req) => {
    actorOf(req);
    return shop.getShop(ctx);
  });
  app.put(`${P}/shop`, async (req) => shop.saveShop(ctx, actorOf(req), ShopInput.parse(req.body)));
  app.get(`${P}/policy`, async (req) => {
    actorOf(req);
    return policy.getPolicy(ctx);
  });
  app.put(`${P}/policy`, async (req) => policy.savePolicy(ctx, actorOf(req), PolicySchema.parse(req.body)));
  app.get(`${P}/today`, async (req) => {
    actorOf(req);
    return { day: shop.shopDay(ctx), now: ctx.now() };
  });

  // ---------- tài khoản
  app.get(`${P}/users`, async (req) => users.listUsers(ctx, actorOf(req)));
  app.post(`${P}/users`, async (req) => users.saveUser(ctx, actorOf(req), null, UserInput.parse(req.body)));
  app.put(`${P}/users/:id`, async (req) => users.saveUser(ctx, actorOf(req), Id.parse(req.params).id, UserInput.parse(req.body)));

  // ---------- danh mục
  app.get(`${P}/branches`, async (req) => {
    actorOf(req);
    return catalog.listBranches(ctx);
  });
  app.post(`${P}/branches`, async (req) => catalog.saveBranch(ctx, actorOf(req), null, BranchInput.parse(req.body)));
  app.put(`${P}/branches/:id`, async (req) => catalog.saveBranch(ctx, actorOf(req), Id.parse(req.params).id, BranchInput.parse(req.body)));
  app.get(`${P}/rooms`, async (req) => catalog.listRooms(ctx, actorOf(req)));
  app.post(`${P}/rooms`, async (req) => catalog.saveRoom(ctx, actorOf(req), null, RoomInput.parse(req.body)));
  app.put(`${P}/rooms/:id`, async (req) => catalog.saveRoom(ctx, actorOf(req), Id.parse(req.params).id, RoomInput.parse(req.body)));
  app.get(`${P}/courses`, async (req) => {
    actorOf(req);
    return catalog.listCourses(ctx);
  });
  app.post(`${P}/courses`, async (req) => catalog.saveCourse(ctx, actorOf(req), null, CourseInput.parse(req.body)));
  app.put(`${P}/courses/:id`, async (req) => catalog.saveCourse(ctx, actorOf(req), Id.parse(req.params).id, CourseInput.parse(req.body)));
  app.get(`${P}/staff`, async (req) => catalog.listStaff(ctx, actorOf(req)));
  app.post(`${P}/staff`, async (req) => catalog.saveStaff(ctx, actorOf(req), null, StaffInput.parse(req.body)));
  app.put(`${P}/staff/:id`, async (req) => catalog.saveStaff(ctx, actorOf(req), Id.parse(req.params).id, StaffInput.parse(req.body)));
  app.get(`${P}/packages`, async () => catalog.listPackages(ctx));
  app.post(`${P}/packages`, async (req) => catalog.savePackage(ctx, actorOf(req), null, PackageInput.parse(req.body)));
  app.put(`${P}/packages/:id`, async (req) => catalog.savePackage(ctx, actorOf(req), Id.parse(req.params).id, PackageInput.parse(req.body)));
  app.get(`${P}/grades`, async (req) => catalog.listGrades(ctx, actorOf(req)));
  app.post(`${P}/grades`, async (req) => catalog.saveGrade(ctx, actorOf(req), null, GradeInput.parse(req.body)));
  app.put(`${P}/grades/:id`, async (req) => catalog.saveGrade(ctx, actorOf(req), Id.parse(req.params).id, GradeInput.parse(req.body)));

  // ---------- lớp & lịch học
  const ClassQ = z.object({ status: z.string().max(20).optional(), courseId: z.string().max(64).optional() });
  app.get(`${P}/classes`, async (req) => schedule.listClasses(ctx, actorOf(req), ClassQ.parse(req.query)));
  app.get(`${P}/classes/:id`, async (req) => {
    const a = actorOf(req);
    const id = Id.parse(req.params).id;
    schedule.loadClass(ctx, a, id);
    const all = schedule.listClasses(ctx, a, {}).some((c) => c.id === id);
    if (!all) throw forbidden();
    return { class: schedule.getClassDto(ctx, id) };
  });
  app.post(`${P}/classes`, async (req) => schedule.saveClass(ctx, actorOf(req), null, ClassInput.parse(req.body)));
  app.put(`${P}/classes/:id`, async (req) => schedule.saveClass(ctx, actorOf(req), Id.parse(req.params).id, ClassInput.parse(req.body)));
  app.post(`${P}/classes/:id/generate`, async (req) => schedule.generateSessions(ctx, actorOf(req), Id.parse(req.params).id, GenerateInput.parse(req.body ?? {})));
  app.post(`${P}/classes/:id/cancel`, async (req) => schedule.cancelClass(ctx, actorOf(req), Id.parse(req.params).id, ClassCancelInput.parse(req.body)));
  app.post(`${P}/classes/:id/sessions`, async (req) => schedule.addSession(ctx, actorOf(req), Id.parse(req.params).id, SessionAddInput.parse(req.body)));
  const SessQ = z.object({
    from: DayStr,
    to: DayStr,
    classId: z.string().max(64).optional(),
    teacherId: z.string().max(64).optional(),
    roomId: z.string().max(64).optional(),
    cancelled: z.enum(['0', '1']).optional(),
  });
  app.get(`${P}/sessions`, async (req) => {
    const q = SessQ.parse(req.query);
    return schedule.listSessions(ctx, actorOf(req), { ...q, includeCancelled: q.cancelled === '1' });
  });
  app.get(`${P}/sessions/:id`, async (req) => attendance.sessionDetail(ctx, actorOf(req), Id.parse(req.params).id));
  app.put(`${P}/sessions/:id`, async (req) => schedule.editSession(ctx, actorOf(req), Id.parse(req.params).id, SessionEditInput.parse(req.body)));
  app.post(`${P}/sessions/:id/cancel`, async (req) => schedule.cancelSession(ctx, actorOf(req), Id.parse(req.params).id, SessionCancelInput.parse(req.body)));
  app.put(`${P}/sessions/:id/attendance`, async (req) => attendance.markAttendance(ctx, actorOf(req), Id.parse(req.params).id, AttendanceInput.parse(req.body)));
  app.post(`${P}/sessions/:id/notice`, async (req) => attendance.notice(ctx, actorOf(req), Id.parse(req.params).id, NoticeInput.parse(req.body)));
  app.post(`${P}/attendance/:id/makeup-session`, async (req) => attendance.makeupSession(ctx, actorOf(req), Id.parse(req.params).id, MakeupSessionInput.parse(req.body)));
  app.get(`${P}/sessions/:id/makeup-candidates`, async (req) => attendance.makeupCandidates(ctx, actorOf(req), Id.parse(req.params).id));
  app.post(`${P}/sessions/:id/makeup`, async (req) => attendance.addMakeup(ctx, actorOf(req), Id.parse(req.params).id, MakeupInput.parse(req.body)));
  app.delete(`${P}/sessions/:id/makeup/:aid`, async (req) => {
    const p = z.object({ id: z.string().max(64), aid: z.string().max(64) }).parse(req.params);
    return attendance.removeMakeup(ctx, actorOf(req), p.id, p.aid);
  });

  // ---------- học viên, ghi danh
  const StudentQ = z.object({ q: z.string().max(80).default(''), status: z.string().max(20).optional() });
  app.get(`${P}/students`, async (req) => students.listStudents(ctx, actorOf(req), StudentQ.parse(req.query)));
  app.get(`${P}/students/:id`, async (req) => students.studentDetail(ctx, actorOf(req), Id.parse(req.params).id));
  app.post(`${P}/students`, async (req) => students.saveStudent(ctx, actorOf(req), null, StudentInput.parse(req.body)));
  app.put(`${P}/students/:id`, async (req) => students.saveStudent(ctx, actorOf(req), Id.parse(req.params).id, StudentInput.parse(req.body)));
  app.post(`${P}/students/:id/tests`, async (req) => students.addTest(ctx, actorOf(req), Id.parse(req.params).id, TestInput.parse(req.body)));
  app.post(`${P}/students/:id/exams`, async (req) => students.addExam(ctx, actorOf(req), Id.parse(req.params).id, ExamInput.parse(req.body)));
  app.delete(`${P}/exams/:id`, async (req) => {
    students.deleteExam(ctx, actorOf(req), Id.parse(req.params).id);
    return { ok: true };
  });
  app.delete(`${P}/tests/:id`, async (req) => {
    students.deleteTest(ctx, actorOf(req), Id.parse(req.params).id);
    return { ok: true };
  });
  const EnrQ = z.object({ classId: z.string().max(64).optional(), studentId: z.string().max(64).optional() });
  app.get(`${P}/enrollments`, async (req) => enrollments.listEnrollments(ctx, actorOf(req), EnrQ.parse(req.query)));
  app.post(`${P}/enrollments`, async (req) => enrollments.enroll(ctx, actorOf(req), EnrollInput.parse(req.body)));
  app.post(`${P}/enrollments/package`, async (req) => packages.enrollPackage(ctx, actorOf(req), PackageEnrollInput.parse(req.body)));
  app.post(`${P}/private-lessons`, async (req) => packages.createPrivateLesson(ctx, actorOf(req), PrivateLessonInput.parse(req.body)));
  app.post(`${P}/enrollments/:id/topup`, async (req) => packages.topUp(ctx, actorOf(req), Id.parse(req.params).id, TopUpInput.parse(req.body)));
  app.post(`${P}/enrollments/:id/extend`, async (req) => packages.extendPackage(ctx, actorOf(req), Id.parse(req.params).id, ExtendInput.parse(req.body)));
  app.get(`${P}/enrollments/:id/package-events`, async (req) => packages.packageEvents(ctx, actorOf(req), Id.parse(req.params).id));

  // ---------- phòng tập cho thuê
  const RoomQ = z.object({ from: DayStr, to: DayStr, roomId: z.string().max(64).optional() });
  app.get(`${P}/room-bookings`, async (req) => practice.listBookings(ctx, actorOf(req), RoomQ.parse(req.query)));
  app.get(`${P}/room-day`, async (req) => practice.roomDay(ctx, actorOf(req), z.object({ day: DayStr }).parse(req.query).day));
  app.post(`${P}/room-bookings`, async (req) => practice.createBooking(ctx, actorOf(req), RoomBookingInput.parse(req.body)));
  app.post(`${P}/room-bookings/:id/pay`, async (req) => practice.payBooking(ctx, actorOf(req), Id.parse(req.params).id, RoomPayInput.parse(req.body ?? {})));
  app.post(`${P}/room-bookings/:id/cancel`, async (req) => practice.cancelBooking(ctx, actorOf(req), Id.parse(req.params).id, RoomCancelInput.parse(req.body)));
  app.post(`${P}/room-bookings/:id/no-show`, async (req) => practice.noShowBooking(ctx, actorOf(req), Id.parse(req.params).id));

  // ---------- nhạc cụ
  app.get(`${P}/instruments`, async (req) => instruments.listInstruments(ctx, actorOf(req)));
  app.post(`${P}/instruments`, async (req) => instruments.saveInstrument(ctx, actorOf(req), null, InstrumentInput.parse(req.body)));
  app.put(`${P}/instruments/:id`, async (req) => instruments.saveInstrument(ctx, actorOf(req), Id.parse(req.params).id, InstrumentInput.parse(req.body)));
  app.post(`${P}/instruments/sell`, async (req) => instruments.sellInstrument(ctx, actorOf(req), SaleInput.parse(req.body)));
  const RentQ = z.object({ status: z.enum(['open', 'returned']).optional(), studentId: z.string().max(64).optional() });
  app.get(`${P}/rentals`, async (req) => instruments.listRentals(ctx, actorOf(req), RentQ.parse(req.query)));
  app.post(`${P}/rentals`, async (req) => instruments.rentInstrument(ctx, actorOf(req), RentalInput.parse(req.body)));
  app.post(`${P}/rentals/:id/return`, async (req) => instruments.returnInstrument(ctx, actorOf(req), Id.parse(req.params).id, ReturnInput.parse(req.body)));
  app.post(`${P}/enrollments/:id/reserve`, async (req) => enrollments.reserve(ctx, actorOf(req), Id.parse(req.params).id, ReserveInput.parse(req.body)));
  app.post(`${P}/enrollments/:id/resume`, async (req) => enrollments.resume(ctx, actorOf(req), Id.parse(req.params).id, ResumeInput.parse(req.body ?? {})));
  app.post(`${P}/enrollments/:id/transfer`, async (req) => enrollments.transfer(ctx, actorOf(req), Id.parse(req.params).id, TransferInput.parse(req.body)));
  app.post(`${P}/enrollments/:id/withdraw`, async (req) => enrollments.withdraw(ctx, actorOf(req), Id.parse(req.params).id, WithdrawInput.parse(req.body)));

  // ---------- học phí
  app.get(`${P}/fees/debts`, async (req) => fees.listDebts(ctx, actorOf(req), z.object({ q: z.string().max(80).default(''), all: z.enum(['0', '1']).optional() }).transform((v) => ({ q: v.q, all: v.all === '1' })).parse(req.query)));
  app.post(`${P}/fees/monthly`, async (req) => fees.generateMonthly(ctx, actorOf(req), MonthlyInput.parse(req.body)));
  app.post(`${P}/fees/adjust`, async (req) => fees.adjust(ctx, actorOf(req), AdjustInput.parse(req.body)));
  app.post(`${P}/fees/charges/:id/void`, async (req) => fees.voidCharge(ctx, actorOf(req), Id.parse(req.params).id, VoidInput.parse(req.body)));
  app.get(`${P}/fees/payments`, async (req) => {
    const r = PeriodInput.parse(req.query);
    return fees.listPayments(ctx, actorOf(req), r.from, r.to);
  });
  app.get(`${P}/fees/payments/:id`, async (req) => fees.readPayment(ctx, actorOf(req), Id.parse(req.params).id));
  app.post(`${P}/fees/receipts`, async (req) => fees.createReceipt(ctx, actorOf(req), ReceiptInput.parse(req.body)));
  app.post(`${P}/fees/refunds`, async (req) => fees.createRefund(ctx, actorOf(req), RefundInput.parse(req.body)));
  app.post(`${P}/fees/payments/:id/void`, async (req) => fees.voidPayment(ctx, actorOf(req), Id.parse(req.params).id, VoidInput.parse(req.body)));
  // Mã VietQR cho phụ huynh chuyển khoản đúng số tiền (tạo ngay trên máy, không cần mạng)
  app.get(`${P}/vietqr`, async (req) => {
    actorOf(req);
    const q = z.object({ amount: z.coerce.number().int().min(0).max(10_000_000_000), content: z.string().max(25).regex(/^[A-Za-z0-9 ]*$/).default('Hoc phi') }).parse(req.query);
    const s = shop.getShop(ctx);
    if (!s.bankBin || !s.bankAccountNo) return { payload: null };
    return { payload: buildVietQr({ bankBin: s.bankBin, accountNo: s.bankAccountNo, amountMinor: q.amount, content: q.content }), accountNo: s.bankAccountNo, accountName: s.bankAccountName };
  });

  // ---------- nhật ký, sao lưu
  app.get(`${P}/audit`, async (req) => {
    const q = z.object({ from: DayStr, to: DayStr, action: z.string().max(60).optional(), q: z.string().max(80).optional() }).parse(req.query);
    const fromMs = Date.parse(`${q.from}T00:00:00Z`) - 14 * 3600_000;
    const toMs = Date.parse(`${q.to}T00:00:00Z`) + 38 * 3600_000;
    return audit.listAudit(ctx, actorOf(req), { fromMs, toMs, action: q.action, q: q.q });
  });
  app.get(`${P}/backups`, async (req) => {
    requirePerm(actorOf(req), 'settings.manage');
    return { list: listBackups(backupOptions(ctx.opts.dataDir)).slice(0, 50), lastAt: Number(ctx.getMeta('last_backup_at') ?? 0) || null };
  });
  app.post(`${P}/backups`, async (req) => {
    const a = actorOf(req);
    requirePerm(a, 'settings.manage');
    const f = createBackup(ctx.db, backupOptions(ctx.opts.dataDir), 'thu-cong');
    ctx.audit(a, 'backup.create', 'backup', path.basename(f));
    return { ok: true, file: path.basename(f) };
  });
  // Excel đơn hàng hằng ngày (phiếu thu học phí trong ngày), cất cạnh bản sao lưu
  app.get(`${P}/backups/orders-excel`, async (req) => {
    requirePerm(actorOf(req), 'settings.manage');
    return { enabled: ordersExcel.ordersExcelEnabled(ctx), keep: ordersExcel.ORDERS_EXCEL_KEEP, items: ordersExcel.listOrdersExcel(ctx) };
  });
  app.put(`${P}/backups/orders-excel`, async (req) => {
    const a = actorOf(req);
    requirePerm(a, 'settings.manage');
    const b = z.object({ enabled: z.boolean() }).parse(req.body);
    ordersExcel.setOrdersExcelEnabled(ctx, b.enabled);
    ctx.audit(a, 'backup.orders_excel', 'setting', 'backupOrdersExcel', { enabled: b.enabled });
    return { enabled: b.enabled };
  });
  app.get(`${P}/backups/orders-excel/:name/download`, async (req, reply) => {
    requirePerm(actorOf(req), 'settings.manage');
    const name = z.object({ name: z.string().max(80) }).parse(req.params).name;
    return reply
      .header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`)
      .send(ordersExcel.readOrdersExcel(ctx, name));
  });

  // ---------- thu chi, sổ quỹ, kiểm két
  app.get(`${P}/cash`, async (req) => cash.cashBook(ctx, actorOf(req), Day.parse(req.query).day ?? shop.shopDay(ctx)));
  app.post(`${P}/cash/entries`, async (req) => cash.addEntry(ctx, actorOf(req), CashEntryInput.parse(req.body)));
  app.delete(`${P}/cash/entries/:id`, async (req) => {
    cash.deleteEntry(ctx, actorOf(req), Id.parse(req.params).id);
    return { ok: true };
  });
  app.post(`${P}/cash/count`, async (req) => cash.countCash(ctx, actorOf(req), CashCountInput.parse(req.body)));

  // ---------- tiền công
  const Range = (q: unknown) => PeriodInput.parse(q);
  app.get(`${P}/payroll`, async (req) => {
    const r = Range(req.query);
    return payroll.payroll(ctx, actorOf(req), r.from, r.to);
  });
  app.post(`${P}/payroll/items`, async (req) => payroll.addItem(ctx, actorOf(req), PayrollItemInput.parse(req.body)));
  app.delete(`${P}/payroll/items/:id`, async (req) => {
    payroll.deleteItem(ctx, actorOf(req), Id.parse(req.params).id);
    return { ok: true };
  });
  app.get(`${P}/payroll/periods`, async (req) => payroll.listPeriods(ctx, actorOf(req)));
  app.post(`${P}/payroll/periods`, async (req) => {
    const r = Range(req.body);
    return payroll.closePeriod(ctx, actorOf(req), r.from, r.to);
  });
  app.post(`${P}/payroll/periods/:id/reopen`, async (req) => payroll.reopenPeriod(ctx, actorOf(req), Id.parse(req.params).id, ReopenInput.parse(req.body)));
  app.get(`${P}/staff-salaries`, async (req) => payroll.currentSalaries(ctx, actorOf(req)));
  app.get(`${P}/staff/:id/salary`, async (req) => payroll.getSalary(ctx, actorOf(req), Id.parse(req.params).id));
  app.put(`${P}/staff/:id/salary`, async (req) => payroll.saveSalary(ctx, actorOf(req), Id.parse(req.params).id, StaffSalaryInput.parse(req.body)));

  // ---------- báo cáo, xuất Excel
  const xlsx = (reply: FastifyReply, name: string, buf: Buffer) =>
    reply
      .header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`)
      .send(buf);
  app.get(`${P}/reports`, async (req) => {
    const r = Range(req.query);
    return reports.report(ctx, actorOf(req), r.from, r.to);
  });
  app.get(`${P}/reports/export`, async (req, reply) => {
    const r = Range(req.query);
    return xlsx(reply, `bao-cao_${r.from}_${r.to}.xlsx`, await reports.reportXlsx(ctx, actorOf(req), r.from, r.to, reqLang(req)));
  });
  app.get(`${P}/payroll/export`, async (req, reply) => {
    const r = Range(req.query);
    return xlsx(reply, `tien-cong_${r.from}_${r.to}.xlsx`, await reports.payrollXlsx(ctx, actorOf(req), r.from, r.to, reqLang(req)));
  });
  app.get(`${P}/students/export`, async (req, reply) => xlsx(reply, 'hoc-vien.xlsx', await reports.studentsXlsx(ctx, actorOf(req), reqLang(req))));
  app.get(`${P}/fees/debts/export`, async (req, reply) => xlsx(reply, 'cong-no.xlsx', await reports.debtsXlsx(ctx, actorOf(req), reqLang(req))));

  // ---------- cập nhật tức thời cho các màn hình đang mở (lịch học, học viên, học phí)
  const streams = new Set<() => void>();
  app.addHook('onClose', async () => {
    for (const end of [...streams]) end();
  });
  app.get(`${P}/events`, async (req, reply) => {
    actorOf(req);
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('event: hello\ndata: {}\n\n');
    const onChange = (kind: string) => res.write(`event: change\ndata: ${JSON.stringify({ kind })}\n\n`);
    ctx.events.on('change', onChange);
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
    const stop = () => {
      clearInterval(ping);
      ctx.events.off('change', onChange);
      streams.delete(end);
    };
    const end = () => {
      stop();
      res.end();
    };
    streams.add(end);
    req.raw.on('close', stop);
  });
}
