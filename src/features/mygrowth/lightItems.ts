/** 트레이너 코칭의 Keep / Problem / Try 항목과 L.I.G.H.T. 단계. 서버도 같은 규칙을 다시 검사합니다. */
export const LIGHT_STEPS = ['L', 'I', 'G', 'H', 'T'] as const;
export type LightStep = (typeof LIGHT_STEPS)[number];
export type LightKind = 'keep' | 'problem' | 'try';
export const LIGHT_KINDS: LightKind[] = ['keep', 'problem', 'try'];
export const MAX_LIGHT_ITEMS = 30;
export const MAX_LIGHT_TEXT = 2000;

export interface LightItem { key: string; kind: LightKind; step: LightStep | ''; observed: string; feedback: string }
export const newLightItem = (kind: LightKind): LightItem => ({ key: crypto.randomUUID(), kind, step: '', observed: '', feedback: '' });

const untouched = (item: LightItem) => !item.step && !item.observed.trim() && !item.feedback.trim();

/** 아무것도 적지 않은 줄은 저장하지 않습니다. */
export const filledItems = (items: LightItem[]) => items.filter((item) => !untouched(item));

/** 적기 시작한 항목은 단계·행동이 있어야 하고, Keep·Problem 은 코칭 피드백까지 있어야 합니다. */
export function incompleteItems(items: LightItem[]) {
  return filledItems(items).filter((item) => !item.step || !item.observed.trim() || (item.kind !== 'try' && !item.feedback.trim()));
}

/** 서버로 보내는 값. 순서는 Keep → Problem → Try 입니다. */
export function lightPayload(items: LightItem[]) {
  return LIGHT_KINDS.flatMap((kind) => filledItems(items).filter((item) => item.kind === kind)
    .map((item) => ({ kind, step: item.step, observed: item.observed.trim(), ...(kind === 'try' ? {} : { feedback: item.feedback.trim() }) })));
}

/** 「집중 성장 영역」 표시: Problem 단계를 L·I·G·H·T 순서로 적습니다. */
export function focusLabel(steps: readonly string[]) {
  return LIGHT_STEPS.filter((step) => steps.includes(step)).join(' / ');
}
