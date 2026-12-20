// SPDX-License-Identifier: GPL-3.0-or-later
// Danh sách lớp: lọc theo trạng thái / khóa học, mở lớp mới.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { FEE_MODE_LABELS, type ClassDto } from '@music/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtVnd } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Input, Loading, PageHeader, Select } from '../components/ui.tsx';
import { CLASS_COLORS, CLASS_STATUS_LABELS, ClassForm, WEEKDAYS, useCatalog } from '../components/edu.tsx';

export default function Classes() {
  const can = useApp((s) => s.can);
  const nav = useNavigate();
  const cat = useCatalog();
  const [status, setStatus] = useState('active');
  const [courseId, setCourseId] = useState('');
  const [q, setQ] = useState('');
  const [form, setForm] = useState(false);
  const list = useQuery({ queryKey: ['classes', courseId], queryFn: () => api.get<ClassDto[]>(`/classes${courseId ? `?courseId=${courseId}` : ''}`) });
  const needle = q.trim().toLowerCase();
  const rows = (list.data ?? []).filter(
    (c) =>
      (status === 'all' || (status === 'active' ? c.status === 'open' || c.status === 'planned' : c.status === status)) &&
      (!needle || `${c.code} ${c.name} ${c.teacherName ?? ''}`.toLowerCase().includes(needle)),
  );
  return (
    <div>
      <PageHeader title={t('Lớp học')} actions={can('class.manage') && <Button data-tour="classes-new" onClick={() => setForm(true)}>{t('+ Mở lớp mới')}</Button>} />
      <div data-tour="classes-filter" className="mb-3 flex flex-wrap gap-2">
        <Input className="w-60" placeholder={t('Tìm mã lớp, tên, giáo viên…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">{t('Đang học và sắp mở')}</option>
          {Object.entries(CLASS_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {t(v)}
            </option>
          ))}
          <option value="all">{t('Tất cả')}</option>
        </Select>
        <Select className="w-56" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">{t('Mọi khóa học')}</option>
          {cat.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      <div data-tour="classes-list">
        {!list.data ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title={t('Chưa có lớp nào')}>{t('Tạo khóa học trong mục Khóa học và phòng, rồi mở lớp và sinh lịch học.')}</Empty>
        ) : (
          <Card>
            <div className="divide-y divide-slate-100">
              {rows.map((c) => (
                <button key={c.id} type="button" onClick={() => nav(`/classes/${c.id}`)} className="flex w-full flex-wrap items-center gap-3 py-2 text-left hover:bg-slate-50">
                  <div className="min-w-56 flex-1">
                    <div className="font-medium">
                      {c.code} · {c.name} <Badge color={CLASS_COLORS[c.status]}>{t(CLASS_STATUS_LABELS[c.status]!)}</Badge>
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.courseName} · {c.branchName} · {c.roomName ?? t('Chưa xếp phòng')} · {c.teacherName ?? t('Chưa có giáo viên')}
                    </div>
                  </div>
                  <div className="w-48 text-xs text-slate-500">
                    {c.pattern.map((p) => `${t(WEEKDAYS[p.weekday]!)} ${p.start}`).join(', ')}
                    <div>{t('Khai giảng {d}', { d: fmtDate(c.startDay) })}</div>
                  </div>
                  <div className="w-28 text-sm tabular">
                    {t('Sĩ số {a}/{b}', { a: c.enrolled, b: c.capacity })}
                    <div className="text-xs text-slate-500">{t('Đã dạy {a}/{b}', { a: c.sessionsDone, b: c.totalSessions })}</div>
                  </div>
                  <div className="w-36 text-right text-sm tabular">
                    {fmtVnd(c.fee)}
                    <div className="text-xs text-slate-500">{t(FEE_MODE_LABELS[c.feeMode])}</div>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}
      </div>
      {form && <ClassForm c={null} onClose={() => setForm(false)} onSaved={(c) => nav(`/classes/${c.id}`)} />}
    </div>
  );
}
