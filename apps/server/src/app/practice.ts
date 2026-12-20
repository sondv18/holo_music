// SPDX-License-Identifier: GPL-3.0-or-later
// Phòng tập cho thuê theo giờ (docs/02-dac-ta.md mục 16: BR-M11..M13). Lịch = ngày + phút trong ngày như buổi học;
// chống trùng với buổi học (findConflicts) và với lượt thuê khác trong cùng giao dịch.
import type { z } from 'zod';
import { dmy, hmToMin, minToHm, roomRefund, roomRentAmount, zonedMs, type RoomBookingDto, type RoomBookingInput, type RoomCancelInput, type RoomDayDto, type RoomPayInput } from '@music/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { compactDay, nextCode } from '../core/codes.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { getShop, shopDay } from './shop.ts';
import { getPolicy } from './policy.ts';
import { assertBranch } from './scope.ts';
import { findConflicts } from './schedule.ts';
import { addLinkedEntry } from './cash.ts';

const SQL = `SELECT b.*, r.name AS room_name, r.branch_id, s.name AS student_name, s.phone AS student_phone FROM room_bookings b
  JOIN rooms r ON r.id = b.room_id LEFT JOIN students s ON s.id = b.student_id`;

function dto(r: Row): RoomBookingDto {
  return {
    id: r.id,
    code: r.code,
    roomId: r.room_id,
    roomName: r.room_name,
    branchId: r.branch_id,
    day: r.day,
    startMin: r.start_min,
    endMin: r.end_min,
    studentId: r.student_id,
    renter: r.student_name ?? r.guest_name,
    phone: r.guest_phone || r.student_phone || '',
    rate: r.rate,
    amount: r.amount,
    paid: r.paid,
    refunded: r.refunded,
    status: r.status,
    note: r.note,
    cancelReason: r.cancel_reason,
    createdAt: r.created_at,
  };
}
const get = (ctx: AppContext, id: string) => dto(ctx.db.get<Row>(`${SQL} WHERE b.id = ?`, id)!);

function load(ctx: AppContext, actor: Actor, id: string): Row {
  const r = ctx.db.get<Row>(`${SQL} WHERE b.id = ?`, id);
  if (!r) throw notFound('Lượt thuê phòng');
  assertBranch(actor, r.branch_id);
  return r;
}

export function listBookings(ctx: AppContext, actor: Actor, q: { from: string; to: string; roomId?: string }): RoomBookingDto[] {
  requirePerm(actor, 'room.view');
  return ctx.db
    .all<Row>(
      `${SQL} WHERE b.day >= ? AND b.day <= ? AND (? IS NULL OR b.room_id = ?) AND (? IS NULL OR r.branch_id = ?) ORDER BY b.day, b.start_min LIMIT 2000`,
      q.from,
      q.to,
      q.roomId || null,
      q.roomId || null,
      actor.branchId,
      actor.branchId,
    )
    .map(dto);
}

/** Lịch một ngày theo phòng: buổi học + lượt thuê (để xem chỗ trống). */
export function roomDay(ctx: AppContext, actor: Actor, day: string): RoomDayDto {
  requirePerm(actor, 'room.view');
  const rooms = ctx.db.all<Row>('SELECT * FROM rooms WHERE active = 1 AND (? IS NULL OR branch_id = ?) ORDER BY rentable DESC, name COLLATE NOCASE', actor.branchId, actor.branchId);
  const ids = new Set(rooms.map((r) => r.id as string));
  const items: RoomDayDto['items'] = [];
  for (const s of ctx.db.all<Row>(
    "SELECT s.id, s.room_id, s.start_min, s.end_min, s.status, c.code, t.name AS teacher FROM class_sessions s JOIN classes c ON c.id = s.class_id LEFT JOIN staff t ON t.id = s.teacher_id WHERE s.day = ? AND s.status <> 'cancelled' AND s.room_id IS NOT NULL",
    day,
  ))
    if (ids.has(s.room_id)) items.push({ roomId: s.room_id, kind: 'session', id: s.id, startMin: s.start_min, endMin: s.end_min, title: `${s.code}${s.teacher ? ` · ${s.teacher}` : ''}`, status: s.status });
  for (const b of ctx.db.all<Row>(`${SQL} WHERE b.day = ? AND b.status IN ('booked','paid')`, day))
    if (ids.has(b.room_id)) items.push({ roomId: b.room_id, kind: 'booking', id: b.id, startMin: b.start_min, endMin: b.end_min, title: `${b.code} · ${b.student_name ?? b.guest_name}`, status: b.status });
  items.sort((a, b) => a.startMin - b.startMin);
  return { day, rooms: rooms.map((r) => ({ id: r.id, name: r.name, hourlyRate: r.hourly_rate, rentable: !!r.rentable, equipment: r.equipment })), items };
}

/** BR-M11/M12: đặt thuê phòng tập theo giờ — phòng cho thuê, trong giờ mở cửa, không trùng buổi học / lượt thuê khác. */
export function createBooking(ctx: AppContext, actor: Actor, i: z.infer<typeof RoomBookingInput>): RoomBookingDto {
  requirePerm(actor, 'room.book');
  const dup = ctx.db.get<Row>('SELECT id FROM room_bookings WHERE client_key = ?', i.clientKey);
  if (dup) return get(ctx, dup.id);
  const id = uuidv7();
  ctx.db.tx(() => {
    const room = ctx.db.get<Row>('SELECT * FROM rooms WHERE id = ?', i.roomId);
    if (!room || !room.active) throw notFound('Phòng');
    assertBranch(actor, room.branch_id);
    if (!room.rentable) throw conflict('ROOM_NOT_RENTABLE', 'Phòng này không cho thuê tập');
    if (!i.studentId && !i.guestName.trim()) throw badRequest('Chọn học viên hoặc nhập tên người thuê');
    if (i.studentId && !ctx.db.get('SELECT 1 FROM students WHERE id = ?', i.studentId)) throw notFound('Học viên');
    const startMin = hmToMin(i.start);
    const endMin = startMin + i.minutes;
    const p = getPolicy(ctx);
    if (startMin < hmToMin(p.openTime) || endMin > hmToMin(p.closeTime)) throw badRequest(`Ngoài giờ mở cửa (${p.openTime}–${p.closeTime})`);
    if (i.day < shopDay(ctx)) throw badRequest('Không đặt được ngày đã qua');
    const clash = findConflicts(ctx, { day: i.day, startMin, endMin, roomId: i.roomId, teacherId: null });
    if (clash.length) throw conflict('ROOM_CONFLICT', `Phòng đã có ${clash[0]!.classCode} lúc ${clash[0]!.time}`, clash);
    const amount = roomRentAmount(room.hourly_rate, i.minutes);
    const code = nextCode(ctx.db, 'room_bookings', `TP${compactDay(i.day)}`, 3);
    const now = ctx.now();
    ctx.db.run(
      `INSERT INTO room_bookings(id, code, room_id, day, start_min, end_min, student_id, guest_name, guest_phone, rate, amount, status, note, client_key, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,'booked',?,?,?,?,?)`,
      id,
      code,
      i.roomId,
      i.day,
      startMin,
      endMin,
      i.studentId,
      i.guestName,
      i.guestPhone,
      room.hourly_rate,
      amount,
      i.note,
      i.clientKey,
      actor.userId,
      now,
      now,
    );
    ctx.audit(actor, 'room.book', 'room_booking', id, { ...i, amount });
  });
  ctx.notify('schedule', 'cash');
  return get(ctx, id);
}

/** Thu tiền thuê phòng: ghi một phiếu thu khác liên kết lượt thuê (vào sổ quỹ). */
export function payBooking(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof RoomPayInput>): RoomBookingDto {
  requirePerm(actor, 'room.book');
  requirePerm(actor, 'cash.manage');
  ctx.db.tx(() => {
    const b = load(ctx, actor, id);
    if (b.status !== 'booked') throw conflict('BAD_STATUS', 'Lượt thuê đã thu tiền hoặc đã hủy');
    if (b.amount > 0) addLinkedEntry(ctx, actor, { kind: 'in', category: 'Thuê phòng tập', amount: b.amount, method: i.method, note: `${b.code} · ${b.room_name} ${dmy(b.day)} ${minToHm(b.start_min)}`, refType: 'room_booking', refId: id });
    ctx.db.run("UPDATE room_bookings SET status='paid', paid=?, updated_at=? WHERE id=?", b.amount, ctx.now(), id);
    ctx.audit(actor, 'room.pay', 'room_booking', id, { amount: b.amount, method: i.method });
  });
  ctx.notify('schedule', 'cash');
  return get(ctx, id);
}

/** BR-M13: hủy thuê phòng — bắt buộc lý do; đã thu tiền thì hoàn theo mốc báo trước. */
export function cancelBooking(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof RoomCancelInput>): RoomBookingDto {
  requirePerm(actor, 'room.book');
  ctx.db.tx(() => {
    const b = load(ctx, actor, id);
    if (b.status !== 'booked' && b.status !== 'paid') throw conflict('BAD_STATUS', 'Lượt thuê đã hủy');
    const p = getPolicy(ctx);
    const start = zonedMs(b.day, b.start_min, getShop(ctx).timezone || undefined);
    const { refund, fee } = roomRefund(b.paid, start, ctx.now(), p.noticeHours, p.roomLateCancelPercent);
    if (refund > 0) {
      requirePerm(actor, 'cash.manage');
      addLinkedEntry(ctx, actor, { kind: 'out', category: 'Hoàn tiền thuê phòng', amount: refund, method: i.method, note: `${b.code}: ${i.reason}`, refType: 'room_booking', refId: id });
    }
    ctx.db.run("UPDATE room_bookings SET status='cancelled', refunded=?, cancel_reason=?, updated_at=? WHERE id=?", refund, i.reason, ctx.now(), id);
    ctx.audit(actor, 'room.cancel', 'room_booking', id, { reason: i.reason, refund, fee });
  });
  ctx.notify('schedule', 'cash');
  return get(ctx, id);
}

/** Khách không đến: giữ tiền đã thu, nhả phòng. */
export function noShowBooking(ctx: AppContext, actor: Actor, id: string): RoomBookingDto {
  requirePerm(actor, 'room.book');
  ctx.db.tx(() => {
    const b = load(ctx, actor, id);
    if (b.status !== 'booked' && b.status !== 'paid') throw conflict('BAD_STATUS', 'Lượt thuê đã hủy');
    if (b.day > shopDay(ctx)) throw conflict('FUTURE_BOOKING', 'Chưa đến ngày thuê');
    ctx.db.run("UPDATE room_bookings SET status='no_show', updated_at=? WHERE id=?", ctx.now(), id);
    ctx.audit(actor, 'room.no_show', 'room_booking', id, null);
  });
  ctx.notify('schedule');
  return get(ctx, id);
}

/** Phút đã dùng của phòng trong khoảng ngày (công suất phòng). */
export function roomUsage(ctx: AppContext, from: string, to: string, branchId: string | null) {
  const p = getPolicy(ctx);
  const days = Math.max(1, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1);
  const openMinutes = Math.max(0, hmToMin(p.closeTime) - hmToMin(p.openTime)) * days;
  return ctx.db.all<Row>('SELECT * FROM rooms WHERE active = 1 AND (? IS NULL OR branch_id = ?) ORDER BY name COLLATE NOCASE', branchId, branchId).map((r) => {
    const lesson = ctx.db.get<Row>("SELECT COALESCE(SUM(end_min - start_min), 0) AS m FROM class_sessions WHERE room_id = ? AND status <> 'cancelled' AND day >= ? AND day <= ?", r.id, from, to)!.m as number;
    const rent = ctx.db.get<Row>(
      "SELECT COALESCE(SUM(end_min - start_min), 0) AS m, COALESCE(SUM(CASE WHEN status IN ('paid','no_show') THEN paid - refunded ELSE 0 END), 0) AS rev FROM room_bookings WHERE room_id = ? AND status IN ('booked','paid','no_show') AND day >= ? AND day <= ?",
      r.id,
      from,
      to,
    )!;
    const used = lesson + (rent.m as number);
    return {
      roomId: r.id as string,
      roomName: r.name as string,
      lessonMinutes: lesson,
      rentalMinutes: rent.m as number,
      openMinutes,
      utilization: openMinutes ? Math.round((used * 1000) / openMinutes) / 10 : 0,
      rentalRevenue: rent.rev as number,
    };
  });
}

