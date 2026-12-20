// SPDX-License-Identifier: GPL-3.0-or-later
// Nhạc cụ: danh mục đàn cho thuê / bán, cho thuê có cọc, nhận trả, bán (BR-M14..M16).
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { INSTRUMENT_STATUS_LABELS, PAY_METHOD_LABELS, PAY_METHODS, rentalFee, type InstrumentDto, type PayMethod, type RentalDto, type StudentDto } from '@music/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtVnd, todayIso } from '../lib/format.ts';
import { newKey } from '../lib/live.ts';
import { Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, Tabs } from '../components/ui.tsx';
import { parseMoney, useAct, useCatalog } from '../components/edu.tsx';

const COLORS: Record<string, string> = { available: 'emerald', rented: 'amber', repair: 'red', sold: 'slate' };
const plusDays = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

export default function Instruments() {
  const [tab, setTab] = useState<'list' | 'open' | 'returned'>('list');
  const [dlg, setDlg] = useState<null | { kind: 'edit'; v: InstrumentDto | null } | { kind: 'rent' | 'sell'; v: InstrumentDto } | { kind: 'return'; r: RentalDto }>(null);
  const ins = useQuery({ queryKey: ['instruments'], queryFn: () => api.get<InstrumentDto[]>('/instruments') });
  const rentals = useQuery({ queryKey: ['rentals', tab], queryFn: () => api.get<RentalDto[]>(`/rentals?status=${tab}`), enabled: tab !== 'list' });
  // Khung trang (và data-tour của Hướng dẫn) vẽ ngay từ lúc vào màn, danh sách hiện khi dữ liệu về.
  const items = ins.data ?? [];
  const close = () => setDlg(null);
  return (
    <div>
      <PageHeader title={t('Nhạc cụ')} subtitle={t('Cho thuê có cọc, nhận trả, bán nhạc cụ. Tiền đi vào sổ quỹ (Thu chi).')} actions={<Button data-tour="instruments-add" onClick={() => setDlg({ kind: 'edit', v: null })}>{t('+ Thêm nhạc cụ')}</Button>} />
      <Tabs
        tour="instruments-tabs"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'list', label: t('Danh sách ({n})', { n: items.length }) },
          { id: 'open', label: t('Đang cho thuê ({n})', { n: items.filter((x) => x.status === 'rented').length }) },
          { id: 'returned', label: t('Đã trả') },
        ]}
      />
      <Card tour="instruments-list">
        <div className="divide-y divide-slate-100">
          {tab === 'list' && !ins.data && <Loading />}
          {tab === 'list' &&
            items.map((x) => (
              <div key={x.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <button type="button" className="min-w-48 flex-1 text-left hover:underline" onClick={() => setDlg({ kind: 'edit', v: x })}>
                  <b className="font-semibold">
                    {x.code} · {x.name}
                  </b>
                  <span className="block text-xs text-slate-500">
                    {[x.kind, x.branchName, x.condition].filter(Boolean).join(' · ')}
                  </span>
                </button>
                <span className="w-44 text-xs text-slate-600">
                  {t('Thuê {v}/30 ngày', { v: fmtVnd(x.rentMonthly) })}
                  <br />
                  {t('Cọc {v} · Bán {b}', { v: fmtVnd(x.deposit), b: fmtVnd(x.salePrice) })}
                </span>
                <Badge color={COLORS[x.status]}>{t(INSTRUMENT_STATUS_LABELS[x.status])}</Badge>
                {x.rental && (
                  <span className={`text-xs ${x.rental.overdue ? 'font-semibold text-red-700' : 'text-slate-500'}`}>
                    {x.rental.renter} · {t('hẹn trả {d}', { d: fmtDate(x.rental.dueDay) })}
                  </span>
                )}
                <span className="flex gap-1">
                  {x.status === 'available' && (
                    <Button size="xs" onClick={() => setDlg({ kind: 'rent', v: x })}>
                      {t('Cho thuê')}
                    </Button>
                  )}
                  {(x.status === 'available' || x.status === 'repair') && (
                    <Button size="xs" variant="outline" onClick={() => setDlg({ kind: 'sell', v: x })}>
                      {t('Bán')}
                    </Button>
                  )}
                </span>
              </div>
            ))}
          {tab === 'list' && ins.data?.length === 0 && <p className="py-2 text-sm text-slate-500">{t('Chưa có nhạc cụ.')}</p>}
          {tab !== 'list' &&
            (rentals.data ?? []).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <span className="min-w-48 flex-1">
                  <b className="font-semibold">
                    {r.instrumentCode} · {r.instrumentName}
                  </b>
                  <span className="block text-xs text-slate-500">
                    {r.code} · {r.renter} {r.phone}
                  </span>
                </span>
                <span className="w-56 text-xs tabular">
                  {fmtDate(r.fromDay)} → {r.returnDay ? fmtDate(r.returnDay) : t('hẹn {d}', { d: fmtDate(r.dueDay) })}
                  {r.overdue && <Badge color="red">{t('Quá hạn')}</Badge>}
                </span>
                <span className="w-44 text-right text-xs">
                  {t('Cọc {v}', { v: fmtVnd(r.deposit) })}
                  {r.status === 'returned' && (
                    <>
                      <br />
                      {t('Tiền thuê {v}', { v: fmtVnd(r.rentFee) })}
                      {r.damageFee > 0 && ` + ${fmtVnd(r.damageFee)}`}
                    </>
                  )}
                </span>
                {r.status === 'open' && (
                  <Button size="xs" onClick={() => setDlg({ kind: 'return', r })}>
                    {t('Nhận trả')}
                  </Button>
                )}
              </div>
            ))}
          {tab !== 'list' && rentals.data?.length === 0 && <p className="py-2 text-sm text-slate-500">{t('Không có phiếu thuê.')}</p>}
        </div>
      </Card>
      {dlg?.kind === 'edit' && <EditDialog v={dlg.v} onClose={close} />}
      {dlg?.kind === 'rent' && <RentDialog v={dlg.v} onClose={close} />}
      {dlg?.kind === 'sell' && <SellDialog v={dlg.v} onClose={close} />}
      {dlg?.kind === 'return' && <ReturnDialog r={dlg.r} onClose={close} />}
    </div>
  );
}

function Foot({ busy, onClose, onSave, label, disabled }: { busy: boolean; onClose: () => void; onSave: () => void; label?: string; disabled?: boolean }) {
  return (
    <>
      <Button variant="secondary" onClick={onClose}>
        {t('Đóng')}
      </Button>
      <Button loading={busy} disabled={disabled} onClick={onSave}>
        {label ?? t('Lưu')}
      </Button>
    </>
  );
}

const money = (v: number, on: (n: number) => void) => <Input inputMode="numeric" value={v ? v.toLocaleString('vi-VN') : ''} onChange={(e) => on(parseMoney(e.target.value))} />;

function EditDialog({ v, onClose }: { v: InstrumentDto | null; onClose: () => void }) {
  const cat = useCatalog();
  const { busy, run } = useAct();
  const [f, setF] = useState({
    code: v?.code ?? '',
    name: v?.name ?? '',
    kind: v?.kind ?? '',
    branchId: v?.branchId ?? '',
    rentMonthly: v?.rentMonthly ?? 0,
    deposit: v?.deposit ?? 0,
    salePrice: v?.salePrice ?? 0,
    condition: v?.condition ?? '',
    status: (v?.status === 'repair' ? 'repair' : 'available') as 'available' | 'repair',
  });
  const save = async () => (await run(() => (v ? api.put(`/instruments/${v.id}`, { ...f, branchId: f.branchId || null }) : api.post('/instruments', { ...f, branchId: f.branchId || null })), t('Đã lưu nhạc cụ'))) && onClose();
  const fixed = v?.status === 'rented' || v?.status === 'sold';
  return (
    <Modal open onClose={onClose} title={v ? t('Sửa nhạc cụ') : t('Thêm nhạc cụ')} footer={<Foot busy={busy} onClose={onClose} onSave={() => void save()} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Mã')}>
          <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="GT01" />
        </Field>
        <Field label={t('Loại')}>
          <Input value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} placeholder="Guitar" />
        </Field>
        <Field label={t('Tên nhạc cụ')} className="sm:col-span-2">
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label={t('Giá thuê 30 ngày')}>{money(f.rentMonthly, (n) => setF({ ...f, rentMonthly: n }))}</Field>
        <Field label={t('Tiền cọc')}>{money(f.deposit, (n) => setF({ ...f, deposit: n }))}</Field>
        <Field label={t('Giá bán')}>{money(f.salePrice, (n) => setF({ ...f, salePrice: n }))}</Field>
        <Field label={t('Chi nhánh')}>
          <Select value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value })}>
            <option value="">{t('Mọi chi nhánh')}</option>
            {cat.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Tình trạng')} className="sm:col-span-2">
          <Input value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })} />
        </Field>
        {!fixed && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.status === 'repair'} onChange={(e) => setF({ ...f, status: e.target.checked ? 'repair' : 'available' })} />
            {t('Đang sửa (không cho thuê)')}
          </label>
        )}
      </div>
    </Modal>
  );
}

function StudentPick({ value, onPick }: { value: string; onPick: (s: StudentDto) => void }) {
  const [q, setQ] = useState('');
  const st = useQuery({ queryKey: ['students', 'pick', q], queryFn: () => api.get<StudentDto[]>(`/students?q=${encodeURIComponent(q)}`), enabled: q.trim().length > 1 });
  return (
    <div>
      <Input placeholder={t('Tìm tên, mã, số điện thoại…')} value={q} onChange={(e) => setQ(e.target.value)} />
      {(st.data ?? []).length > 0 && (
        <div className="mt-1 max-h-32 overflow-y-auto rounded-md border border-slate-200">
          {(st.data ?? []).slice(0, 20).map((s) => (
            <button key={s.id} type="button" onClick={() => onPick(s)} className={`block w-full px-3 py-1 text-left text-sm hover:bg-slate-50 ${value === s.id ? 'bg-brand-50 font-semibold' : ''}`}>
              {s.name} <span className="text-xs text-slate-400">{s.code}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const MethodField = ({ v, on }: { v: PayMethod; on: (m: PayMethod) => void }) => (
  <Field label={t('Hình thức')}>
    <Select value={v} onChange={(e) => on(e.target.value as PayMethod)}>
      {PAY_METHODS.map((m) => (
        <option key={m} value={m}>
          {t(PAY_METHOD_LABELS[m])}
        </option>
      ))}
    </Select>
  </Field>
);

function RentDialog({ v, onClose }: { v: InstrumentDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const [key] = useState(newKey);
  const [f, setF] = useState({ studentId: '', renterName: '', renterPhone: '', fromDay: todayIso(), dueDay: plusDays(todayIso(), 29), deposit: v.deposit, method: 'cash' as PayMethod, note: '' });
  const save = async () => (await run(() => api.post('/rentals', { ...f, clientKey: key, instrumentId: v.id, studentId: f.studentId || null }), t('Đã cho thuê'))) && onClose();
  return (
    <Modal open onClose={onClose} title={t('Cho thuê {n}', { n: `${v.code} · ${v.name}` })} footer={<Foot busy={busy} onClose={onClose} onSave={() => void save()} label={t('Cho thuê')} disabled={!f.studentId && !f.renterName.trim()} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Học viên')}>
          <StudentPick value={f.studentId} onPick={(s) => setF({ ...f, studentId: s.id, renterName: s.name })} />
        </Field>
        <Field label={t('Hoặc người thuê khác')}>
          <Input placeholder={t('Tên người thuê')} value={f.renterName} onChange={(e) => setF({ ...f, renterName: e.target.value, studentId: '' })} />
          <Input className="mt-1" placeholder={t('Số điện thoại')} value={f.renterPhone} onChange={(e) => setF({ ...f, renterPhone: e.target.value })} />
        </Field>
        <Field label={t('Ngày nhận')}>
          <Input type="date" value={f.fromDay} onChange={(e) => setF({ ...f, fromDay: e.target.value })} />
        </Field>
        <Field label={t('Hẹn trả')} hint={t('Tiền thuê dự kiến {v}', { v: fmtVnd(rentalFee(v.rentMonthly, f.fromDay, f.dueDay)) })}>
          <Input type="date" value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: e.target.value })} />
        </Field>
        <Field label={t('Tiền cọc')}>{money(f.deposit, (n) => setF({ ...f, deposit: n }))}</Field>
        <MethodField v={f.method} on={(method) => setF({ ...f, method })} />
      </div>
      <p className="mt-2 text-xs text-slate-500">{t('Tiền thuê tính khi nhận trả theo số ngày thực tế; tiền cọc thu ngay và hoàn khi trả.')}</p>
    </Modal>
  );
}

function ReturnDialog({ r, onClose }: { r: RentalDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ day: todayIso(), condition: '', damageFee: 0, method: 'cash' as PayMethod, toRepair: false, note: '' });
  const fee = rentalFee(r.rentMonthly, r.fromDay, f.day);
  const net = r.deposit - fee - f.damageFee;
  const save = async () => (await run(() => api.post(`/rentals/${r.id}/return`, f), t('Đã nhận trả'))) && onClose();
  return (
    <Modal open onClose={onClose} title={t('Nhận trả {n}', { n: `${r.instrumentCode} · ${r.renter}` })} footer={<Foot busy={busy} onClose={onClose} onSave={() => void save()} label={t('Nhận trả')} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Ngày trả')}>
          <Input type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
        </Field>
        <Field label={t('Phí hư hỏng')}>{money(f.damageFee, (n) => setF({ ...f, damageFee: n }))}</Field>
        <Field label={t('Tình trạng khi trả')} className="sm:col-span-2">
          <Input value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })} />
        </Field>
        <MethodField v={f.method} on={(method) => setF({ ...f, method })} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.toRepair} onChange={(e) => setF({ ...f, toRepair: e.target.checked })} />
          {t('Chuyển sang Đang sửa')}
        </label>
      </div>
      <div className="mt-3 rounded-md bg-slate-50 p-3 text-sm">
        <div>{t('Tiền thuê: {v}', { v: fmtVnd(fee) })}</div>
        <div>{t('Tiền cọc đã nhận: {v}', { v: fmtVnd(r.deposit) })}</div>
        <div className="font-semibold">{net >= 0 ? t('Trả lại khách: {v}', { v: fmtVnd(net) }) : t('Khách trả thêm: {v}', { v: fmtVnd(-net) })}</div>
      </div>
    </Modal>
  );
}

function SellDialog({ v, onClose }: { v: InstrumentDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const [key] = useState(newKey);
  const [f, setF] = useState({ studentId: '', buyerName: '', price: v.salePrice, discount: 0, discountReason: '', method: 'cash' as PayMethod, note: '' });
  const save = async () => (await run(() => api.post('/instruments/sell', { ...f, clientKey: key, instrumentId: v.id, studentId: f.studentId || null }), t('Đã bán'))) && onClose();
  return (
    <Modal open onClose={onClose} title={t('Bán {n}', { n: `${v.code} · ${v.name}` })} footer={<Foot busy={busy} onClose={onClose} onSave={() => void save()} label={t('Bán {v}', { v: fmtVnd(f.price - f.discount) })} disabled={!f.studentId && !f.buyerName.trim()} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Học viên')}>
          <StudentPick value={f.studentId} onPick={(s) => setF({ ...f, studentId: s.id, buyerName: s.name })} />
        </Field>
        <Field label={t('Hoặc người mua khác')}>
          <Input value={f.buyerName} onChange={(e) => setF({ ...f, buyerName: e.target.value, studentId: '' })} />
        </Field>
        <Field label={t('Giá bán')}>{money(f.price, (n) => setF({ ...f, price: n }))}</Field>
        <Field label={t('Giảm giá (đồng)')}>{money(f.discount, (n) => setF({ ...f, discount: n }))}</Field>
        {f.discount > 0 && (
          <Field label={t('Lý do giảm giá')} className="sm:col-span-2">
            <Input value={f.discountReason} onChange={(e) => setF({ ...f, discountReason: e.target.value })} />
          </Field>
        )}
        <MethodField v={f.method} on={(method) => setF({ ...f, method })} />
      </div>
    </Modal>
  );
}
