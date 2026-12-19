/**
 * 담당자 화면의 코칭 기록은 서버가 "관찰: …", "매니저 피드백: …", "다음 실행: …"을 한 글로 이어 저장합니다.
 * 항목별로 다시 나눠 각 항목의 글 서식(편집기 표시)이 그대로 적용되게 하고, 예전 용어 라벨은 현재 용어로 바꿔 보여 줍니다.
 * 저장된 원문은 바꾸지 않습니다.
 */
const LABELS: Record<string, string> = {
  '관찰': '코칭 주제',
  '현장 관찰': '현장 관찰',
  '매니저 피드백': '코칭 내용',
  '관련 자료': '관련 자료',
  '트레이너 피드백': '트레이너 피드백',
  '다음 실행': '다음 실행',
};
const START = new RegExp(`^(${Object.keys(LABELS).sort((a, b) => b.length - a.length).join('|')}): ?`);

export interface SummarySection { label: string | null; text: string }

export function splitCoachingSummary(summary: string | null | undefined): SummarySection[] {
  const sections: SummarySection[] = [];
  for (const line of (summary ?? '').split('\n')) {
    const match = line.match(START);
    if (match) sections.push({ label: LABELS[match[1]], text: line.slice(match[0].length) });
    else if (sections.length) sections[sections.length - 1].text += `\n${line}`;
    else sections.push({ label: null, text: line });
  }
  return sections.filter(section => section.text.trim());
}
