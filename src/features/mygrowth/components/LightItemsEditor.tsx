import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { k } from '../uiText';
import { LIGHT_STEPS, MAX_LIGHT_ITEMS, MAX_LIGHT_TEXT, newLightItem, type LightItem, type LightKind } from '../lightItems';
import { lightSections } from './lightSections';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

export default function LightItemsEditor({ items, onChange }: { items: LightItem[]; onChange: (items: LightItem[]) => void }) {
  const update = (key: string, patch: Partial<LightItem>) => onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  return (
    <div className="min-w-0 space-y-6">
      {lightSections().map(({ kind, title, dot }) => {
        const list = items.filter((item) => item.kind === kind);
        const action = kind === 'try' ? k('실천할 행동') : k('관찰 행동');
        return (
          <section key={kind} aria-label={title} className="min-w-0 space-y-3 border-b-2 border-border/80 pb-5">
            <h4 className="flex min-w-0 items-center gap-2 font-semibold"><span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />{title}</h4>
            {list.map((item, index) => {
              const id = `light-${item.key}`;
              const name = `${title} ${index + 1}`;
              return (
                <div key={item.key} className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-3">
                  <div className="flex min-w-0 items-end gap-2">
                    <div className="min-w-0 flex-1 space-y-1 sm:max-w-40">
                      <Label htmlFor={`${id}-step`}>{k('단계')}</Label>
                      <select id={`${id}-step`} aria-label={`${name} ${k('단계')}`} className={selectClass} value={item.step} onChange={(e) => update(item.key, { step: e.target.value as LightItem['step'] })}>
                        <option value="">{k('단계 선택')}</option>
                        {LIGHT_STEPS.map((step) => <option key={step} value={step}>{step}</option>)}
                      </select>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="ml-auto shrink-0" aria-label={`${name} ${k('삭제')}`} onClick={() => onChange(items.filter((other) => other.key !== item.key))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${id}-observed`}>{action}</Label>
                    <Textarea id={`${id}-observed`} aria-label={`${name} ${action}`} rows={2} maxLength={MAX_LIGHT_TEXT} value={item.observed} onChange={(e) => update(item.key, { observed: e.target.value })} />
                  </div>
                  {kind !== 'try' && (
                    <div className="space-y-1">
                      <Label htmlFor={`${id}-feedback`}>{k('코칭 피드백')}</Label>
                      <Textarea id={`${id}-feedback`} aria-label={`${name} ${k('코칭 피드백')}`} rows={2} maxLength={MAX_LIGHT_TEXT} value={item.feedback} onChange={(e) => update(item.key, { feedback: e.target.value })} />
                    </div>
                  )}
                </div>
              );
            })}
            <Button type="button" variant="outline" size="sm" disabled={items.length >= MAX_LIGHT_ITEMS} aria-label={`${title} ${k('항목 추가')}`} onClick={() => onChange([...items, newLightItem(kind as LightKind)])}><Plus className="h-4 w-4" />{k('항목 추가')}</Button>
          </section>
        );
      })}
    </div>
  );
}
