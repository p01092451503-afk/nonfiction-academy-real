import { describe, expect, it } from 'vitest';
import { canOpenGrowthWork, growthWorkItems } from './rolePolicy';
const employee = { can_appoint: false, trainer: false, manager: false, can_educate: false };
describe('성장 역할별 업무 범위', () => {
  it('직원은 교육 등록과 직원 계획 조회 권한이 없습니다', () => {
    expect(canOpenGrowthWork(employee, 'can_educate')).toBe(false);
    expect(canOpenGrowthWork(employee, 'plans')).toBe(false);
    expect(growthWorkItems(employee)).toEqual(['reports']);
  });
  it('스토어매니저는 스토어매니저 필드 코칭을 담당하고 본사 집합 교육을 등록하지 않습니다', () => {
    const c = { ...employee, manager: true };
    expect(growthWorkItems(c)).toEqual(['staff', 'team', 'plans', 'manager-coaching', 'reports']);
    expect(canOpenGrowthWork(c, 'can_educate')).toBe(false);
    expect(growthWorkItems(c)).not.toContain('visit-coaching');
  });
  it('트레이너는 집합 교육을 운영하고 스토어매니저 필드 코칭이나 직원 계획을 조회하지 않습니다', () => {
    const c = { ...employee, trainer: true, can_educate: true, can_appoint: true };
    expect(growthWorkItems(c)).toContain('training');
    expect(growthWorkItems(c)).toContain('visit-coaching');
    expect(growthWorkItems(c)).not.toContain('manager-coaching');
    expect(canOpenGrowthWork(c, 'plans')).toBe(false);
  });
  it('이전 지점 트레이너 표시만으로 집합 교육 등록을 허용하지 않습니다', () => {
    expect(canOpenGrowthWork({ ...employee, trainer: true }, 'can_educate')).toBe(false);
    expect(canOpenGrowthWork(undefined, 'team')).toBe(false);
  });
});