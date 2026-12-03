import { describe, expect, it } from 'vitest';
import { EDITOR_PREFIX, editorBody, editorValue, editorTextSchema, formatEditorText, isEditorText } from './coachingEditorText';

describe('코칭 글 편집 저장 호환', () => {
  it('기존 기록은 기호와 줄바꿈을 그대로 보존합니다', () => {
    const original = '**원문**\n- 기존 메모';
    expect(editorBody(original)).toBe(original);
    expect(isEditorText(original)).toBe(false);
  });
  it('편집 표시와 원문을 함께 저장하고 다시 읽습니다', () => {
    const formatted = formatEditorText('고객 응대', 0, 5, 'bold');
    expect(formatted.text).toBe('**고객 응대**');
    expect(editorBody(editorValue(formatted.text, true))).toBe('**고객 응대**');
  });
  it('여러 줄을 번호 목록으로 정리합니다', () => {
    expect(formatEditorText('관찰\n결과', 0, 5, 'ordered').text).toBe('1. 관찰\n2. 결과');
  });
  it('빈 입력에는 저장 형식 표시를 남기지 않습니다', () => expect(editorValue('', true)).toBe(''));
  it('저장 형식 표시를 포함한 기존 5000자 제한을 지킵니다', () => {
    expect(editorTextSchema.safeParse(EDITOR_PREFIX + '가'.repeat(5000 - EDITOR_PREFIX.length)).success).toBe(true);
    expect(editorTextSchema.safeParse(EDITOR_PREFIX + '가'.repeat(5001 - EDITOR_PREFIX.length)).success).toBe(false);
  });
});