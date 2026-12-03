import { describe, expect, it } from 'vitest';
import { splitKeyPoints } from './keyPoints';
describe('학습 상세 핵심 요점', () => {
  it('한 줄을 요점 하나로 보여 줍니다', () => {
    expect(splitKeyPoints('향의 특징을 구분합니다.\n시향 순서를 정리합니다.\n\n고객의 선호를 확인합니다.')).toEqual(['향의 특징을 구분합니다.', '시향 순서를 정리합니다.', '고객의 선호를 확인합니다.']);
  });
  it('담당자가 적은 글머리표와 번호는 떼고 내용은 그대로 둡니다', () => {
    expect(splitKeyPoints('- 첫째\n• 둘째\n1. 셋째\n2) 넷째')).toEqual(['첫째', '둘째', '셋째', '넷째']);
    expect(splitKeyPoints('1.5배 늘립니다\n-10% 할인 안내')).toEqual(['1.5배 늘립니다', '-10% 할인 안내']);
  });
  it('적힌 내용이 없으면 요점이 없습니다', () => {
    expect(splitKeyPoints(null)).toEqual([]);
    expect(splitKeyPoints('  \n ')).toEqual([]);
  });
});
