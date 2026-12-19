// SPDX-License-Identifier: GPL-3.0-or-later
// Danh mục: khóa học theo nhạc cụ, gói buổi (8/12/24 buổi, hạn dùng), cấp giáo viên, phòng học / phòng tập, chi nhánh.
import { useState } from 'react';
import { FEE_MODE_LABELS, FEE_MODES, INSTRUMENT_SUGGESTIONS, type BranchDto, type CourseDto, type FeeMode, type GradeDto, type PackageDto, type RoomDto } from '@music/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, Tabs, Textarea } from '../components/ui.tsx';
import { parseMoney, useAct, useCatalog } from '../components/edu.tsx';

export default function Catalog() {
  const can = useApp((s) => s.can)('catalog.manage');
  const cat = useCatalog();
  const [tab, setTab] = useState<'courses' | 'packages' | 'grades' | 'rooms' | 'branches'>('courses');
  const [edit, setEdit] = useState<
    | { kind: 'course'; v: CourseDto | null }
    | { kind: 'package'; v: PackageDto | null }
    | { kind: 'grade'; v: GradeDto | null }
    | { kind: 'room'; v: RoomDto | null }
    | { kind: 'branch'; v: BranchDto | null }
    | null
  >(null);
  if (!cat.ready) return <Loading />;
  const add = () =>
    setEdit(
      tab === 'courses'
        ? { kind: 'course', v: null }
        : tab === 'packages'
          ? { kind: 'package', v: null }
          : tab === 'grades'
            ? { kind: 'grade', v: null }
            : tab === 'rooms'
              ? { kind: 'room', v: null }
              : { kind: 'branch', v: null },
    );
  return (
    <div>
      <PageHeader title={t('Khóa, gói buổi và phòng')} actions={can && <Button data-tour="catalog-add" onClick={add}>{t('+ Thêm')}</Button>} />
      <Tabs
        tour="catalog-tabs"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'courses', label: t('Khóa học ({n})', { n: cat.courses.length }) },
          { id: 'packages', label: t('Gói buổi ({n})', { n: cat.packages.length }) },
          { id: 'grades', label: t('Cấp giáo viên ({n})', { n: cat.grades.length }) },
          { id: 'rooms', label: t('Phòng học ({n})', { n: cat.rooms.length }) },
          { id: 'branches', label: t('Chi nhánh ({n})', { n: cat.branches.length }) },
        ]}
      />
      <Card tour="catalog-list">
        <div className="divide-y divide-slate-100">
          {tab === 'courses' &&
            cat.courses.map((c) => (
              <button key={c.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'course', v: c })} className="flex w-full flex-wrap items-center gap-3 py-2 text-left hover:bg-slate-50">
                <div className="flex-1">
                  <div className="font-medium">
                    {c.code && `${c.code} · `}
                    {c.name} {!c.active && <Badge>{t('Ngừng mở')}</Badge>}
                  </div>
                  <div className="text-xs text-slate-500">
                    {c.instrument && `${c.instrument} · `}
                    {c.level && `${c.level} · `}
                    {t('{n} buổi × {m} phút', { n: c.totalSessions, m: c.sessionMinutes })}
                  </div>
                </div>
                <div className="w-40 text-right text-sm tabular">
                  {fmtVnd(c.fee)}
                  <div className="text-xs text-slate-500">{t(FEE_MODE_LABELS[c.feeMode])}</div>
                </div>
              </button>
            ))}
          {tab === 'packages' &&
            cat.packages.map((p) => (
              <button key={p.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'package', v: p })} className="flex w-full flex-wrap items-center gap-3 py-2 text-left hover:bg-slate-50">
                <div className="flex-1">
                  <div className="font-medium">
                    {p.name} {!p.active && <Badge>{t('Ngừng bán')}</Badge>}
                  </div>
                  <div className="text-xs text-slate-500">
                    {p.courseName} · {t('{n} buổi × {m} phút', { n: p.sessions, m: p.sessionMinutes })} · {p.validDays ? t('hạn {n} ngày', { n: p.validDays }) : t('không hạn')}
                  </div>
                </div>
                <div className="w-40 text-right text-sm tabular">
                  {fmtVnd(p.price)}
                  <div className="text-xs text-slate-500">{t('{v}/buổi', { v: fmtVnd(Math.round(p.price / p.sessions)) })}</div>
                </div>
              </button>
            ))}
          {tab === 'grades' &&
            cat.grades.map((g) => (
              <button key={g.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'grade', v: g })} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <span className="flex-1 font-medium">
                  {g.name} {!g.active && <Badge>{t('Ngừng dùng')}</Badge>}
                </span>
                <span className="w-32 text-sm text-slate-600">{t('{n} giáo viên', { n: g.teachers })}</span>
                <span className="w-48 text-right text-sm tabular">{t('{v} / buổi 60 phút', { v: fmtVnd(g.rate) })}</span>
              </button>
            ))}
          {tab === 'rooms' &&
            cat.rooms.map((r) => (
              <button key={r.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'room', v: r })} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <span className="flex-1">
                  <span className="font-medium">{r.name}</span> {!r.active && <Badge>{t('Ngừng dùng')}</Badge>}{' '}
                  {r.rentable && <Badge color="violet">{t('Cho thuê {v}/giờ', { v: fmtVnd(r.hourlyRate) })}</Badge>}
                  {r.equipment && <span className="block text-xs text-slate-500">{r.equipment}</span>}
                </span>
                <span className="w-40 text-sm text-slate-600">{r.branchName}</span>
                <span className="w-28 text-right text-sm">{r.capacity ? t('{n} chỗ', { n: r.capacity }) : '—'}</span>
              </button>
            ))}
          {tab === 'branches' &&
            cat.branches.map((b) => (
              <button key={b.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'branch', v: b })} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <span className="flex-1 font-medium">
                  {b.name} {!b.active && <Badge>{t('Ngừng hoạt động')}</Badge>}
                </span>
                <span className="text-sm text-slate-600">{b.address}</span>
              </button>
            ))}
        </div>
      </Card>
      {edit?.kind === 'course' && <CourseForm v={edit.v} onClose={() => setEdit(null)} />}
      {edit?.kind === 'package' && <PackageForm v={edit.v} courses={cat.courses} onClose={() => setEdit(null)} />}
      {edit?.kind === 'grade' && <GradeForm v={edit.v} onClose={() => setEdit(null)} />}
      {edit?.kind === 'room' && <RoomForm v={edit.v} branches={cat.branches} onClose={() => setEdit(null)} />}
      {edit?.kind === 'branch' && <BranchForm v={edit.v} onClose={() => setEdit(null)} />}
    </div>
  );
}

function Dialog({ title, busy, onClose, onSave, children }: { title: string; busy: boolean; onClose: () => void; onSave: () => void; children: React.ReactNode }) {
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={onSave}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </Modal>
  );
}

const Active = ({ v, on, label }: { v: boolean; on: (v: boolean) => void; label: string }) => (
  <label className="flex items-center gap-2 text-sm sm:col-span-2">
    <input type="checkbox" checked={v} onChange={(e) => on(e.target.checked)} />
    {label}
  </label>
);

function CourseForm({ v, onClose }: { v: CourseDto | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({
    code: v?.code ?? '',
    name: v?.name ?? '',
    level: v?.level ?? '',
    instrument: v?.instrument ?? '',
    totalSessions: v?.totalSessions ?? 12,
    sessionMinutes: v?.sessionMinutes ?? 45,
    feeMode: (v?.feeMode ?? 'session') as FeeMode,
    fee: v?.fee ?? 0,
    description: v?.description ?? '',
    active: v?.active ?? true,
  });
  const save = async () => (await run(() => (v ? api.put(`/courses/${v.id}`, f) : api.post('/courses', f)), t('Đã lưu khóa học'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa khóa học') : t('Thêm khóa học')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Mã khóa')}>
        <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="PIANO-CB" />
      </Field>
      <Field label={t('Trình độ')}>
        <Input value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })} />
      </Field>
      <Field label={t('Nhạc cụ')}>
        <Input list="instrument-list" value={f.instrument} onChange={(e) => setF({ ...f, instrument: e.target.value })} />
        <InstrumentList />
      </Field>
      <Field label={t('Tên khóa học')}>
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label={t('Số buổi')}>
        <Input type="number" value={f.totalSessions} onChange={(e) => setF({ ...f, totalSessions: Number(e.target.value) })} />
      </Field>
      <Field label={t('Phút mỗi buổi')}>
        <Input type="number" value={f.sessionMinutes} onChange={(e) => setF({ ...f, sessionMinutes: Number(e.target.value) })} />
      </Field>
      <Field label={t('Cách thu học phí')}>
        <Select value={f.feeMode} onChange={(e) => setF({ ...f, feeMode: e.target.value as FeeMode })}>
          {FEE_MODES.map((m) => (
            <option key={m} value={m}>
              {t(FEE_MODE_LABELS[m])}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('Học phí')}>
        <Input inputMode="numeric" value={f.fee.toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, fee: parseMoney(e.target.value) })} />
      </Field>
      <Field label={t('Mô tả')} className="sm:col-span-2">
        <Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </Field>
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang mở tuyển sinh')} />
    </Dialog>
  );
}

function RoomForm({ v, branches, onClose }: { v: RoomDto | null; branches: BranchDto[]; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({
    branchId: v?.branchId ?? branches[0]?.id ?? '',
    name: v?.name ?? '',
    capacity: v?.capacity ?? 2,
    rentable: v?.rentable ?? false,
    hourlyRate: v?.hourlyRate ?? 0,
    equipment: v?.equipment ?? '',
    active: v?.active ?? true,
  });
  const save = async () => (await run(() => (v ? api.put(`/rooms/${v.id}`, f) : api.post('/rooms', f)), t('Đã lưu phòng học'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa phòng học') : t('Thêm phòng học')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Tên phòng')}>
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label={t('Sức chứa')}>
        <Input type="number" value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} />
      </Field>
      <Field label={t('Chi nhánh')} className="sm:col-span-2">
        <Select value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value })}>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('Nhạc cụ, thiết bị trong phòng')} className="sm:col-span-2">
        <Input value={f.equipment} onChange={(e) => setF({ ...f, equipment: e.target.value })} placeholder={t('Piano cơ, loa, giá nhạc')} />
      </Field>
      <Active v={f.rentable} on={(rentable) => setF({ ...f, rentable })} label={t('Cho thuê phòng tập theo giờ')} />
      {f.rentable && (
        <Field label={t('Giá thuê mỗi giờ')}>
          <Input inputMode="numeric" value={f.hourlyRate.toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, hourlyRate: parseMoney(e.target.value) })} />
        </Field>
      )}
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang dùng')} />
    </Dialog>
  );
}

export function InstrumentList() {
  return (
    <datalist id="instrument-list">
      {INSTRUMENT_SUGGESTIONS.map((x) => (
        <option key={x} value={x} />
      ))}
    </datalist>
  );
}

function PackageForm({ v, courses, onClose }: { v: PackageDto | null; courses: CourseDto[]; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ courseId: v?.courseId ?? courses[0]?.id ?? '', name: v?.name ?? '', sessions: v?.sessions ?? 12, validDays: v?.validDays ?? 90, price: v?.price ?? 0, active: v?.active ?? true });
  const save = async () => (await run(() => (v ? api.put(`/packages/${v.id}`, f) : api.post('/packages', f)), t('Đã lưu gói buổi'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa gói buổi') : t('Thêm gói buổi')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Khóa học')} className="sm:col-span-2">
        <Select value={f.courseId} onChange={(e) => setF({ ...f, courseId: e.target.value })}>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('Tên gói')} className="sm:col-span-2">
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t('Gói 12 buổi')} />
      </Field>
      <Field label={t('Số buổi')}>
        <div className="flex gap-1">
          <Input type="number" value={f.sessions} onChange={(e) => setF({ ...f, sessions: Number(e.target.value) })} />
          {[8, 12, 24].map((n) => (
            <Button key={n} size="sm" variant="secondary" onClick={() => setF({ ...f, sessions: n, validDays: n * 7 + 6, name: f.name || t('Gói {n} buổi', { n }) })}>
              {n}
            </Button>
          ))}
        </div>
      </Field>
      <Field label={t('Hạn dùng (ngày, 0 = không hạn)')}>
        <Input type="number" value={f.validDays} onChange={(e) => setF({ ...f, validDays: Number(e.target.value) })} />
      </Field>
      <Field label={t('Giá gói')} className="sm:col-span-2" hint={f.sessions > 0 ? t('{v}/buổi', { v: fmtVnd(Math.round(f.price / f.sessions)) }) : undefined}>
        <Input inputMode="numeric" value={f.price.toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, price: parseMoney(e.target.value) })} />
      </Field>
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang bán')} />
    </Dialog>
  );
}

function GradeForm({ v, onClose }: { v: GradeDto | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ name: v?.name ?? '', rate: v?.rate ?? 0, sort: v?.sort ?? 0, active: v?.active ?? true });
  const save = async () => (await run(() => (v ? api.put(`/grades/${v.id}`, f) : api.post('/grades', f)), t('Đã lưu cấp giáo viên'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa cấp giáo viên') : t('Thêm cấp giáo viên')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Tên cấp')}>
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t('Cấp 1')} />
      </Field>
      <Field label={t('Thứ tự')}>
        <Input type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: Number(e.target.value) })} />
      </Field>
      <Field label={t('Tiền dạy một buổi 60 phút')} className="sm:col-span-2" hint={t('Buổi 45 phút tính 75%, buổi 90 phút tính 150%.')}>
        <Input inputMode="numeric" value={f.rate.toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, rate: parseMoney(e.target.value) })} />
      </Field>
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang dùng')} />
    </Dialog>
  );
}

function BranchForm({ v, onClose }: { v: BranchDto | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ name: v?.name ?? '', address: v?.address ?? '', active: v?.active ?? true });
  const save = async () => (await run(() => (v ? api.put(`/branches/${v.id}`, f) : api.post('/branches', f)), t('Đã lưu chi nhánh'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa chi nhánh') : t('Thêm chi nhánh')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Tên chi nhánh')} className="sm:col-span-2">
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label={t('Địa chỉ')} className="sm:col-span-2">
        <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
      </Field>
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang hoạt động')} />
    </Dialog>
  );
}
