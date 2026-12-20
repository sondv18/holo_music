// SPDX-License-Identifier: GPL-3.0-or-later
// Thành phần dùng chung của lõi giáo dục: hộp thoại buổi học (điểm danh, đổi lịch, hủy, học bù),
// ghi danh, thao tác ghi danh (bảo lưu, chuyển lớp, thôi học), phiếu thu, biểu mẫu lớp / học viên.
import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  ATT_LABELS,
  ATT_STATUSES,
  CLASS_KIND_LABELS,
  CLASS_KINDS,
  CANCEL_CAUSE_LABELS,
  ENROLL_STATUS_LABELS,
  FEE_MODE_LABELS,
  FEE_MODES,
  PAY_METHOD_LABELS,
  PAY_METHODS,
  STUDENT_STATUS_LABELS,
  STUDENT_STATUSES,
  INSTRUMENT_SUGGESTIONS,
  minToHm,
  type AttStatus,
  type BranchDto,
  type ClassDto,
  type ClassKind,
  type CourseDto,
  type EnrollmentDto,
  type FeeMode,
  type GradeDto,
  type PackageDto,
  type PatternItem,
  type PayMethod,
  type PaymentDto,
  type RoomDto,
  type SessionDetailDto,
  type StaffDto,
  type StudentDto,
} from '@music/shared';
import { api, errMsg } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtVnd, todayIso } from '../lib/format.ts';
import { newKey } from '../lib/live.ts';
import { printUrl } from '../lib/print.ts';
import { toast, useApp } from '../lib/store.ts';
import { Badge, Button, Field, Input, Loading, Modal, Select, Textarea, TimeInput, cx } from './ui.tsx';
import { QrImage } from './QrImage.tsx';

export const WEEKDAYS: Record<number, string> = { 1: 'Thứ 2', 2: 'Thứ 3', 3: 'Thứ 4', 4: 'Thứ 5', 5: 'Thứ 6', 6: 'Thứ 7', 7: 'Chủ nhật' };
export const ATT_COLORS: Record<AttStatus, string> = { present: 'emerald', late: 'amber', excused: 'blue', absent: 'red' };
export const ENROLL_COLORS: Record<string, string> = { active: 'emerald', reserved: 'amber', transferred: 'violet', withdrawn: 'slate', completed: 'blue' };
export const CLASS_STATUS_LABELS: Record<string, string> = { planned: 'Sắp mở', open: 'Đang học', finished: 'Đã kết thúc', cancelled: 'Đã hủy' };
export const CLASS_COLORS: Record<string, string> = { planned: 'amber', open: 'emerald', finished: 'blue', cancelled: 'slate' };

/** Số tiền nhập tay: bỏ dấu chấm / phẩy ngăn cách. */
export const parseMoney = (s: string): number => Number(s.replace(/[^\d-]/g, '')) || 0;

/** Chạy một thao tác gọi API: bật trạng thái chờ, báo lỗi, tải lại dữ liệu liên quan. */
export function useAct() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
    setBusy(true);
    try {
      const r = await fn();
      if (ok) toast(ok, 'ok');
      for (const k of ['sessions', 'session', 'classes', 'class', 'enrollments', 'students', 'student', 'debts', 'payments', 'courses', 'rooms', 'branches', 'audit', 'packages', 'grades', 'staff', 'instruments', 'rentals', 'bookings', 'roomday', 'cash', 'report'])
        void qc.invalidateQueries({ queryKey: [k] });
      return r;
    } catch (e) {
      toast(errMsg(e), 'error');
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** Danh mục dùng cho các ô chọn. */
export function useCatalog() {
  const courses = useQuery({ queryKey: ['courses'], queryFn: () => api.get<CourseDto[]>('/courses') });
  const branches = useQuery({ queryKey: ['branches'], queryFn: () => api.get<BranchDto[]>('/branches') });
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: () => api.get<RoomDto[]>('/rooms') });
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffDto[]>('/staff') });
  const packages = useQuery({ queryKey: ['packages'], queryFn: () => api.get<PackageDto[]>('/packages') });
  const grades = useQuery({ queryKey: ['grades'], queryFn: () => api.get<GradeDto[]>('/grades') });
  return {
    packages: packages.data ?? [],
    grades: grades.data ?? [],
    courses: courses.data ?? [],
    branches: branches.data ?? [],
    rooms: rooms.data ?? [],
    teachers: (staff.data ?? []).filter((s) => s.isTeacher && s.active),
    ready: !!courses.data && !!branches.data && !!rooms.data && !!staff.data && !!packages.data && !!grades.data,
  };
}

/** Hộp thoại nhập lý do (hủy, đổi, hoàn…), có thể thêm ô khác qua children. */
export function ReasonDialog({ title, label, onClose, onSubmit, busy, children, danger }: { title: ReactNode; label?: string; onClose: () => void; onSubmit: (reason: string) => void; busy?: boolean; children?: ReactNode; danger?: boolean }) {
  const [reason, setReason] = useState('');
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
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} disabled={!reason.trim()} onClick={() => onSubmit(reason.trim())}>
            {t('Xác nhận')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {children}
        <Field label={label ?? t('Lý do')}>
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </Field>
        <p className="text-xs text-slate-500">{t('Lý do được ghi vào nhật ký thao tác cùng tên người làm và thời điểm.')}</p>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- buổi học

export function SessionModal({ id, onClose }: { id: string; onClose: () => void }) {
  const can = useApp((s) => s.can);
  const q = useQuery({ queryKey: ['session', id], queryFn: () => api.get<SessionDetailDto>(`/sessions/${id}`) });
  const [mode, setMode] = useState<'view' | 'edit' | 'cancel' | 'makeup'>('view');
  if (!q.data)
    return (
      <Modal open onClose={onClose} title={t('Buổi học')}>
        <Loading />
      </Modal>
    );
  const s = q.data;
  if (mode === 'edit') return <SessionEdit s={s} onClose={() => setMode('view')} />;
  if (mode === 'cancel') return <SessionCancel s={s} onClose={() => setMode('view')} />;
  if (mode === 'makeup') return <MakeupPicker s={s} onClose={() => setMode('view')} />;
  const manage = can('class.manage') && s.status !== 'cancelled';
  return (
    <Modal open onClose={onClose} wide title={`${s.classCode} · ${t('Buổi {n}', { n: s.seq })} · ${fmtDate(s.day)} ${minToHm(s.startMin)}–${minToHm(s.endMin)}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span>{s.className}</span>
        <span>· {s.roomName ?? t('Chưa xếp phòng')}</span>
        <span>· {s.teacherName ?? t('Chưa có giáo viên')}</span>
        {s.kind !== 'regular' && <Badge color="violet">{s.kind === 'makeup' ? t('Buổi học bù') : t('Buổi thêm')}</Badge>}
        {s.status === 'done' && <Badge color="emerald">{t('Đã dạy')}</Badge>}
        {s.status === 'cancelled' && <Badge color="red">{t('Đã hủy')}</Badge>}
        {s.locked && <Badge color="slate">{t('Kỳ lương đã khóa')}</Badge>}
      </div>
      {s.status === 'cancelled' ? (
        <div className="space-y-3">
          <p className="text-sm text-red-700">
            {s.cancelCause && <b className="font-semibold">{t(CANCEL_CAUSE_LABELS[s.cancelCause as keyof typeof CANCEL_CAUSE_LABELS] ?? s.cancelCause)}: </b>}
            {t('Lý do hủy: {r}', { r: s.cancelReason ?? '' })}
          </p>
          {s.roster.some((r) => r.attendanceId) && <NoticeList s={s} />}
        </div>
      ) : (
        <AttendanceForm s={s} />
      )}
      {manage && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {s.status === 'scheduled' && (
            <Button variant="outline" size="sm" onClick={() => setMode('edit')}>
              {t('Đổi lịch')}
            </Button>
          )}
          {s.status === 'scheduled' && (
            <Button variant="outline" size="sm" onClick={() => setMode('cancel')}>
              {t('Hủy buổi')}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setMode('makeup')}>
            {t('Xếp học bù vào buổi này')}
          </Button>
        </div>
      )}
    </Modal>
  );
}

function AttendanceForm({ s }: { s: SessionDetailDto }) {
  const { busy, run } = useAct();
  const [items, setItems] = useState(() => new Map(s.roster.map((r) => [r.studentId, { status: r.status, note: r.note }])));
  const [content, setContent] = useState(s.content);
  const [homework, setHomework] = useState(s.homework);
  const set = (sid: string, v: Partial<{ status: AttStatus | null; note: string }>) => setItems((m) => new Map(m).set(sid, { ...m.get(sid)!, ...v }));
  const allPresent = () => setItems((m) => new Map([...m].map(([k, v]) => [k, { ...v, status: v.status ?? 'present' }])));
  const future = s.day > todayIso();
  const save = () =>
    run(
      () =>
        api.put(`/sessions/${s.id}/attendance`, {
          items: [...items].filter(([, v]) => v.status).map(([studentId, v]) => ({ studentId, status: v.status, note: v.note })),
          content,
          homework,
        }),
      t('Đã lưu điểm danh'),
    );
  const removeMakeup = (aid: string) => run(() => api.del(`/sessions/${s.id}/makeup/${aid}`), t('Đã bỏ lịch học bù'));
  const can = useApp((x) => x.can);
  const [notice, setNotice] = useState<string | null>(null);
  const [makeup, setMakeup] = useState<string | null>(null);
  return (
    <div>
      {notice && <NoticeDialog s={s} studentId={notice} onClose={() => setNotice(null)} />}
      {makeup && <MakeupSessionDialog s={s} attendanceId={makeup} onClose={() => setMakeup(null)} />}
      {s.roster.length === 0 ? (
        <p className="text-sm text-slate-500">{t('Buổi này chưa có học viên.')}</p>
      ) : (
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {s.roster.map((r) => {
            const v = items.get(r.studentId)!;
            return (
              <div key={r.studentId} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <div className="min-w-40 flex-1">
                  <div className="font-medium">
                    {r.studentName} <span className="text-xs text-slate-400">{r.studentCode}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {r.makeupInfo && <span className="mr-2 text-violet-700">{t('Học bù: {x}', { x: r.makeupInfo })}</span>}
                    {r.remaining !== null && t('Còn {n} buổi', { n: r.remaining })}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {ATT_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={!s.canMark || future}
                      onClick={() => set(r.studentId, { status: v.status === st ? null : st })}
                      className={cx(
                        'rounded-md border px-2 py-1 text-xs font-medium disabled:opacity-50',
                        v.status === st ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400',
                      )}
                    >
                      {t(ATT_LABELS[st])}
                    </button>
                  ))}
                </div>
                <Input className="h-8 w-40" placeholder={t('Ghi chú')} value={v.note} disabled={!s.canMark || future} onChange={(e) => set(r.studentId, { note: e.target.value })} />
                {s.status === 'scheduled' && !r.attendanceId && (can('attendance.mark') || can('class.manage')) && (
                  <Button size="xs" variant="outline" onClick={() => setNotice(r.studentId)}>
                    {t('Báo nghỉ')}
                  </Button>
                )}
                {r.status === 'excused' && r.attendanceId && can('class.manage') && (
                  <Button size="xs" variant="outline" onClick={() => setMakeup(r.attendanceId)}>
                    {t('Xếp buổi bù')}
                  </Button>
                )}
                {r.makeupOf && !r.attendanceId && s.canMark && (
                  <Button size="xs" variant="ghost" onClick={() => void removeMakeup(r.makeupOf!)}>
                    {t('Bỏ học bù')}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label={t('Nội dung buổi học')}>
          <Textarea rows={2} value={content} disabled={!s.canMark} onChange={(e) => setContent(e.target.value)} />
        </Field>
        <Field label={t('Bài tập về nhà')}>
          <Textarea rows={2} value={homework} disabled={!s.canMark} onChange={(e) => setHomework(e.target.value)} />
        </Field>
      </div>
      {s.canMark && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          {future && <span className="mr-auto text-xs text-amber-700">{t('Chưa tới ngày học, chưa điểm danh được.')}</span>}
          {!future && s.roster.length > 0 && (
            <Button variant="outline" onClick={allPresent}>
              {t('Tất cả có mặt')}
            </Button>
          )}
          <Button loading={busy} disabled={future && s.roster.length > 0} onClick={() => void save()}>
            {t('Lưu điểm danh')}
          </Button>
        </div>
      )}
    </div>
  );
}

function SessionEdit({ s, onClose }: { s: SessionDetailDto; onClose: () => void }) {
  const cat = useCatalog();
  const { busy, run } = useAct();
  const [f, setF] = useState({ day: s.day, start: minToHm(s.startMin), minutes: s.endMin - s.startMin, roomId: s.roomId ?? '', teacherId: s.teacherId ?? '', reason: '' });
  const save = async () => {
    const r = await run(() => api.put(`/sessions/${s.id}`, { ...f, roomId: f.roomId || null, teacherId: f.teacherId || null }), t('Đã đổi lịch buổi học'));
    if (r) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Đổi lịch buổi {n}', { n: s.seq })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Quay lại')}
          </Button>
          <Button loading={busy} disabled={!f.reason.trim()} onClick={() => void save()}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('Ngày')}>
          <Input type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
        </Field>
        <Field label={t('Giờ bắt đầu')}>
          <TimeInput value={f.start} onChange={(v) => setF({ ...f, start: v })} />
        </Field>
        <Field label={t('Số phút')}>
          <Input type="number" value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })} />
        </Field>
        <Field label={t('Phòng')} className="sm:col-span-3">
          <Select value={f.roomId} onChange={(e) => setF({ ...f, roomId: e.target.value })}>
            <option value="">{t('Chưa xếp phòng')}</option>
            {cat.rooms
              .filter((r) => r.active && r.branchId === s.branchId)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t('Giáo viên')} className="sm:col-span-3">
          <Select value={f.teacherId} onChange={(e) => setF({ ...f, teacherId: e.target.value })}>
            <option value="">{t('Chưa có giáo viên')}</option>
            {cat.teachers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Lý do đổi lịch')} className="sm:col-span-3">
          <Textarea rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Field>
      </div>
      <p className="mt-2 text-xs text-slate-500">{t('Phần mềm chặn nếu phòng hoặc giáo viên đã có buổi khác trùng giờ.')}</p>
    </Modal>
  );
}

function SessionCancel({ s, onClose }: { s: SessionDetailDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const [rep, setRep] = useState(true);
  const [cause, setCause] = useState<'teacher' | 'center' | 'other'>('teacher');
  return (
    <ReasonDialog
      title={t('Hủy buổi {n}', { n: s.seq })}
      label={t('Lý do hủy buổi')}
      busy={busy}
      danger
      onClose={onClose}
      onSubmit={async (reason) => {
        const r = await run(() => api.post(`/sessions/${s.id}/cancel`, { reason, cause, addReplacement: rep }), t('Đã hủy buổi học'));
        if (r) onClose();
      }}
    >
      <Field label={t('Nguyên nhân')}>
        <Select value={cause} onChange={(e) => setCause(e.target.value as typeof cause)}>
          {(['teacher', 'center', 'other'] as const).map((c) => (
            <option key={c} value={c}>
              {t(CANCEL_CAUSE_LABELS[c])}
            </option>
          ))}
        </Select>
      </Field>
      {cause === 'teacher' ? (
        <p className="text-sm text-slate-600">{t('Giáo viên nghỉ: học viên không bị trừ buổi, phần mềm tự thêm một buổi bù ở cuối lịch (hạn gói kéo theo nếu cần).')}</p>
      ) : (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={rep} onChange={(e) => setRep(e.target.checked)} />
          {t('Thêm một buổi bù ở cuối lịch để lớp vẫn đủ số buổi')}
        </label>
      )}
      <p className="text-xs text-slate-500">{t('Học viên tự báo nghỉ thì dùng nút Báo nghỉ ở từng học viên, không hủy buổi ở đây.')}</p>
    </ReasonDialog>
  );
}

/** Danh sách học viên đã báo nghỉ của buổi đã hủy (lớp 1-1 báo nghỉ đúng hạn): xếp buổi bù từ đây. */
function NoticeList({ s }: { s: SessionDetailDto }) {
  const can = useApp((x) => x.can);
  const [makeup, setMakeup] = useState<string | null>(null);
  return (
    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
      {makeup && <MakeupSessionDialog s={s} attendanceId={makeup} onClose={() => setMakeup(null)} />}
      {s.roster
        .filter((r) => r.attendanceId)
        .map((r) => (
          <div key={r.studentId} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
            <span className="flex-1 font-medium">{r.studentName}</span>
            {r.status && <Badge color={ATT_COLORS[r.status]}>{t(ATT_LABELS[r.status])}</Badge>}
            <span className="text-xs text-slate-500">{r.note}</span>
            {r.status === 'excused' && can('class.manage') && (
              <Button size="xs" variant="outline" onClick={() => setMakeup(r.attendanceId)}>
                {t('Xếp buổi bù')}
              </Button>
            )}
          </div>
        ))}
    </div>
  );
}

/** BR-M06/M07: ghi nhận học viên báo nghỉ; phần mềm tự xét đúng hạn hay muộn theo Cài đặt. */
function NoticeDialog({ s, studentId, onClose }: { s: SessionDetailDto; studentId: string; onClose: () => void }) {
  const { busy, run } = useAct();
  const r = s.roster.find((x) => x.studentId === studentId)!;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const [at, setAt] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`);
  const [note, setNote] = useState('');
  const submit = async () => {
    const ms = new Date(at).getTime();
    const res = await run(() => api.post(`/sessions/${s.id}/notice`, { studentId, at: Number.isFinite(ms) ? ms : undefined, note }), t('Đã ghi nhận báo nghỉ'));
    if (res) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Báo nghỉ: {n}', { n: r.studentName })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={() => void submit()}>
            {t('Ghi nhận')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label={t('Thời điểm học viên báo')} hint={t('Báo trước giờ học đủ số giờ trong Cài đặt thì được học bù, không trừ buổi; báo muộn thì trừ buổi.')}>
          <div className="flex gap-2">
            <Input type="date" className="w-44" value={at.slice(0, 10)} onChange={(e) => setAt(`${e.target.value}T${at.slice(11, 16)}`)} />
            <TimeInput step={1} className="w-36" value={at.slice(11, 16)} onChange={(v) => setAt(`${at.slice(0, 10)}T${v}`)} />
          </div>
        </Field>
        <Field label={t('Ghi chú')}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

/** BR-M08: xếp một buổi bù riêng cho buổi vắng có phép (trong hạn học bù, chống trùng phòng / giáo viên). */
function MakeupSessionDialog({ s, attendanceId, onClose }: { s: SessionDetailDto; attendanceId: string; onClose: () => void }) {
  const cat = useCatalog();
  const { busy, run } = useAct();
  const [f, setF] = useState({ day: todayIso() > s.day ? todayIso() : s.day, start: minToHm(s.startMin), minutes: s.endMin - s.startMin, roomId: s.roomId ?? '', teacherId: s.teacherId ?? '' });
  const save = async () => {
    const r = await run(() => api.post(`/attendance/${attendanceId}/makeup-session`, { ...f, roomId: f.roomId || null, teacherId: f.teacherId || null }), t('Đã xếp buổi bù'));
    if (r) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Xếp buổi bù')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('Ngày')}>
          <Input type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
        </Field>
        <Field label={t('Giờ bắt đầu')}>
          <TimeInput value={f.start} onChange={(v) => setF({ ...f, start: v })} />
        </Field>
        <Field label={t('Số phút')}>
          <Input type="number" value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })} />
        </Field>
        <Field label={t('Phòng')} className="sm:col-span-3">
          <Select value={f.roomId} onChange={(e) => setF({ ...f, roomId: e.target.value })}>
            <option value="">{t('Chưa xếp phòng')}</option>
            {cat.rooms
              .filter((r) => r.active && r.branchId === s.branchId)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t('Giáo viên')} className="sm:col-span-3">
          <Select value={f.teacherId} onChange={(e) => setF({ ...f, teacherId: e.target.value })}>
            <option value="">{t('Chưa có giáo viên')}</option>
            {cat.teachers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="mt-2 text-xs text-slate-500">{t('Buổi bù phải trong hạn học bù (Cài đặt) và trước ngày hết hạn gói.')}</p>
    </Modal>
  );
}

function MakeupPicker({ s, onClose }: { s: SessionDetailDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const q = useQuery({
    queryKey: ['session', s.id, 'makeup'],
    queryFn: () => api.get<{ attendanceId: string; studentName: string; studentCode: string; from: string }[]>(`/sessions/${s.id}/makeup-candidates`),
  });
  return (
    <Modal open onClose={onClose} title={t('Xếp học bù vào buổi {n} lớp {c}', { n: s.seq, c: s.classCode })}>
      <p className="mb-2 text-sm text-slate-500">{t('Danh sách buổi vắng có phép cùng khóa học chưa được bù. Mỗi buổi vắng chỉ bù một lần.')}</p>
      {!q.data ? (
        <Loading />
      ) : q.data.length === 0 ? (
        <p className="text-sm text-slate-500">{t('Không có buổi vắng nào cần học bù.')}</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {q.data.map((c) => (
            <div key={c.attendanceId} className="flex items-center gap-2 py-2">
              <div className="flex-1">
                <div className="font-medium">
                  {c.studentName} <span className="text-xs text-slate-400">{c.studentCode}</span>
                </div>
                <div className="text-xs text-slate-500">{t('Vắng buổi {x}', { x: c.from })}</div>
              </div>
              <Button size="sm" loading={busy} onClick={() => void run(() => api.post(`/sessions/${s.id}/makeup`, { attendanceId: c.attendanceId }), t('Đã xếp học bù'))}>
                {t('Xếp vào buổi này')}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- lớp học

export function ClassForm({ c, onClose, onSaved }: { c: ClassDto | null; onClose: () => void; onSaved?: (c: ClassDto) => void }) {
  const cat = useCatalog();
  const { busy, run } = useAct();
  const me = useApp((s) => s.me);
  const [f, setF] = useState(() => ({
    kind: (c?.kind ?? 'group') as ClassKind,
    code: c?.code ?? '',
    name: c?.name ?? '',
    courseId: c?.courseId ?? '',
    branchId: c?.branchId ?? me?.branchId ?? '',
    roomId: c?.roomId ?? '',
    teacherId: c?.teacherId ?? '',
    capacity: c?.capacity ?? 15,
    startDay: c?.startDay ?? todayIso(),
    totalSessions: c?.totalSessions ?? 24,
    sessionMinutes: c?.sessionMinutes ?? 90,
    feeMode: (c?.feeMode ?? 'course') as FeeMode,
    fee: c?.fee ?? 0,
    teacherRate: c?.teacherRate ?? null,
    pattern: (c?.pattern ?? [{ weekday: 2, start: '18:00' }, { weekday: 4, start: '18:00' }]) as PatternItem[],
    status: (c?.status === 'cancelled' ? 'open' : (c?.status ?? 'open')) as 'planned' | 'open' | 'finished',
    note: c?.note ?? '',
  }));
  if (!cat.ready) return null;
  const branchId = f.branchId || cat.branches[0]?.id || '';
  const pickCourse = (id: string) => {
    const co = cat.courses.find((x) => x.id === id);
    setF({ ...f, courseId: id, ...(co && !c ? { totalSessions: co.totalSessions, sessionMinutes: co.sessionMinutes, feeMode: co.feeMode, fee: co.fee, name: f.name || co.name } : {}) });
  };
  const setP = (i: number, v: Partial<PatternItem>) => setF({ ...f, pattern: f.pattern.map((p, j) => (j === i ? { ...p, ...v } : p)) });
  const save = async () => {
    const body = { ...f, branchId, roomId: f.roomId || null, teacherId: f.teacherId || null };
    const r = await run(() => (c ? api.put<ClassDto>(`/classes/${c.id}`, body) : api.post<ClassDto>('/classes', body)), t('Đã lưu lớp học'));
    if (r) {
      onSaved?.(r);
      onClose();
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={c ? t('Sửa lớp {c}', { c: c.code }) : t('Mở lớp mới')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label={t('Khóa học')} className="sm:col-span-2">
          <Select value={f.courseId} onChange={(e) => pickCourse(e.target.value)}>
            <option value="">{t('Chọn khóa học')}</option>
            {cat.courses
              .filter((x) => x.active || x.id === f.courseId)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.code ? `${x.code} · ` : ''}
                  {x.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t('Mã lớp')}>
          <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="TRONG-01" />
        </Field>
        <Field label={t('Hình thức')}>
          <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ClassKind, capacity: e.target.value === 'private' ? 1 : Math.max(f.capacity, 2) })}>
            {CLASS_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(CLASS_KIND_LABELS[k])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Sĩ số tối đa')}>
          <Input type="number" value={f.capacity} disabled={f.kind === 'private'} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} />
        </Field>
        <Field label={t('Tên lớp')} className="sm:col-span-2">
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label={t('Chi nhánh')}>
          <Select value={branchId} onChange={(e) => setF({ ...f, branchId: e.target.value, roomId: '' })} disabled={!!me?.branchId}>
            {cat.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Phòng')}>
          <Select value={f.roomId} onChange={(e) => setF({ ...f, roomId: e.target.value })}>
            <option value="">{t('Chưa xếp phòng')}</option>
            {cat.rooms
              .filter((r) => r.branchId === branchId && (r.active || r.id === f.roomId))
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.capacity ? ` (${r.capacity})` : ''}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t('Giáo viên')} className="sm:col-span-2">
          <Select value={f.teacherId} onChange={(e) => setF({ ...f, teacherId: e.target.value })}>
            <option value="">{t('Chưa có giáo viên')}</option>
            {cat.teachers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Ngày khai giảng')}>
          <Input type="date" value={f.startDay} onChange={(e) => setF({ ...f, startDay: e.target.value })} />
        </Field>
        <Field label={t('Trạng thái')}>
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}>
            {(['planned', 'open', 'finished'] as const).map((s) => (
              <option key={s} value={s}>
                {t(CLASS_STATUS_LABELS[s]!)}
              </option>
            ))}
          </Select>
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
        <Field label={f.feeMode === 'course' ? t('Học phí trọn khóa') : f.feeMode === 'month' ? t('Học phí mỗi tháng') : t('Học phí mỗi buổi')}>
          <Input inputMode="numeric" value={f.fee.toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, fee: parseMoney(e.target.value) })} />
        </Field>
        <Field label={t('Đơn giá dạy riêng của lớp')} hint={t('Để trống: theo đơn giá của giáo viên')} className="sm:col-span-2">
          <Input inputMode="numeric" value={f.teacherRate === null ? '' : f.teacherRate.toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, teacherRate: e.target.value.trim() ? parseMoney(e.target.value) : null })} />
        </Field>
        <div className="sm:col-span-4">
          <div className="mb-1 text-sm font-medium text-slate-700">{t('Lịch học hằng tuần')}</div>
          <div className="flex flex-wrap gap-2">
            {f.pattern.map((p, i) => (
              <div key={i} className="flex items-center gap-1 rounded-lg border border-slate-200 p-1">
                <Select className="h-8 w-28" value={p.weekday} onChange={(e) => setP(i, { weekday: Number(e.target.value) })}>
                  {Object.entries(WEEKDAYS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {t(v)}
                    </option>
                  ))}
                </Select>
                <TimeInput className="w-32" value={p.start} onChange={(v) => setP(i, { start: v })} />
                <Button size="xs" variant="ghost" onClick={() => setF({ ...f, pattern: f.pattern.filter((_, j) => j !== i) })} aria-label={t('Xóa')}>
                  ✕
                </Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setF({ ...f, pattern: [...f.pattern, { weekday: 6, start: '08:00' }] })}>
              {t('+ Thêm ca')}
            </Button>
          </div>
        </div>
        <Field label={t('Ghi chú')} className="sm:col-span-4">
          <Textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- học viên

export function StudentForm({ s, onClose, onSaved }: { s: StudentDto | null; onClose: () => void; onSaved?: (s: StudentDto) => void }) {
  const cat = useCatalog();
  const me = useApp((x) => x.me);
  const { busy, run } = useAct();
  const [f, setF] = useState(() => ({
    name: s?.name ?? '',
    birthDay: s?.birthDay ?? '',
    phone: s?.phone ?? '',
    email: s?.email ?? '',
    school: s?.school ?? '',
    parentName: s?.parentName ?? '',
    parentRelation: s?.parentRelation ?? '',
    parentPhone: s?.parentPhone ?? '',
    branchId: s?.branchId ?? me?.branchId ?? '',
    source: s?.source ?? '',
    level: s?.level ?? '',
    instrument: s?.instrument ?? '',
    goal: s?.goal ?? '',
    status: s?.status ?? 'lead',
    note: s?.note ?? '',
  }));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const body = { ...f, branchId: f.branchId || null };
    const r = await run(() => (s ? api.put<StudentDto>(`/students/${s.id}`, body) : api.post<StudentDto>('/students', body)), t('Đã lưu học viên'));
    if (r) {
      onSaved?.(r);
      onClose();
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={s ? t('Sửa học viên {c}', { c: s.code }) : t('Thêm học viên')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('Họ tên học viên')} className="sm:col-span-2">
          <Input value={f.name} onChange={set('name')} autoFocus />
        </Field>
        <Field label={t('Ngày sinh')}>
          <Input type="date" value={f.birthDay} onChange={set('birthDay')} />
        </Field>
        <Field label={t('Số điện thoại học viên')}>
          <Input value={f.phone} onChange={set('phone')} inputMode="tel" />
        </Field>
        <Field label={t('Email')}>
          <Input value={f.email} onChange={set('email')} />
        </Field>
        <Field label={t('Trường / nơi làm việc')}>
          <Input value={f.school} onChange={set('school')} />
        </Field>
        <Field label={t('Phụ huynh')}>
          <Input value={f.parentName} onChange={set('parentName')} />
        </Field>
        <Field label={t('Quan hệ')}>
          <Input value={f.parentRelation} onChange={set('parentRelation')} placeholder={t('Mẹ, bố…')} />
        </Field>
        <Field label={t('Số điện thoại phụ huynh')}>
          <Input value={f.parentPhone} onChange={set('parentPhone')} inputMode="tel" />
        </Field>
        <Field label={t('Chi nhánh')}>
          <Select value={f.branchId} onChange={set('branchId')} disabled={!!me?.branchId}>
            <option value="">{t('Mọi chi nhánh')}</option>
            {cat.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Nguồn biết đến')}>
          <Input value={f.source} onChange={set('source')} placeholder={t('Facebook, người quen…')} />
        </Field>
        <Field label={t('Nhạc cụ học')}>
          <Input list="student-instruments" value={f.instrument} onChange={set('instrument')} />
          <datalist id="student-instruments">
            {INSTRUMENT_SUGGESTIONS.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </Field>
        <Field label={t('Trình độ')}>
          <Input value={f.level} onChange={set('level')} placeholder={t('Mới bắt đầu, Grade 2…')} />
        </Field>
        <Field label={t('Mục tiêu')}>
          <Input value={f.goal} onChange={set('goal')} placeholder={t('Thi cấp độ, biểu diễn, chơi giải trí…')} />
        </Field>
        <Field label={t('Trạng thái')}>
          <Select value={f.status} onChange={set('status')}>
            {STUDENT_STATUSES.map((x) => (
              <option key={x} value={x}>
                {t(STUDENT_STATUS_LABELS[x])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Ghi chú')} className="sm:col-span-2">
          <Input value={f.note} onChange={set('note')} />
        </Field>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- ghi danh

/** Ghi danh một học viên vào một lớp. Biết sẵn học viên hoặc lớp, chọn phần còn lại. */
export function EnrollDialog({ studentId, classId, onClose }: { studentId?: string; classId?: string; onClose: () => void }) {
  const { busy, run } = useAct();
  const [key] = useState(newKey);
  const [q, setQ] = useState('');
  const [sid, setSid] = useState(studentId ?? '');
  const [cid, setCid] = useState(classId ?? '');
  const [f, setF] = useState({ startDay: todayIso(), sessions: '', discount: 0, discountReason: '', note: '', packageId: '' });
  const cat = useCatalog();
  const students = useQuery({ queryKey: ['students', 'pick', q], queryFn: () => api.get<StudentDto[]>(`/students?q=${encodeURIComponent(q)}`), enabled: !studentId });
  const classes = useQuery({ queryKey: ['classes', 'pick'], queryFn: () => api.get<ClassDto[]>('/classes'), enabled: !classId });
  const cls = useQuery({ queryKey: ['class', cid], queryFn: () => api.get<{ class: ClassDto }>(`/classes/${cid}`), enabled: !!cid });
  const c = cls.data?.class;
  const save = async () => {
    const body = { clientKey: key, studentId: sid, classId: cid, startDay: f.startDay, sessions: f.sessions.trim() ? Number(f.sessions) : undefined, discount: f.discount, discountReason: f.discountReason, note: f.note };
    const r = await run(
      () => (f.packageId ? api.post<EnrollmentDto>('/enrollments/package', { ...body, sessions: undefined, packageId: f.packageId }) : api.post<EnrollmentDto>('/enrollments', body)),
      t('Đã ghi danh'),
    );
    if (r) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Ghi danh')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} disabled={!sid || !cid} onClick={() => void save()}>
            {t('Ghi danh')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {!studentId && (
          <Field label={t('Học viên')}>
            <Input placeholder={t('Tìm tên, mã, số điện thoại…')} value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="mt-1 max-h-40 overflow-y-auto rounded-md border border-slate-200">
              {(students.data ?? []).slice(0, 30).map((s) => (
                <button key={s.id} type="button" onClick={() => setSid(s.id)} className={cx('block w-full px-3 py-1.5 text-left text-sm hover:bg-slate-50', sid === s.id && 'bg-brand-50 font-semibold')}>
                  {s.name} <span className="text-xs text-slate-400">{s.code} {s.phone || s.parentPhone}</span>
                </button>
              ))}
            </div>
          </Field>
        )}
        {!classId && (
          <Field label={t('Lớp')}>
            <Select value={cid} onChange={(e) => setCid(e.target.value)}>
              <option value="">{t('Chọn lớp')}</option>
              {(classes.data ?? [])
                .filter((x) => x.status === 'open' || x.status === 'planned')
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.code} · {x.name} ({x.enrolled}/{x.capacity})
                  </option>
                ))}
            </Select>
          </Field>
        )}
        {c && (
          <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
            {t(FEE_MODE_LABELS[c.feeMode])}: <b className="font-semibold">{fmtVnd(c.fee)}</b> · {t('{n} buổi', { n: c.totalSessions })} · {t('Sĩ số {a}/{b}', { a: c.enrolled, b: c.capacity })}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {c && cat.packages.some((p) => p.active && p.courseId === c.courseId) && (
            <Field label={t('Gói buổi')} className="sm:col-span-2" hint={t('Chọn gói thì giá, số buổi, hạn dùng theo gói.')}>
              <Select value={f.packageId} onChange={(e) => setF({ ...f, packageId: e.target.value })}>
                <option value="">{t('Không dùng gói (theo học phí lớp)')}</option>
                {cat.packages
                  .filter((p) => p.active && p.courseId === c.courseId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {fmtVnd(p.price)}
                    </option>
                  ))}
              </Select>
            </Field>
          )}
          <Field label={t('Ngày bắt đầu học')}>
            <Input type="date" value={f.startDay} onChange={(e) => setF({ ...f, startDay: e.target.value })} />
          </Field>
          {c && c.feeMode !== 'month' && !f.packageId && (
            <Field label={c.feeMode === 'course' ? t('Số buổi tính phí') : t('Số buổi mua trước')} hint={c.feeMode === 'course' ? t('Để trống: số buổi còn lại của lớp') : t('0 = học trước, trả theo buổi sau')}>
              <Input type="number" value={f.sessions} onChange={(e) => setF({ ...f, sessions: e.target.value })} />
            </Field>
          )}
          <Field label={t('Giảm giá (đồng)')}>
            <Input inputMode="numeric" value={f.discount ? f.discount.toLocaleString('vi-VN') : ''} onChange={(e) => setF({ ...f, discount: parseMoney(e.target.value) })} />
          </Field>
          {f.discount > 0 && (
            <Field label={t('Lý do giảm giá')}>
              <Input value={f.discountReason} onChange={(e) => setF({ ...f, discountReason: e.target.value })} />
            </Field>
          )}
          <Field label={t('Ghi chú')} className="sm:col-span-2">
            <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

/** Nút thao tác trên một dòng ghi danh: bảo lưu, học lại, chuyển lớp, thôi học. */
export function EnrollmentActions({ e }: { e: EnrollmentDto }) {
  const can = useApp((s) => s.can);
  const { busy, run } = useAct();
  const [mode, setMode] = useState<null | 'reserve' | 'transfer' | 'withdraw' | 'topup' | 'extend'>(null);
  const [f, setF] = useState({ from: todayIso(), until: todayIso(), day: todayIso(), toClassId: '' });
  const [key] = useState(newKey);
  const classes = useQuery({ queryKey: ['classes', 'pick'], queryFn: () => api.get<ClassDto[]>('/classes'), enabled: mode === 'transfer' });
  if (!can('enroll.manage') || (e.status !== 'active' && e.status !== 'reserved')) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {e.status === 'active' && (
        <Button size="xs" variant="outline" onClick={() => setMode('reserve')}>
          {t('Bảo lưu')}
        </Button>
      )}
      {e.status === 'reserved' && (
        <Button size="xs" variant="outline" loading={busy} onClick={() => void run(() => api.post(`/enrollments/${e.id}/resume`, {}), t('Đã cho học lại'))}>
          {t('Học lại')}
        </Button>
      )}
      {e.feeMode === 'session' && (
        <Button size="xs" variant="outline" onClick={() => setMode('topup')}>
          {t('Mua thêm gói')}
        </Button>
      )}
      {e.expiresDay && (
        <Button size="xs" variant="outline" onClick={() => setMode('extend')}>
          {t('Gia hạn')}
        </Button>
      )}
      <Button size="xs" variant="outline" onClick={() => setMode('transfer')}>
        {t('Chuyển lớp')}
      </Button>
      {mode === 'topup' && <TopUpDialog e={e} onClose={() => setMode(null)} />}
      {mode === 'extend' && <ExtendDialog e={e} onClose={() => setMode(null)} />}
      {can('enroll.withdraw') && (
        <Button size="xs" variant="outline" onClick={() => setMode('withdraw')}>
          {t('Thôi học')}
        </Button>
      )}
      {mode === 'reserve' && (
        <ReasonDialog
          title={t('Bảo lưu {c}', { c: e.code })}
          busy={busy}
          onClose={() => setMode(null)}
          onSubmit={async (reason) => (await run(() => api.post(`/enrollments/${e.id}/reserve`, { from: f.from, until: f.until, reason }), t('Đã bảo lưu'))) && setMode(null)}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Từ ngày')}>
              <Input type="date" value={f.from} onChange={(x) => setF({ ...f, from: x.target.value })} />
            </Field>
            <Field label={t('Đến ngày')}>
              <Input type="date" value={f.until} onChange={(x) => setF({ ...f, until: x.target.value })} />
            </Field>
          </div>
          <p className="text-xs text-slate-500">{t('Trong thời gian bảo lưu học viên không bị trừ buổi, vẫn giữ chỗ trong lớp.')}</p>
        </ReasonDialog>
      )}
      {mode === 'transfer' && (
        <ReasonDialog
          title={t('Chuyển lớp {c}', { c: e.code })}
          busy={busy}
          onClose={() => setMode(null)}
          onSubmit={async (reason) => (await run(() => api.post(`/enrollments/${e.id}/transfer`, { clientKey: key, toClassId: f.toClassId, day: f.day, reason }), t('Đã chuyển lớp'))) && setMode(null)}
        >
          <Field label={t('Sang lớp')}>
            <Select value={f.toClassId} onChange={(x) => setF({ ...f, toClassId: x.target.value })}>
              <option value="">{t('Chọn lớp')}</option>
              {(classes.data ?? [])
                .filter((x) => x.id !== e.classId && (x.status === 'open' || x.status === 'planned'))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.code} · {x.name} ({x.enrolled}/{x.capacity})
                  </option>
                ))}
            </Select>
          </Field>
          <Field label={t('Ngày chuyển')}>
            <Input type="date" value={f.day} onChange={(x) => setF({ ...f, day: x.target.value })} />
          </Field>
          <p className="text-xs text-slate-500">
            {e.remaining !== null
              ? t('Số buổi còn lại ({n} buổi, trị giá {v}) được chuyển sang lớp mới.', { n: e.remaining, v: fmtVnd(e.remainingValue) })
              : t('Phần học phí tháng chưa học được ghi có, lớp mới tính từ tháng chuyển.')}
          </p>
        </ReasonDialog>
      )}
      {mode === 'withdraw' && (
        <ReasonDialog
          title={t('Thôi học {c}', { c: e.code })}
          busy={busy}
          danger
          onClose={() => setMode(null)}
          onSubmit={async (reason) => (await run(() => api.post(`/enrollments/${e.id}/withdraw`, { day: f.day, reason }), t('Đã ghi nhận thôi học'))) && setMode(null)}
        >
          <Field label={t('Ngày nghỉ')}>
            <Input type="date" value={f.day} onChange={(x) => setF({ ...f, day: x.target.value })} />
          </Field>
          <p className="text-xs text-slate-500">{t('Giá trị buổi chưa học được ghi có theo tỷ lệ hoàn trong Cài đặt. Hoàn tiền mặt làm riêng ở hồ sơ học viên.')}</p>
        </ReasonDialog>
      )}
    </span>
  );
}

/** BR-M04: mua thêm gói cho ghi danh đang học. */
function TopUpDialog({ e, onClose }: { e: EnrollmentDto; onClose: () => void }) {
  const cat = useCatalog();
  const { busy, run } = useAct();
  const [key] = useState(newKey);
  const cls = useQuery({ queryKey: ['class', e.classId], queryFn: () => api.get<{ class: ClassDto }>(`/classes/${e.classId}`) });
  const list = cat.packages.filter((p) => p.active && p.courseId === cls.data?.class.courseId);
  const [f, setF] = useState({ packageId: '', discount: 0, discountReason: '' });
  const pkgId = f.packageId || list[0]?.id || '';
  const save = async () => (await run(() => api.post(`/enrollments/${e.id}/topup`, { clientKey: key, ...f, packageId: pkgId }), t('Đã bán thêm gói'))) && onClose();
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Mua thêm gói · {c}', { c: e.code })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} disabled={!pkgId} onClick={() => void save()}>
            {t('Bán gói')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Gói buổi')} className="sm:col-span-2">
          <Select value={pkgId} onChange={(x) => setF({ ...f, packageId: x.target.value })}>
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {fmtVnd(p.price)} · {p.validDays ? t('hạn {n} ngày', { n: p.validDays }) : t('không hạn')}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Giảm giá (đồng)')}>
          <Input inputMode="numeric" value={f.discount ? f.discount.toLocaleString('vi-VN') : ''} onChange={(x) => setF({ ...f, discount: parseMoney(x.target.value) })} />
        </Field>
        {f.discount > 0 && (
          <Field label={t('Lý do giảm giá')}>
            <Input value={f.discountReason} onChange={(x) => setF({ ...f, discountReason: x.target.value })} />
          </Field>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {e.expired
          ? t('Gói cũ đã hết hạn: buổi chưa học của gói cũ không được cộng dồn.')
          : t('Hạn gói mới tính nối tiếp sau hạn hiện tại. Lớp 1-1 tự sinh thêm buổi theo lịch tuần.')}
      </p>
    </Modal>
  );
}

/** BR-M05: gia hạn hạn dùng gói, có lý do và phí (nếu có). */
function ExtendDialog({ e, onClose }: { e: EnrollmentDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ days: 14, fee: 0 });
  return (
    <ReasonDialog
      title={t('Gia hạn gói · {c}', { c: e.code })}
      busy={busy}
      onClose={onClose}
      onSubmit={async (reason) => (await run(() => api.post(`/enrollments/${e.id}/extend`, { ...f, reason }), t('Đã gia hạn gói'))) && onClose()}
    >
      <p className="text-sm text-slate-600">{t('Hạn hiện tại: {d}', { d: fmtDate(e.expiresDay) })}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Thêm số ngày')}>
          <Input type="number" value={f.days} onChange={(x) => setF({ ...f, days: Number(x.target.value) })} />
        </Field>
        <Field label={t('Phí gia hạn (đồng)')}>
          <Input inputMode="numeric" value={f.fee ? f.fee.toLocaleString('vi-VN') : ''} onChange={(x) => setF({ ...f, fee: parseMoney(x.target.value) })} />
        </Field>
      </div>
    </ReasonDialog>
  );
}

export function EnrollmentRow({ e, showStudent, actions = true }: { e: EnrollmentDto; showStudent?: boolean; actions?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-2">
      <div className="min-w-48 flex-1">
        <div className="font-medium">
          {showStudent ? (
            <Link className="hover:underline" to={`/students/${e.studentId}`}>
              {e.studentName} <span className="text-xs text-slate-400">{e.studentCode}</span>
            </Link>
          ) : (
            <Link className="hover:underline" to={`/classes/${e.classId}`}>
              {e.classCode} · {e.className}
            </Link>
          )}{' '}
          <Badge color={ENROLL_COLORS[e.status]}>{t(ENROLL_STATUS_LABELS[e.status])}</Badge>
        </div>
        <div className="text-xs text-slate-500">
          {e.code} · {t('Từ {d}', { d: fmtDate(e.startDay) })}
          {e.endDay && ` · ${t('Đến {d}', { d: fmtDate(e.endDay) })}`}
          {e.status === 'reserved' && e.reserveUntil && ` · ${t('Bảo lưu đến {d}', { d: fmtDate(e.reserveUntil) })}`}
          {e.packageName && ` · ${e.packageName}`}
          {e.teacherName && ` · ${e.teacherName}`}
          {e.expiresDay && (
            <span className={cx('ml-1', e.expired ? 'font-semibold text-red-700' : 'text-slate-500')}>
              · {e.expired ? t('Hết hạn {d}', { d: fmtDate(e.expiresDay) }) : t('Hạn {d}', { d: fmtDate(e.expiresDay) })}
            </span>
          )}
          {e.endReason && ` · ${e.endReason}`}
        </div>
      </div>
      <div className="w-36 text-sm tabular">
        {e.remaining !== null ? t('Đã học {a}/{b} buổi', { a: e.used, b: e.sessions }) : t('Đã học {a} buổi', { a: e.used })}
        {e.remaining !== null && e.status === 'active' && <div className={cx('text-xs', e.remaining <= 2 ? 'font-semibold text-amber-700' : 'text-slate-500')}>{t('Còn {n} buổi', { n: e.remaining })}</div>}
        {e.forfeited > 0 && <div className="text-xs text-red-700">{t('{n} buổi mất do hết hạn', { n: e.forfeited })}</div>}
        {e.makeupDue > 0 && <div className="text-xs text-violet-700">{t('{n} buổi chờ học bù', { n: e.makeupDue })}</div>}
      </div>
      <div className="w-40 text-xs text-slate-500">
        {t('Có mặt {a} · Muộn {b} · Phép {c} · Vắng {d}', { a: e.attendance.present, b: e.attendance.late, c: e.attendance.excused, d: e.attendance.absent })}
      </div>
      {actions && <EnrollmentActions e={e} />}
    </div>
  );
}

// ---------------------------------------------------------------- thu tiền

export function ReceiptDialog({ studentId, balance, enrollments, onClose }: { studentId: string; balance: number; enrollments: EnrollmentDto[]; onClose: () => void }) {
  const { busy, run } = useAct();
  const [key] = useState(newKey);
  const [f, setF] = useState({ amount: Math.max(0, balance), method: 'cash' as PayMethod, enrollmentId: '', note: '' });
  const [done, setDone] = useState<PaymentDto | null>(null);
  const qr = useQuery({
    queryKey: ['vietqr', f.amount, done?.code],
    queryFn: () => api.get<{ payload: string | null; accountNo?: string; accountName?: string }>(`/vietqr?amount=${f.amount}&content=${encodeURIComponent((done?.code ?? 'Hoc phi').replace(/[^A-Za-z0-9 ]/g, ''))}`),
    enabled: f.method === 'transfer' && f.amount > 0,
  });
  const save = async () => {
    const r = await run(() => api.post<PaymentDto>('/fees/receipts', { clientKey: key, studentId, enrollmentId: f.enrollmentId || null, amount: f.amount, method: f.method, note: f.note }), t('Đã lập phiếu thu'));
    if (r) setDone(r);
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={done ? t('Phiếu thu {c}', { c: done.code }) : t('Thu học phí')}
      footer={
        done ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('Đóng')}
            </Button>
            <Button onClick={() => void printUrl(`/print/receipt/${done.id}`)}>{t('In phiếu thu')}</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('Đóng')}
            </Button>
            <Button loading={busy} disabled={f.amount <= 0} onClick={() => void save()}>
              {t('Lập phiếu thu')}
            </Button>
          </>
        )
      }
    >
      {done ? (
        <p className="text-sm">{t('Đã thu {a} bằng {m}.', { a: fmtVnd(done.amount), m: t(PAY_METHOD_LABELS[done.method]) })}</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{balance > 0 ? t('Học viên đang nợ {a}.', { a: fmtVnd(balance) }) : t('Học viên không còn nợ, phần thu thêm được tính là tiền dư.')}</p>
          <Field label={t('Số tiền')}>
            <Input inputMode="numeric" value={f.amount ? f.amount.toLocaleString('vi-VN') : ''} onChange={(e) => setF({ ...f, amount: parseMoney(e.target.value) })} autoFocus />
          </Field>
          <Field label={t('Hình thức')}>
            <div className="flex gap-2">
              {PAY_METHODS.map((m) => (
                <Button key={m} size="sm" variant={f.method === m ? 'primary' : 'outline'} onClick={() => setF({ ...f, method: m })}>
                  {t(PAY_METHOD_LABELS[m])}
                </Button>
              ))}
            </div>
          </Field>
          {enrollments.length > 0 && (
            <Field label={t('Cho lớp')}>
              <Select value={f.enrollmentId} onChange={(e) => setF({ ...f, enrollmentId: e.target.value })}>
                <option value="">{t('Không ghi rõ lớp')}</option>
                {enrollments.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.classCode} · {e.className}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={t('Ghi chú')}>
            <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </Field>
          {f.method === 'transfer' && qr.data?.payload && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
              <QrImage text={qr.data.payload} size={140} />
              <div className="text-sm text-slate-600">
                <div>{t('Phụ huynh quét mã để chuyển đúng số tiền.')}</div>
                <div className="font-semibold">{qr.data.accountNo}</div>
                <div>{qr.data.accountName}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
