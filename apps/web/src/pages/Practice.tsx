// SPDX-License-Identifier: GPL-3.0-or-later
// Phòng tập: lịch theo phòng trong ngày (buổi học + lượt thuê), đặt thuê theo giờ, thu tiền, hủy, không đến (BR-M11..M13).
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PAY_METHOD_LABELS, PAY_METHODS, ROOM_BOOKING_STATUS_LABELS, canCancelBooking, minToHm, roomRentAmount, type PayMethod, type RoomBookingDto, type RoomDayDto, type StudentDto } from '@music/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtVnd, todayIso } from '../lib/format.ts';
import { newKey } from '../lib/live.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, TimeInput } from '../components/ui.tsx';
import { ReasonDialog, useAct } from '../components/edu.tsx';

const STATUS_COLORS: Record<string, string> = { booked: 'amber', paid: 'emerald', cancelled: 'slate', no_show: 'red' };
const addDay = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

export default function Practice() {
  const can = useApp((s) => s.can);
  const me = useApp((s) => s.me);
  const [day, setDay] = useState(todayIso());
  const [book, setBook] = useState<{ roomId: string; start: string } | null>(null);
  const [act, setAct] = useState<{ kind: 'pay' | 'cancel'; b: RoomBookingDto } | null>(null);
  const grid = useQuery({ queryKey: ['roomday', day], queryFn: () => api.get<RoomDayDto>(`/room-day?day=${day}`) });
  const list = useQuery({ queryKey: ['bookings', day], queryFn: () => api.get<RoomBookingDto[]>(`/room-bookings?from=${day}&to=${addDay(day, 13)}`) });
  const { busy, run } = useAct();
  // Khung trang (và data-tour của Hướng dẫn) vẽ ngay từ lúc vào màn, lưới hiện khi dữ liệu về.
  const g: RoomDayDto = grid.data ?? { day, rooms: [], items: [] };
  const hours = Array.from({ length: 15 }, (_, i) => 8 + i);
  const canBook = can('room.book');
  return (
    <div>
      <PageHeader
        title={t('Phòng tập')}
        subtitle={t('Buổi học và lượt thuê phòng trong ngày. Bấm vào ô trống của phòng cho thuê để đặt.')}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDay(addDay(day, -1))}>
              ‹
            </Button>
            <Input type="date" value={day} onChange={(e) => setDay(e.target.value || todayIso())} className="w-40" />
            <Button variant="outline" size="sm" onClick={() => setDay(addDay(day, 1))}>
              ›
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDay(todayIso())}>
              {t('Hôm nay')}
            </Button>
          </div>
        }
      />
      <Card tour="practice-grid" className="overflow-x-auto">
        {!grid.data && <Loading />}
        <div className="min-w-[720px]">
          <div className="flex border-b border-slate-200 pb-1 text-xs text-slate-500">
            <div className="w-40 shrink-0" />
            {hours.map((h) => (
              <div key={h} className="flex-1 text-left">
                {h}h
              </div>
            ))}
          </div>
          {g.rooms.map((r) => (
            <div key={r.id} className="flex items-stretch border-b border-slate-100 py-1">
              <div className="w-40 shrink-0 pr-2 text-sm">
                <div className="font-medium">{r.name}</div>
                <div className="text-xs text-slate-500">{r.rentable ? t('{v}/giờ', { v: fmtVnd(r.hourlyRate) }) : t('Chỉ dạy học')}</div>
              </div>
              <div className="relative h-12 flex-1 rounded bg-slate-50">
                {hours.map((h) => (
                  <button
                    key={h}
                    type="button"
                    disabled={!r.rentable || !canBook}
                    title={r.rentable ? t('Đặt lúc {h}', { h: `${h}:00` }) : ''}
                    onClick={() => setBook({ roomId: r.id, start: `${String(h).padStart(2, '0')}:00` })}
                    className="absolute top-0 h-full border-l border-slate-200 hover:bg-brand-50 disabled:hover:bg-transparent"
                    style={{ left: `${((h - 8) / 15) * 100}%`, width: `${100 / 15}%` }}
                  />
                ))}
                {g.items
                  .filter((x) => x.roomId === r.id)
                  .map((x) => (
                    <div
                      key={x.id}
                      title={`${minToHm(x.startMin)}–${minToHm(x.endMin)} ${x.title}`}
                      className={`pointer-events-none absolute top-1 bottom-1 overflow-hidden rounded px-1 text-[11px] leading-tight text-white ${x.kind === 'session' ? 'bg-brand-600' : x.status === 'paid' ? 'bg-emerald-600' : 'bg-amber-500'}`}
                      style={{ left: `${Math.max(0, (x.startMin - 480) / 900) * 100}%`, width: `${((x.endMin - x.startMin) / 900) * 100}%` }}
                    >
                      {minToHm(x.startMin)} {x.title}
                    </div>
                  ))}
              </div>
            </div>
          ))}
          {grid.data && g.rooms.length === 0 && <p className="py-3 text-sm text-slate-500">{t('Chưa có phòng. Thêm phòng ở Danh mục.')}</p>}
        </div>
        <div className="mt-2 flex gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <i className="inline-block h-3 w-3 rounded bg-brand-600" /> {t('Buổi học')}
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-3 w-3 rounded bg-amber-500" /> {t('Đã đặt, chưa thu')}
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-3 w-3 rounded bg-emerald-600" /> {t('Đã thu tiền')}
          </span>
        </div>
      </Card>

      <Card tour="practice-bookings" className="mt-4" title={t('Lượt thuê 14 ngày tới')} actions={canBook && <Button data-tour="practice-book" size="sm" onClick={() => setBook({ roomId: g.rooms.find((r) => r.rentable)?.id ?? '', start: '10:00' })}>{t('+ Đặt phòng')}</Button>}>
        <div className="divide-y divide-slate-100">
          {(list.data ?? []).map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className="w-40 tabular">
                {fmtDate(b.day)} {minToHm(b.startMin)}–{minToHm(b.endMin)}
              </span>
              <span className="w-32">{b.roomName}</span>
              <span className="min-w-40 flex-1">
                <b className="font-semibold">{b.renter}</b> <span className="text-xs text-slate-500">{b.phone}</span>
                <span className="block text-xs text-slate-400">
                  {b.code}
                  {b.note && ` · ${b.note}`}
                  {b.cancelReason && ` · ${b.cancelReason}`}
                </span>
              </span>
              <span className="w-28 text-right tabular">{fmtVnd(b.amount)}</span>
              <Badge color={STATUS_COLORS[b.status]}>{t(ROOM_BOOKING_STATUS_LABELS[b.status])}</Badge>
              {b.refunded > 0 && <span className="text-xs text-slate-500">{t('Đã hoàn {v}', { v: fmtVnd(b.refunded) })}</span>}
              {canBook && (b.status === 'booked' || b.status === 'paid') && (
                <span className="flex gap-1">
                  {b.status === 'booked' && can('cash.manage') && (
                    <Button size="xs" onClick={() => setAct({ kind: 'pay', b })}>
                      {t('Thu tiền')}
                    </Button>
                  )}
                  {canCancelBooking(b.status, me?.permissions ?? []) && (
                    <Button size="xs" variant="outline" onClick={() => setAct({ kind: 'cancel', b })}>
                      {t('Hủy')}
                    </Button>
                  )}
                  {b.day <= todayIso() && (
                    <Button size="xs" variant="ghost" loading={busy} onClick={() => void run(() => api.post(`/room-bookings/${b.id}/no-show`, {}), t('Đã ghi nhận không đến'))}>
                      {t('Không đến')}
                    </Button>
                  )}
                </span>
              )}
            </div>
          ))}
          {list.data?.length === 0 && <p className="py-2 text-sm text-slate-500">{t('Chưa có lượt thuê.')}</p>}
        </div>
      </Card>
      {book && <BookDialog day={day} rooms={g.rooms.filter((r) => r.rentable)} init={book} onClose={() => setBook(null)} />}
      {act?.kind === 'pay' && <PayDialog b={act.b} onClose={() => setAct(null)} />}
      {act?.kind === 'cancel' && (
        <ReasonDialog
          title={t('Hủy thuê phòng {c}', { c: act.b.code })}
          danger
          busy={busy}
          onClose={() => setAct(null)}
          onSubmit={async (reason) => (await run(() => api.post(`/room-bookings/${act.b.id}/cancel`, { reason }), t('Đã hủy lượt thuê'))) && setAct(null)}
        >
          {act.b.paid > 0 && <p className="text-sm text-slate-600">{t('Đã thu {v}. Hủy trước giờ thuê đủ số giờ báo trước thì hoàn đủ, muộn hơn giữ lại phí theo Cài đặt.', { v: fmtVnd(act.b.paid) })}</p>}
        </ReasonDialog>
      )}
    </div>
  );
}

function BookDialog({ day, rooms, init, onClose }: { day: string; rooms: RoomDayDto['rooms']; init: { roomId: string; start: string }; onClose: () => void }) {
  const { busy, run } = useAct();
  const [key] = useState(newKey);
  const [q, setQ] = useState('');
  const [f, setF] = useState({ roomId: init.roomId || rooms[0]?.id || '', day, start: init.start, minutes: 60, studentId: '', guestName: '', guestPhone: '', note: '' });
  const students = useQuery({ queryKey: ['students', 'pick', q], queryFn: () => api.get<StudentDto[]>(`/students?q=${encodeURIComponent(q)}`), enabled: q.trim().length > 1 });
  const room = rooms.find((r) => r.id === f.roomId);
  const save = async () => (await run(() => api.post('/room-bookings', { ...f, clientKey: key, studentId: f.studentId || null }), t('Đã đặt phòng tập'))) && onClose();
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Đặt phòng tập')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} disabled={!f.roomId || (!f.studentId && !f.guestName.trim())} onClick={() => void save()}>
            {t('Đặt phòng')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Phòng')} className="sm:col-span-2">
          <Select value={f.roomId} onChange={(e) => setF({ ...f, roomId: e.target.value })}>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {fmtVnd(r.hourlyRate)}/h {r.equipment && `· ${r.equipment}`}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Ngày')}>
          <Input type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
        </Field>
        <Field label={t('Giờ bắt đầu')}>
          <TimeInput step={15} value={f.start} onChange={(v) => setF({ ...f, start: v })} />
        </Field>
        <Field label={t('Số phút')} hint={room ? t('Tiền thuê: {v}', { v: fmtVnd(roomRentAmount(room.hourlyRate, f.minutes)) }) : undefined}>
          <Select value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })}>
            {[30, 60, 90, 120, 180, 240].map((m) => (
              <option key={m} value={m}>
                {t('{n} phút', { n: m })}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Học viên của trung tâm')}>
          <Input placeholder={t('Tìm tên, mã, số điện thoại…')} value={q} onChange={(e) => setQ(e.target.value)} />
          {(students.data ?? []).length > 0 && (
            <div className="mt-1 max-h-32 overflow-y-auto rounded-md border border-slate-200">
              {(students.data ?? []).slice(0, 20).map((s) => (
                <button key={s.id} type="button" onClick={() => setF({ ...f, studentId: s.id, guestName: '' })} className={`block w-full px-3 py-1 text-left text-sm hover:bg-slate-50 ${f.studentId === s.id ? 'bg-brand-50 font-semibold' : ''}`}>
                  {s.name} <span className="text-xs text-slate-400">{s.code}</span>
                </button>
              ))}
            </div>
          )}
        </Field>
        <Field label={t('Hoặc khách ngoài')}>
          <Input placeholder={t('Tên người thuê')} value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value, studentId: '' })} />
          <Input className="mt-1" placeholder={t('Số điện thoại')} value={f.guestPhone} onChange={(e) => setF({ ...f, guestPhone: e.target.value })} />
        </Field>
        <Field label={t('Ghi chú')} className="sm:col-span-2">
          <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </div>
      <p className="mt-2 text-xs text-slate-500">{t('Phần mềm chặn nếu phòng đã có buổi học hoặc lượt thuê khác trùng giờ.')}</p>
    </Modal>
  );
}

function PayDialog({ b, onClose }: { b: RoomBookingDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const [method, setMethod] = useState<PayMethod>('cash');
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Thu tiền thuê phòng {c}', { c: b.code })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={async () => (await run(() => api.post(`/room-bookings/${b.id}/pay`, { method }), t('Đã thu tiền'))) && onClose()}>
            {t('Thu {v}', { v: fmtVnd(b.amount) })}
          </Button>
        </>
      }
    >
      <Field label={t('Hình thức')}>
        <Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
          {PAY_METHODS.map((m) => (
            <option key={m} value={m}>
              {t(PAY_METHOD_LABELS[m])}
            </option>
          ))}
        </Select>
      </Field>
    </Modal>
  );
}
