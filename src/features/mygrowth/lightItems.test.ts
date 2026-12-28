import { describe, expect, it } from 'vitest';
import { focusLabel, incompleteItems, lightPayload, type LightItem } from './lightItems';

const item = (kind: LightItem['kind'], step: LightItem['step'], observed = '행동', feedback = '피드백'): LightItem => ({ key: `${kind}${step}`, kind, step, observed, feedback: kind === 'try' ? '' : feedback });

describe('Keep / Problem / Try', () => {
  it('Keep·Problem 은 단계·관찰 행동·코칭 피드백이, Try 는 단계·실천할 행동이 있어야 합니다', () => {
    expect(incompleteItems([item('keep', 'L'), item('problem', 'T'), item('try', 'I')])).toEqual([]);
    expect(incompleteItems([item('keep', ''), item('problem', 'T', '행동', ''), item('try', 'I', '')])).toHaveLength(3);
  });
  it('비워 둔 줄은 저장하지 않고 Keep·Problem·Try 순서로 보냅니다', () => {
    const payload = lightPayload([item('try', 'H'), item('keep', '', '', ''), item('problem', 'G'), item('keep', 'L')]);
    expect(payload.map((p) => `${p.kind}:${p.step}`)).toEqual(['keep:L', 'problem:G', 'try:H']);
    expect(payload[2]).not.toHaveProperty('feedback');
  });
  it('집중 성장 영역은 Problem 단계를 L·I·G·H·T 순서로 보여 줍니다', () => {
    expect(focusLabel(['T', 'L', 'G'])).toBe('L / G / T');
  });
});
