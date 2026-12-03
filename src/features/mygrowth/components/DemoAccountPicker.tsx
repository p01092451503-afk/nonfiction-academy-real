import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';

/** 시연 계정 빠른 선택. 검수 초안 미리보기 주소에서만 보이며 운영 사이트에는 나타나지 않는다. */
/** 검수 초안에만 존재하는 가상 시연 계정의 공용 비밀번호. 운영에는 이 계정들이 없다. */
export const DEMO_PASSWORD = 'Reviewer!2026draft';

export const DEMO_ACCOUNTS = [
  { email: 'growth-regular@draft.invalid', label: '직원(판매사원)' },
  { email: 'growth-senior-a@draft.invalid', label: '선임매니저 · 검수 성수 지점' },
  { email: 'mygrowth-reviewer@example.com', label: '본사 교육팀' },
];

export function isDemoHost(host: string) {
  return host === 'localhost' || host.startsWith('id-preview-24--');
}

export default function DemoAccountPicker({ value, onSelect }: { value: string; onSelect: (email: string) => void }) {
  if (typeof window === 'undefined' || !isDemoHost(window.location.hostname)) return null;
  return (
    <fieldset className="space-y-2 rounded-xl border border-border p-4">
      <legend className="px-1 text-xs font-medium text-muted-foreground">시연 계정 선택</legend>
      <RadioGroup value={value} onValueChange={onSelect} className="gap-2">
        {DEMO_ACCOUNTS.map((a) => (
          <div key={a.email} className="flex min-w-0 items-center gap-2">
            <RadioGroupItem id={`demo-${a.email}`} value={a.email} />
            <Label htmlFor={`demo-${a.email}`} className="min-w-0 cursor-pointer text-sm">
              {a.label} <span className="text-muted-foreground">{a.email}</span>
            </Label>
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
