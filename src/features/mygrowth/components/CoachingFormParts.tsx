import { useState, type ReactNode } from 'react';
import { AlertCircle, Check, Loader2, Save, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { k } from '../uiText';

/** Layout-only helpers for recording coaching on a phone: large touch targets, quick picks and confirmation steps. No data access. */

/** Wrapper class for forms and lists that are mostly used on a phone (see `.mg-touch` in index.css). */
export const touchArea = 'mg-touch';

export function QuickPicks({ label, options, value, onPick }: { label: string; options: { label: string; value: string }[]; value: string; onPick: (value: string) => void }) {
  return <div role="group" aria-label={label} className="flex min-w-0 flex-wrap gap-2">
    {options.map(o => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onPick(o.value)}
      className={`rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${value === o.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground active:bg-secondary'}`}>{o.label}</button>)}
  </div>;
}

export interface PickerPerson { user_id: string; full_name: string }

/** Staff selection with whole-row touch targets, a selected summary that can be undone, and search. */
export function StaffPicker({ title, staff, selected, onChange, branchChosen, allowSelectAll = false }: { title: string; staff: PickerPerson[]; selected: string[]; onChange: (ids: string[]) => void; branchChosen: boolean; allowSelectAll?: boolean }) {
  const [search, setSearch] = useState('');
  const filtered = staff.filter(s => s.full_name.includes(search.trim()));
  const chosen = staff.filter(s => selected.includes(s.user_id));
  const toggle = (id: string, on: boolean) => onChange(on ? [...new Set([...selected, id])] : selected.filter(x => x !== id));
  return <div className="min-w-0 space-y-4">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <h2 className="font-semibold">{title} <span aria-live="polite" className={selected.length ? 'text-success' : 'text-muted-foreground'}>{selected.length}{k('명 선택')}</span></h2>
      {allowSelectAll && <Button type="button" variant="outline" disabled={!filtered.length} onClick={() => onChange([...new Set([...selected, ...filtered.map(s => s.user_id)])])}>{k('검색 결과 전체 선택')}</Button>}
    </div>
    {chosen.length > 0 && <ul aria-label={k('선택한 직원')} className="flex min-w-0 flex-wrap gap-2">
      {chosen.map(s => <li key={s.user_id}><button type="button" aria-label={k('{{name}} 선택 해제', { name: s.full_name })} onClick={() => toggle(s.user_id, false)} className="inline-flex max-w-full items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="min-w-0 truncate">{s.full_name}</span><X className="h-4 w-4 shrink-0" /></button></li>)}
    </ul>}
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" enterKeyHint="search" aria-label={k('{{title}} 검색', { title })} placeholder={k('직원 이름 검색')} className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
    </div>
    {!branchChosen ? <p className="py-4 text-sm text-muted-foreground">{k('지점을 선택해 주십시오.')}</p>
    : filtered.length === 0 ? <p className="py-4 text-sm text-muted-foreground">{k('해당 직원이 없습니다.')}</p>
    : <ul className="grid min-w-0 gap-2 sm:grid-cols-2">{filtered.map(s => { const on = selected.includes(s.user_id); return <li key={s.user_id} className="min-w-0">
      <label className={`flex min-h-14 min-w-0 cursor-pointer items-center gap-3 rounded-lg border-2 px-4 py-3 transition-colors ${on ? 'border-primary bg-primary/5 font-medium' : 'border-border/80 bg-background active:bg-secondary'}`}>
        <Checkbox className="h-6 w-6 shrink-0" aria-label={k('{{name}} 선택', { name: s.full_name })} checked={on} onCheckedChange={checked => toggle(s.user_id, Boolean(checked))} />
        <span className="min-w-0 flex-1 break-words">{s.full_name}</span>
        {on && <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />}
      </label>
    </li>; })}</ul>}
  </div>;
}

/**
 * Save and cancel buttons. On a phone the bar stays at the bottom of the screen within thumb reach,
 * names the items still missing, and asks before discarding what was typed.
 * It sits above the learner bottom menu when that menu is on screen (see MobileGrowthNav).
 */
export function FormActionBar({ pending, saveLabel, missing, error, dirty, onCancel }: { pending: boolean; saveLabel: ReactNode; missing: string[]; error?: string; dirty: boolean; onCancel: () => void }) {
  const [asking, setAsking] = useState(false);
  return <div className={`sticky z-20 -mx-6 space-y-3 border-t border-border bg-background/95 px-6 pt-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:!p-0 md:backdrop-blur-none`} style={{ bottom: 'var(--mg-bottom-nav, 0px)', paddingBottom: 'calc(0.75rem + var(--mg-bottom-safe, env(safe-area-inset-bottom)))' }}>
    {error && <p role="alert" className="flex min-w-0 items-start gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{error}</span></p>}
    {!error && missing.length > 0 && <p className="min-w-0 break-words text-sm text-muted-foreground"><span className="font-medium text-foreground">{k('입력이 남은 항목')}</span> · {missing.length > 3 ? k('{{first}} 외 {{n}}개', { first: missing[0], n: missing.length - 1 }) : missing.join(', ')}</p>}
    <div className="flex min-w-0 gap-3 md:justify-end">
      <Button type="button" variant="outline" className="h-12 shrink-0 px-5 text-base md:h-10 md:text-sm" disabled={pending} onClick={() => dirty ? setAsking(true) : onCancel()}>{k('취소')}</Button>
      <Button type="submit" className="h-12 min-w-0 flex-1 text-base md:h-10 md:flex-none md:text-sm" disabled={pending}>{pending ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" /> : <Save className="h-5 w-5" />}{saveLabel}</Button>
    </div>
    <AlertDialog open={asking} onOpenChange={setAsking}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{k('작성 중인 내용을 지울까요?')}</AlertDialogTitle><AlertDialogDescription>{k('지금 나가면 입력한 내용이 저장되지 않습니다.')}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter className="gap-2"><AlertDialogCancel className="h-12 text-base sm:h-10 sm:text-sm">{k('계속 작성')}</AlertDialogCancel><AlertDialogAction className="h-12 text-base sm:h-10 sm:text-sm" onClick={onCancel}>{k('지우고 나가기')}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}

/** Last look at who, when and how long before a record is written. */
export function SaveConfirm({ open, onOpenChange, rows, onConfirm, confirmLabel }: { open: boolean; onOpenChange: (open: boolean) => void; rows: [string, string][]; onConfirm: () => void; confirmLabel: ReactNode }) {
  return <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent className="max-h-[85dvh] overflow-y-auto">
      <AlertDialogHeader><AlertDialogTitle>{k('이대로 저장할까요?')}</AlertDialogTitle><AlertDialogDescription>{k('저장하기 전에 한 번 더 확인해 주십시오.')}</AlertDialogDescription></AlertDialogHeader>
      <dl className="min-w-0 space-y-3 text-left">{rows.map(([label, value]) => <div key={label} className="flex min-w-0 gap-3 border-b border-border/80 pb-3"><dt className="w-24 shrink-0 text-sm text-muted-foreground">{label}</dt><dd className="min-w-0 flex-1 break-words font-medium">{value}</dd></div>)}</dl>
      <AlertDialogFooter className="gap-2"><AlertDialogCancel className="h-12 text-base sm:h-10 sm:text-sm">{k('다시 확인')}</AlertDialogCancel><AlertDialogAction className="h-12 text-base sm:h-10 sm:text-sm" onClick={onConfirm}>{confirmLabel}</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

/** Names of required items that are still empty, in screen order. */
export function missingItems(items: [label: string, filled: boolean][]) { return items.filter(([, ok]) => !ok).map(([label]) => label); }
