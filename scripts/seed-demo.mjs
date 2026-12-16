// SPDX-License-Identifier: GPL-3.0-or-later
// Dữ liệu mẫu để thử phần mềm, tạo qua API như người dùng thật (không ghi thẳng vào DB).
//   node scripts/seed-demo.mjs http://127.0.0.1:48180 [tệp-tài-khoản]
// Máy chủ chưa thiết lập: script tạo tài khoản chủ với mật khẩu ngẫu nhiên.
// Đã thiết lập: đặt MU_SEED_USER và MU_SEED_PASS là tài khoản chủ.
// Mật khẩu các tài khoản mẫu chỉ ghi vào tệp (mặc định .devdata/tai-khoan-mau.txt), không in ra màn hình.
// CHỈ DÙNG ĐỂ THỬ: đừng chạy trên dữ liệu thật của trung tâm.
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const base = (process.argv[2] || 'http://127.0.0.1:48180').replace(/\/$/, '');
const outFile = resolve(process.argv[3] || '.devdata/tai-khoan-mau.txt');
const API = `${base}/api/v1`;
const pw = () => randomBytes(9).toString('base64url');

let cookie = '';
let csrf = '';
async function call(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', cookie, 'x-csrf-token': csrf, origin: base },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${text}`);
  const sc = res.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return data;
}
const get = (p) => call('GET', p);
const post = (p, b) => call('POST', p, b ?? {});
const put = (p, b) => call('PUT', p, b ?? {});
const key = () => randomBytes(12).toString('hex');

const accounts = [];
const status = await get('/setup/status');
let ownerUser = process.env.MU_SEED_USER;
let ownerPass = process.env.MU_SEED_PASS;
if (!status.setup) {
  ownerUser = 'chutrungtam';
  ownerPass = pw();
  await post('/setup', { fullName: 'Chủ trung tâm (mẫu)', username: ownerUser, password: ownerPass, setupToken: process.env.MU_SETUP_TOKEN });
  accounts.push(['Chủ trung tâm', ownerUser, ownerPass]);
} else if (!ownerUser || !ownerPass) {
  console.error('Máy chủ đã thiết lập: đặt MU_SEED_USER và MU_SEED_PASS (tài khoản chủ) rồi chạy lại.');
  process.exit(1);
}
const me = await post('/auth/login', { username: ownerUser, password: ownerPass });
csrf = me.csrfToken;
const { day: today } = await get('/today');
const addDays = (d, n) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

// ---------- trung tâm, chi nhánh, phòng
await put('/shop', { ...(await get('/shop')), name: 'Trung tâm Âm nhạc HOLO (mẫu)', address: '25 Trần Duy Hưng, Cầu Giấy, Hà Nội', phone: '0243 555 0202' });
const [branch] = await get('/branches');
const rooms = {};
for (const [name, capacity, rentable, hourlyRate, equipment] of [
  ['Phòng Piano 1', 2, true, 120_000, 'Piano cơ Yamaha U1, giá nhạc'],
  ['Phòng Piano 2', 2, true, 100_000, 'Piano điện Roland, tai nghe'],
  ['Phòng Guitar', 3, true, 80_000, 'Ghế, giá nhạc, ampli'],
  ['Phòng Trống', 6, true, 150_000, 'Bộ trống Pearl, trống điện tử'],
  ['Phòng Nhóm', 14, false, 0, 'Piano điện, loa, micro'],
])
  rooms[name] = (await post('/rooms', { branchId: branch.id, name, capacity, rentable, hourlyRate, equipment, active: true })).id;

// ---------- cấp giáo viên (tiền dạy một buổi 60 phút)
const grade = async (name, rate, sort) => (await post('/grades', { name, rate, sort, active: true })).id;
const g1 = await grade('Cấp 1', 200_000, 1);
const g2 = await grade('Cấp 2', 280_000, 2);
const g3 = await grade('Cấp 3', 380_000, 3);

// ---------- khóa học và gói buổi
const course = async (code, name, instrument, level, totalSessions, sessionMinutes, feeMode, fee) =>
  (await post('/courses', { code, name, instrument, level, totalSessions, sessionMinutes, feeMode, fee, description: '', active: true })).id;
const cPiano = await course('PIANO-1', 'Piano cá nhân', 'Piano', 'Cơ bản → Grade 3', 24, 45, 'session', 250_000);
const cGuitar = await course('GUITAR-1', 'Guitar cá nhân', 'Guitar', 'Đệm hát, cổ điển', 24, 60, 'session', 220_000);
const cViolin = await course('VIOLIN-1', 'Violin cá nhân', 'Violin', 'Cơ bản', 24, 45, 'session', 300_000);
const cVocal = await course('VOCAL-G', 'Thanh nhạc nhóm', 'Thanh nhạc', 'Mọi trình độ', 48, 90, 'month', 1_200_000);
const cDrum = await course('DRUM-G', 'Trống nhóm thiếu nhi', 'Trống', 'Cơ bản', 24, 60, 'course', 3_600_000);
const pack = async (courseId, name, sessions, validDays, price) => (await post('/packages', { courseId, name, sessions, validDays, price, active: true })).id;
const pPiano8 = await pack(cPiano, 'Piano 8 buổi', 8, 60, 2_000_000);
const pPiano12 = await pack(cPiano, 'Piano 12 buổi', 12, 90, 2_880_000);
await pack(cPiano, 'Piano 24 buổi', 24, 180, 5_520_000);
const pGuitar8 = await pack(cGuitar, 'Guitar 8 buổi', 8, 60, 1_760_000);
const pGuitar12 = await pack(cGuitar, 'Guitar 12 buổi', 12, 90, 2_520_000);
const pViolin12 = await pack(cViolin, 'Violin 12 buổi', 12, 90, 3_420_000);

// ---------- nhân sự + tài khoản
const user = async (username, fullName, role) => {
  const password = pw();
  const u = await post('/users', { username, fullName, role, branchId: null, password, active: true });
  accounts.push([fullName, username, password]);
  return u.id;
};
const teacher = async (name, phone, gradeId, instruments, userId = null) =>
  (await post('/staff', { name, phone, userId, isTeacher: true, payKind: 'session', payRate: 0, gradeId, instruments, sort: 0, active: true })).id;
const tMai = await teacher('Cô Nguyễn Thanh Mai', '0912000111', g3, 'Piano', await user('comai', 'Cô Nguyễn Thanh Mai', 'teacher'));
const tTung = await teacher('Thầy Lê Quang Tùng', '0912000222', g2, 'Guitar, Ukulele');
const tHoa = await teacher('Cô Phạm Thu Hoa', '0912000333', g2, 'Violin, Piano');
const tDuc = await teacher('Thầy Trần Minh Đức', '0912000444', g1, 'Trống, Cajon');
const tLinh = await teacher('Cô Hoàng Diệu Linh', '0912000555', g3, 'Thanh nhạc');
await post('/staff', { name: 'Phạm Thu Trang', phone: '0912000666', userId: await user('giaovu', 'Phạm Thu Trang', 'academic'), isTeacher: false, payKind: 'session', payRate: 0, sort: 0, active: true });
await post('/staff', { name: 'Lê Văn Nam', phone: '0912000777', userId: await user('thungan', 'Lê Văn Nam', 'cashier'), isTeacher: false, payKind: 'session', payRate: 0, sort: 0, active: true });

// ---------- học viên
const people = [
  ['Nguyễn Minh Anh', '2014-03-12', 'Hoàng Thị Mai', 'Mẹ', '0903111001', 'Piano', 'Thi ABRSM Grade 2'],
  ['Trần Đức Huy', '2012-11-02', 'Trần Văn Hùng', 'Bố', '0903111002', 'Piano', 'Biểu diễn cuối năm'],
  ['Lê Phương Linh', '2010-07-21', 'Nguyễn Thu Hà', 'Mẹ', '0903111003', 'Violin', 'Vào dàn nhạc trường'],
  ['Phạm Gia Bảo', '2016-05-30', 'Phạm Quang Vinh', 'Bố', '0903111004', 'Trống', 'Chơi giải trí'],
  ['Đỗ Khánh Vy', '2015-01-14', 'Đỗ Thị Hương', 'Mẹ', '0903111005', 'Trống', 'Chơi giải trí'],
  ['Vũ Hoàng Long', '1998-09-09', '', '', '', 'Guitar', 'Đệm hát cho bạn bè'],
  ['Bùi Thanh Tâm', '1995-12-01', '', '', '', 'Thanh nhạc', 'Hát đúng hơi, tự tin'],
  ['Ngô Bảo Ngọc', '2011-04-18', 'Ngô Văn Thành', 'Bố', '0903111008', 'Piano', 'Thi ABRSM Grade 3'],
  ['Hoàng Nhật Minh', '2013-08-25', 'Hoàng Thu Thủy', 'Mẹ', '0903111009', 'Guitar', 'Guitar cổ điển'],
  ['Đặng Thùy Dung', '2016-10-10', 'Đặng Văn Tú', 'Bố', '0903111010', 'Trống', 'Chơi giải trí'],
  ['Phan Quốc Khánh', '2000-02-02', '', '', '', 'Thanh nhạc', 'Hát karaoke hay hơn'],
  ['Mai Hải Yến', '2001-06-06', '', '', '', 'Thanh nhạc', 'Biểu diễn đám cưới'],
  ['Lý Thu Trang', '1999-03-03', '', '', '', 'Thanh nhạc', 'Luyện hơi, luyện giọng'],
  ['Cao Minh Quân', '2015-07-07', 'Cao Thị Nga', 'Mẹ', '0903111015', 'Trống', 'Chơi giải trí'],
];
const S = [];
for (const [i, [name, birthDay, parentName, parentRelation, parentPhone, instrument, goal]] of people.entries()) {
  const s = await post('/students', {
    name,
    birthDay,
    phone: parentName ? '' : `09881110${String(i).padStart(2, '0')}`,
    email: '',
    school: parentName ? 'Tiểu học Dịch Vọng' : '',
    parentName,
    parentRelation,
    parentPhone,
    branchId: branch.id,
    source: ['Facebook', 'Người quen giới thiệu', 'Đi ngang qua', 'Google'][i % 4],
    level: '',
    instrument,
    goal,
    status: 'lead',
    note: '',
  });
  S.push(s.id);
}
for (const [name, instrument] of [
  ['Kiều Anh Thư', 'Piano'],
  ['Lương Văn Đạt', 'Guitar'],
])
  await post('/students', { name, phone: '0977000' + (name.length * 37).toString().slice(0, 3), status: 'lead', source: 'Facebook', branchId: branch.id, instrument });

// ---------- học 1-1 theo gói: bắt đầu 4 tuần trước để có buổi đã học
const start = addDays(today, -28);
const priv = (studentId, packageId, teacherId, roomId, pattern, extra = {}) =>
  post('/private-lessons', { clientKey: key(), studentId, packageId, branchId: branch.id, teacherId, roomId, startDay: start, pattern, ...extra });
const P = {};
P[0] = await priv(S[0], pPiano12, tMai, rooms['Phòng Piano 1'], [{ weekday: 2, start: '17:30' }, { weekday: 5, start: '17:30' }]);
P[1] = await priv(S[1], pPiano8, tMai, rooms['Phòng Piano 1'], [{ weekday: 3, start: '17:30' }]);
P[7] = await priv(S[7], pPiano12, tMai, rooms['Phòng Piano 1'], [{ weekday: 2, start: '18:30' }, { weekday: 5, start: '18:30' }], { discount: 288_000, discountReason: 'Anh chị em học cùng trung tâm' });
P[2] = await priv(S[2], pViolin12, tHoa, rooms['Phòng Piano 2'], [{ weekday: 4, start: '18:00' }, { weekday: 7, start: '09:00' }]);
P[5] = await priv(S[5], pGuitar8, tTung, rooms['Phòng Guitar'], [{ weekday: 3, start: '19:00' }]);
P[8] = await priv(S[8], pGuitar12, tTung, rooms['Phòng Guitar'], [{ weekday: 6, start: '09:00' }]);

// ---------- lớp nhóm: thanh nhạc, trống
const cls = async (code, name, courseId, roomId, teacherId, capacity, totalSessions, sessionMinutes, feeMode, fee, pattern, startDay = start) => {
  const c = await post('/classes', { kind: 'group', code, name, courseId, branchId: branch.id, roomId, teacherId, capacity, startDay, totalSessions, sessionMinutes, feeMode, fee, teacherRate: null, pattern, status: startDay > today ? 'planned' : 'open', note: '' });
  await post(`/classes/${c.id}/generate`, { replace: false });
  return c.id;
};
const kVocal = await cls('VOCAL-01', 'Thanh nhạc tối 2-4', cVocal, rooms['Phòng Nhóm'], tLinh, 12, 48, 90, 'month', 1_200_000, [
  { weekday: 1, start: '19:00' },
  { weekday: 3, start: '19:00' },
]);
const kDrum = await cls('DRUM-01', 'Trống thiếu nhi sáng CN', cDrum, rooms['Phòng Trống'], tDuc, 6, 24, 60, 'course', 3_600_000, [{ weekday: 7, start: '10:00' }]);
await cls('VOCAL-02', 'Thanh nhạc cuối tuần (sắp khai giảng)', cVocal, rooms['Phòng Nhóm'], tLinh, 12, 48, 90, 'month', 1_200_000, [{ weekday: 6, start: '15:00' }], addDays(today, 14));
const enroll = (studentId, classId, extra = {}) => post('/enrollments', { clientKey: key(), studentId, classId, startDay: start, ...extra });
const E = {};
for (const i of [6, 10, 11, 12]) E[i] = await enroll(S[i], kVocal);
for (const i of [3, 4, 9, 13]) E[i] = await enroll(S[i], kDrum);

// ---------- học phí tháng + thu tiền
const thisMonth = today.slice(0, 7);
const prevMonth = addDays(`${thisMonth}-01`, -1).slice(0, 7);
await post('/fees/monthly', { period: prevMonth, classId: null });
await post('/fees/monthly', { period: thisMonth, classId: null });
const pay = async (i, amount, method = 'cash') => post('/fees/receipts', { clientKey: key(), studentId: S[i], enrollmentId: null, amount, method, note: '' });
await pay(0, 2_880_000, 'transfer');
await pay(1, 2_000_000);
await pay(7, 2_592_000, 'transfer');
await pay(2, 3_420_000, 'card');
await pay(5, 1_000_000);
await pay(8, 2_520_000, 'transfer');
await pay(6, 2_400_000);
await pay(10, 1_200_000, 'transfer');
await pay(11, 2_400_000);
await pay(3, 3_600_000, 'transfer');
await pay(4, 1_800_000);
await pay(13, 3_600_000);

// ---------- điểm danh các buổi đã qua
const pick = (seed) => (seed % 13 === 0 ? 'excused' : seed % 19 === 0 ? 'absent' : seed % 11 === 0 ? 'late' : 'present');
const classIds = [...Object.values(P).map((e) => e.classId), kVocal, kDrum];
let seed = 1;
for (const classId of classIds) {
  const ss = await get(`/sessions?from=${start}&to=${addDays(today, -1)}&classId=${classId}`);
  for (const s of ss) {
    if (s.status === 'cancelled') continue;
    const d = await get(`/sessions/${s.id}`);
    const items = d.roster.map((r) => ({ studentId: r.studentId, status: pick(seed++), note: '' }));
    await put(`/sessions/${s.id}/attendance`, { items, content: `Buổi ${s.seq}: gam, bài tập kỹ thuật, tác phẩm`, homework: 'Luyện 20 phút mỗi ngày' });
  }
}

// ---------- báo nghỉ, giáo viên nghỉ
const upcoming = async (classId) => (await get(`/sessions?from=${addDays(today, 2)}&to=${addDays(today, 30)}&classId=${classId}`)).filter((s) => s.status !== 'cancelled');
// Học viên báo nghỉ sớm buổi 1-1 sắp tới: không trừ buổi, buổi được hủy để dạy bù sau
const [n1] = await upcoming(P[1].classId);
if (n1) await post(`/sessions/${n1.id}/notice`, { studentId: S[1], note: 'Con đi thi học kỳ' });
// Giáo viên nghỉ một buổi: phần mềm tự thêm buổi bù cuối lịch, không trừ buổi học viên
const [t1] = await upcoming(P[2].classId);
if (t1) await post(`/sessions/${t1.id}/cancel`, { reason: 'Cô Hoa đi biểu diễn cùng dàn nhạc', cause: 'teacher' });

// ---------- phòng tập cho thuê theo giờ
const book = (roomName, day, start, minutes, extra) => post('/room-bookings', { clientKey: key(), roomId: rooms[roomName], day, start, minutes, ...extra });
const b1 = await book('Phòng Piano 2', addDays(today, 1), '10:00', 120, { studentId: S[7], note: 'Luyện bài thi' });
await post(`/room-bookings/${b1.id}/pay`, { method: 'cash' });
await book('Phòng Trống', addDays(today, 1), '14:00', 120, { guestName: 'Ban nhạc Gió Mùa', guestPhone: '0966000123' });
const b3 = await book('Phòng Guitar', addDays(today, 2), '09:00', 60, { guestName: 'Anh Khoa', guestPhone: '0966000456' });
await post(`/room-bookings/${b3.id}/pay`, { method: 'transfer' });
await book('Phòng Piano 2', addDays(today, 3), '15:00', 90, { studentId: S[0] });
const b5 = await book('Phòng Trống', addDays(today, 4), '18:00', 60, { guestName: 'Chị Hạnh', guestPhone: '0966000789' });
await post(`/room-bookings/${b5.id}/cancel`, { reason: 'Khách đổi lịch', method: 'cash' });

// ---------- nhạc cụ: cho thuê, bán
const inst = async (code, name, kind, rentMonthly, deposit, salePrice, condition = 'Tốt') =>
  (await post('/instruments', { code, name, kind, branchId: branch.id, rentMonthly, deposit, salePrice, condition, status: 'available' })).id;
const iG1 = await inst('GT-01', 'Guitar classic Yamaha C40', 'Guitar', 300_000, 1_000_000, 2_500_000);
await inst('GT-02', 'Guitar acoustic Rosen G11', 'Guitar', 250_000, 800_000, 1_900_000);
const iV1 = await inst('VL-01', 'Violin Suzuki 1/2', 'Violin', 400_000, 2_000_000, 4_500_000);
await inst('VL-02', 'Violin 4/4 Hallstatt', 'Violin', 450_000, 2_500_000, 5_200_000);
await inst('KB-01', 'Đàn organ Casio CT-S300', 'Keyboard', 350_000, 1_500_000, 3_400_000);
const iU1 = await inst('UK-01', 'Ukulele concert Kala', 'Ukulele', 150_000, 500_000, 1_200_000);
await post('/rentals', { clientKey: key(), instrumentId: iV1, studentId: S[2], fromDay: addDays(today, -20), dueDay: addDays(today, 10), method: 'cash', note: '' });
await post('/rentals', { clientKey: key(), instrumentId: iG1, studentId: S[5], fromDay: addDays(today, -40), dueDay: addDays(today, -5), method: 'transfer', note: 'Đã nhắc trả' });
await post('/instruments/sell', { clientKey: key(), instrumentId: iU1, studentId: null, buyerName: 'Chị Ngọc', price: 1_200_000, method: 'cash', note: '' });

// ---------- thi cấp độ, biểu diễn
await post(`/students/${S[7]}/exams`, { day: addDays(today, -60), kind: 'exam', title: 'ABRSM Piano kỳ tháng 10', instrument: 'Piano', board: 'ABRSM', gradeLevel: 'Grade 2', result: 'Merit', passed: true, score: 124, note: '' });
await post(`/students/${S[0]}/exams`, { day: addDays(today, -60), kind: 'exam', title: 'ABRSM Piano kỳ tháng 10', instrument: 'Piano', board: 'ABRSM', gradeLevel: 'Initial', result: 'Pass', passed: true, score: 108, note: '' });
for (const i of [1, 6, 11])
  await post(`/students/${S[i]}/exams`, { day: addDays(today, -10), kind: 'recital', title: 'Biểu diễn mừng Giáng sinh', instrument: '', board: '', gradeLevel: '', result: '', passed: false, note: 'Tiết mục tốt, tự tin trên sân khấu' });

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(
  outFile,
  `Tài khoản mẫu HOLO Music (${base}) — CHỈ ĐỂ THỬ, xóa tệp này sau khi dùng.\n\n` + accounts.map(([n, u, p]) => `${n}\n  tên đăng nhập: ${u}\n  mật khẩu: ${p}\n`).join('\n'),
  { mode: 0o600 },
);
console.log(`Đã tạo dữ liệu mẫu: 6 học viên 1-1, 2 lớp nhóm, ${S.length + 2} học viên, phòng tập, nhạc cụ.`);
console.log(`Tài khoản và mật khẩu ghi ở: ${outFile}`);
