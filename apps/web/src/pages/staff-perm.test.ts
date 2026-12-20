// SPDX-License-Identifier: GPL-3.0-or-later
// Màn Nhân sự hiện cho ai có catalog.manage (quản lý), nhưng GET /users cần users.manage (chỉ chủ trung tâm):
// màn không được gọi /users khi thiếu quyền (trước đây quản lý bị 403 và màn đứng ở "Đang tải").
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { permissionsOf } from '@music/shared';

const src = fs.readFileSync(new URL('./Staff.tsx', import.meta.url), 'utf8');

describe('Màn Nhân sự theo quyền', () => {
  it('quản lý thấy menu Nhân sự nhưng không có quyền tài khoản', () => {
    expect(permissionsOf('manager')).toContain('catalog.manage');
    expect(permissionsOf('manager')).not.toContain('users.manage');
  });
  it('chỉ gọi /users khi có users.manage; không chờ danh sách tài khoản khi thiếu quyền', () => {
    expect(src).toMatch(/useQuery\(\{ queryKey: \['users'\], queryFn: \(\) => api\.get<UserDto\[\]>\('\/users'\), enabled: canUsers \}\)/);
    expect(src).toContain('const ready = !!staff.data && (!canUsers || !!users.data);');
  });
  it('lưu hồ sơ khi thiếu quyền tài khoản giữ nguyên tài khoản đang gắn', () => {
    expect(src).toContain('let userId = u?.id ?? (canUsers ? null : (s?.userId ?? null));');
    expect(src).toContain('if (hasLogin && canUsers) {');
  });
});
