// SPDX-License-Identifier: GPL-3.0-or-later
// Nhạc cụ: danh mục, cho thuê có cọc, nhận trả, bán (docs/02-dac-ta.md mục 17: BR-M14..M16).
// Tiền đi qua sổ quỹ bằng phiếu thu chi liên kết (cash_entries.ref_type).
import type { z } from 'zod';
import { rentalFee, vndText, type InstrumentDto, type InstrumentInput, type RentalDto, type RentalInput, type ReturnInput, type SaleInput } from '@music/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { compactDay, nextCode } from '../core/codes.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { shopDay } from './shop.ts';
import { assertBranch } from './scope.ts';
import { addLinkedEntry } from './cash.ts';
import { assertDiscountAllowed } from './fees.ts';

const INS_SQL = `SELECT i.*, b.name AS branch_name, r.id AS rental_id, r.due_day, COALESCE(s.name, r.renter_name) AS renter
  FROM instruments i LEFT JOIN branches b ON b.id = i.branch_id
  LEFT JOIN instrument_rentals r ON r.instrument_id = i.id AND r.status = 'open' LEFT JOIN students s ON s.id = r.student_id`;

function insDto(ctx: AppContext, r: Row): InstrumentDto {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    kind: r.kind,
    branchId: r.branch_id,
    branchName: r.branch_name ?? null,
    rentMonthly: r.rent_monthly,
    deposit: r.deposit,
    salePrice: r.sale_price,
    condition: r.condition,
    status: r.status,
    rental: r.rental_id ? { id: r.rental_id, renter: r.renter, dueDay: r.due_day, overdue: r.due_day < shopDay(ctx) } : null,
  };
}

export function listInstruments(ctx: AppContext, actor: Actor): InstrumentDto[] {
  requirePerm(actor, 'instrument.manage');
  return ctx.db
    .all<Row>(`${INS_SQL} WHERE (? IS NULL OR i.branch_id IS NULL OR i.branch_id = ?) ORDER BY CASE i.status WHEN 'sold' THEN 1 ELSE 0 END, i.kind, i.code`, actor.branchId, actor.branchId)
    .map((r) => insDto(ctx, r));
}

function loadIns(ctx: AppContext, actor: Actor, id: string): Row {
  const r = ctx.db.get<Row>('SELECT * FROM instruments WHERE id = ?', id);
  if (!r) throw notFound('Nhạc cụ');
  if (r.branch_id) assertBranch(actor, r.branch_id);
  return r;
}

export function saveInstrument(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof InstrumentInput>): InstrumentDto {
  requirePerm(actor, 'instrument.manage');
  if (i.branchId) assertBranch(actor, i.branchId);
  const iid = id ?? uuidv7();
  const now = ctx.now();
  ctx.db.tx(() => {
    if (ctx.db.get('SELECT 1 FROM instruments WHERE code = ? AND id <> ?', i.code, iid)) throw conflict('CODE_TAKEN', 'Mã nhạc cụ đã có');
    if (id) {
      const cur = loadIns(ctx, actor, id);
      // Trạng thái Đang cho thuê / Đã bán chỉ đổi qua nghiệp vụ trả / bán
      const status = cur.status === 'rented' || cur.status === 'sold' ? cur.status : i.status;
      ctx.db.run(
        'UPDATE instruments SET code=?, name=?, kind=?, branch_id=?, rent_monthly=?, deposit=?, sale_price=?, condition=?, status=?, updated_at=? WHERE id=?',
        i.code,
        i.name,
        i.kind,
        i.branchId,
        i.rentMonthly,
        i.deposit,
        i.salePrice,
        i.condition,
        status,
        now,
        id,
      );
      ctx.audit(actor, 'instrument.update', 'instrument', id, { before: cur, after: i });
    } else {
      ctx.db.run(
        'INSERT INTO instruments(id, code, name, kind, branch_id, rent_monthly, deposit, sale_price, condition, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        iid,
        i.code,
        i.name,
        i.kind,
        i.branchId,
        i.rentMonthly,
        i.deposit,
        i.salePrice,
        i.condition,
        i.status,
        now,
        now,
      );
      ctx.audit(actor, 'instrument.create', 'instrument', iid, i);
    }
  });
  ctx.notify('catalog');
  return insDto(ctx, ctx.db.get<Row>(`${INS_SQL} WHERE i.id = ?`, iid)!);
}

// ---------- thuê
const RENT_SQL = `SELECT r.*, i.name AS instrument_name, i.code AS instrument_code, s.name AS student_name, s.phone AS student_phone
  FROM instrument_rentals r JOIN instruments i ON i.id = r.instrument_id LEFT JOIN students s ON s.id = r.student_id`;
function rentDto(ctx: AppContext, r: Row): RentalDto {
  return {
    id: r.id,
    code: r.code,
    instrumentId: r.instrument_id,
    instrumentName: r.instrument_name,
    instrumentCode: r.instrument_code,
    studentId: r.student_id,
    renter: r.student_name ?? r.renter_name,
    phone: r.renter_phone || r.student_phone || '',
    fromDay: r.from_day,
    dueDay: r.due_day,
    returnDay: r.return_day,
    rentMonthly: r.rent_monthly,
    deposit: r.deposit,
    rentFee: r.rent_fee,
    damageFee: r.damage_fee,
    status: r.status,
    overdue: r.status === 'open' && r.due_day < shopDay(ctx),
    conditionOut: r.condition_out,
    conditionIn: r.condition_in,
    createdAt: r.created_at,
  };
}
const getRental = (ctx: AppContext, id: string) => rentDto(ctx, ctx.db.get<Row>(`${RENT_SQL} WHERE r.id = ?`, id)!);

export function listRentals(ctx: AppContext, actor: Actor, q: { status?: string; studentId?: string }): RentalDto[] {
  requirePerm(actor, 'instrument.manage');
  return ctx.db
    .all<Row>(`${RENT_SQL} WHERE (? IS NULL OR r.status = ?) AND (? IS NULL OR r.student_id = ?) ORDER BY r.status, r.due_day LIMIT 1000`, q.status || null, q.status || null, q.studentId || null, q.studentId || null)
    .map((r) => rentDto(ctx, r));
}

/** BR-M14: cho thuê — chỉ nhạc cụ Sẵn sàng; nhận cọc (phiếu thu liên kết); chống gửi trùng bằng client_key. */
export function rentInstrument(ctx: AppContext, actor: Actor, i: z.infer<typeof RentalInput>): RentalDto {
  requirePerm(actor, 'instrument.manage');
  const dup = ctx.db.get<Row>('SELECT id FROM instrument_rentals WHERE client_key = ?', i.clientKey);
  if (dup) return getRental(ctx, dup.id);
  const id = uuidv7();
  ctx.db.tx(() => {
    const ins = loadIns(ctx, actor, i.instrumentId);
    if (ins.status !== 'available') throw conflict('INSTRUMENT_BUSY', 'Nhạc cụ không sẵn sàng để cho thuê');
    if (i.dueDay < i.fromDay) throw badRequest('Ngày trả phải sau ngày nhận');
    if (!i.studentId && !i.renterName.trim()) throw badRequest('Chọn học viên hoặc nhập tên người thuê');
    if (i.studentId && !ctx.db.get('SELECT 1 FROM students WHERE id = ?', i.studentId)) throw notFound('Học viên');
    const deposit = i.deposit ?? ins.deposit;
    const code = nextCode(ctx.db, 'instrument_rentals', `TN${compactDay(i.fromDay)}`, 3);
    const now = ctx.now();
    ctx.db.run(
      `INSERT INTO instrument_rentals(id, code, instrument_id, student_id, renter_name, renter_phone, from_day, due_day, rent_monthly, deposit, condition_out, note, client_key, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id,
      code,
      ins.id,
      i.studentId,
      i.renterName,
      i.renterPhone,
      i.fromDay,
      i.dueDay,
      ins.rent_monthly,
      deposit,
      ins.condition,
      i.note,
      i.clientKey,
      actor.userId,
      now,
      now,
    );
    ctx.db.run("UPDATE instruments SET status='rented', updated_at=? WHERE id=?", now, ins.id);
    if (deposit > 0) addLinkedEntry(ctx, actor, { kind: 'in', category: 'Nhận cọc nhạc cụ', amount: deposit, method: i.method, note: `${code} · ${ins.code}`, refType: 'rental', refId: id });
    ctx.audit(actor, 'instrument.rent', 'rental', id, { ...i, deposit });
  });
  ctx.notify('catalog', 'cash');
  return getRental(ctx, id);
}

/**
 * BR-M15: nhận trả — tiền thuê = giá 30 ngày × số ngày thuê thực tế ÷ 30 (tính cả ngày nhận và trả, tối thiểu
 * 1 ngày) + phí hư hỏng; ghi phiếu thu tiền thuê và phiếu hoàn trả lại toàn bộ cọc (số tiền khách thực trả /
 * nhận lại = chênh lệch hai phiếu). Hư hỏng nặng → chuyển nhạc cụ sang Đang sửa.
 */
export function returnInstrument(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof ReturnInput>): RentalDto {
  requirePerm(actor, 'instrument.manage');
  ctx.db.tx(() => {
    const r = ctx.db.get<Row>('SELECT * FROM instrument_rentals WHERE id = ?', id);
    if (!r) throw notFound('Phiếu thuê');
    const ins = loadIns(ctx, actor, r.instrument_id);
    if (r.status !== 'open') throw conflict('BAD_STATUS', 'Phiếu thuê đã trả');
    if (i.day < r.from_day) throw badRequest('Ngày trả trước ngày nhận');
    const fee = rentalFee(r.rent_monthly, r.from_day, i.day);
    const now = ctx.now();
    ctx.db.run(
      "UPDATE instrument_rentals SET status='returned', return_day=?, rent_fee=?, damage_fee=?, condition_in=?, note=CASE WHEN ? = '' THEN note ELSE ? END, updated_at=? WHERE id=?",
      i.day,
      fee,
      i.damageFee,
      i.condition,
      i.note,
      i.note,
      now,
      id,
    );
    ctx.db.run("UPDATE instruments SET status=?, condition=CASE WHEN ? = '' THEN condition ELSE ? END, updated_at=? WHERE id=?", i.toRepair ? 'repair' : 'available', i.condition, i.condition, now, ins.id);
    if (fee + i.damageFee > 0)
      addLinkedEntry(ctx, actor, { kind: 'in', category: 'Thuê nhạc cụ', amount: fee + i.damageFee, method: i.method, note: `${r.code} · ${ins.code}${i.damageFee ? ` (hư hỏng ${vndText(i.damageFee)})` : ''}`, refType: 'rental', refId: id });
    if (r.deposit > 0) addLinkedEntry(ctx, actor, { kind: 'out', category: 'Hoàn cọc nhạc cụ', amount: r.deposit, method: i.method, note: `${r.code} · ${ins.code}`, refType: 'rental', refId: id });
    ctx.audit(actor, 'instrument.return', 'rental', id, { ...i, fee });
  });
  ctx.notify('catalog', 'cash');
  return getRental(ctx, id);
}

/** BR-M16: bán nhạc cụ — chỉ khi Sẵn sàng; giảm giá theo mức như học phí; phiếu thu liên kết. */
export function sellInstrument(ctx: AppContext, actor: Actor, i: z.infer<typeof SaleInput>): InstrumentDto {
  requirePerm(actor, 'instrument.manage');
  const dup = ctx.db.get<Row>('SELECT id FROM instruments WHERE sale_client_key = ?', i.clientKey);
  if (dup) return insDto(ctx, ctx.db.get<Row>(`${INS_SQL} WHERE i.id = ?`, dup.id)!);
  ctx.db.tx(() => {
    const ins = loadIns(ctx, actor, i.instrumentId);
    if (ins.status !== 'available' && ins.status !== 'repair') throw conflict('INSTRUMENT_BUSY', 'Nhạc cụ đang cho thuê hoặc đã bán');
    assertDiscountAllowed(ctx, actor, i.price, i.discount, i.discountReason);
    const buyer = i.studentId ? (ctx.db.get<Row>('SELECT name FROM students WHERE id = ?', i.studentId)?.name as string | undefined) : i.buyerName;
    if (!buyer?.trim()) throw badRequest('Chọn học viên hoặc nhập tên người mua');
    const net = i.price - i.discount;
    const now = ctx.now();
    ctx.db.run("UPDATE instruments SET status='sold', sold_price=?, sold_to=?, sold_at=?, sale_client_key=?, updated_at=? WHERE id=?", net, buyer, now, i.clientKey, now, ins.id);
    if (net > 0)
      addLinkedEntry(ctx, actor, {
        kind: 'in',
        category: 'Bán nhạc cụ',
        amount: net,
        method: i.method,
        note: `${ins.code} ${ins.name} · ${buyer}${i.discount ? ` (giảm ${vndText(i.discount)}: ${i.discountReason})` : ''}`,
        refType: 'sale',
        refId: ins.id,
      });
    ctx.audit(actor, 'instrument.sell', 'instrument', ins.id, { ...i, net });
  });
  ctx.notify('catalog', 'cash');
  return insDto(ctx, ctx.db.get<Row>(`${INS_SQL} WHERE i.id = ?`, i.instrumentId)!);
}
