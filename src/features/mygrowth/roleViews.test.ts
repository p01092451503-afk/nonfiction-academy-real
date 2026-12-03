import { describe, expect, it } from 'vitest';
import { growthRoleViews, managementRoot } from './roleViews';
import { canOpenGrowthWork } from './rolePolicy';
const employee = { employee: true, trainer: false, manager: false, administrator: false, learning_leader: false, can_appoint: false, can_educate: false };
describe('마이그로스 다섯 역할', () => {
  it('본사·매장 직원 모두 직원 보기를 사용합니다', () => {
    expect(growthRoleViews(employee, ['student']).map(r => r.key)).toEqual(['employee']);
  });
  it('러닝 리더는 트레이너와 다릅니다', () => {
    const c = { ...employee, learning_leader: true };
    expect(growthRoleViews(c, ['teacher']).map(r => r.key)).toEqual(['employee', 'learning_leader']);
    expect(canOpenGrowthWork(c, 'can_educate')).toBe(false);
  });
  it('트레이너는 관리자 권한 없이 본사 교육을 운영합니다', () => {
    const c = { ...employee, trainer: true, can_educate: true, can_appoint: true };
    expect(growthRoleViews(c, ['student']).find(r => r.key === 'trainer')?.path).toBe('/trainer/my-growth/workspace/training');
    expect(canOpenGrowthWork(c, 'administrator')).toBe(false);
  });
  it('지정 관리자만 교육·코칭·판정 전체 업무를 엽니다', () => {
    const c = { ...employee, administrator: true, can_appoint: true, can_educate: true };
    expect(['can_educate', 'manager', 'plans', 'team', 'can_appoint'].map(k => canOpenGrowthWork(c, k as 'plans'))).toEqual([true,true,true,true,true]);
    expect(growthRoleViews(c, ['super_admin']).some(r => r.key === 'admin')).toBe(true);
    expect(growthRoleViews(undefined, ['admin'])).toEqual([]);
  });
  it('다섯 역할을 중복 없이 구분합니다', () => {
    expect(growthRoleViews({ ...employee, manager: true, trainer: true, learning_leader: true, administrator: true }, ['student','teacher','admin']).map(r => r.key)).toEqual(['employee','store_manager','learning_leader','trainer','admin']);
    expect(managementRoot('/trainer/my-growth/materials')).toBe('/trainer/my-growth');
  });
});