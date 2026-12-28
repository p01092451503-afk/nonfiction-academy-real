import { k } from '../uiText';
import type { LightKind } from '../lightItems';

/** Keep=초록, Problem=빨강. */
export const lightSections = (): { kind: LightKind; title: string; dot: string }[] => [
  { kind: 'keep', title: k('Keep | 유지할 강점'), dot: 'bg-success' },
  { kind: 'problem', title: k('Problem | 개선이 필요한 부분'), dot: 'bg-destructive' },
  { kind: 'try', title: k('Try | 실천할 행동'), dot: 'bg-primary' },
];
