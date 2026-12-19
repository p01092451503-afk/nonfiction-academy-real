import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { k } from '../uiText';
import { newQuestion, QUESTION_TYPE_LABEL, type QuestionType, type SurveyQuestion } from '../survey';

const TYPES = Object.keys(QUESTION_TYPE_LABEL) as QuestionType[];

/** 설문 문항 편집: 객관식(단일·복수)·주관식·척도형(5점). locked이면 응답이 있어 바꿀 수 없습니다. */
export default function QuestionEditor({ questions, onChange, locked = false }: { questions: SurveyQuestion[]; onChange: (next: SurveyQuestion[]) => void; locked?: boolean }) {
  const patch = (index: number, change: Partial<SurveyQuestion>) => onChange(questions.map((q, i) => (i === index ? { ...q, ...change } : q)));
  const setType = (index: number, type: QuestionType) => {
    const withOptions = type === 'single' || type === 'multi';
    const q = questions[index];
    onChange(questions.map((item, i) => (i === index ? { id: q.id, type, text: q.text, required: q.required, ...(withOptions ? { options: q.options?.length ? q.options : ['', ''] } : {}) } : item)));
  };
  return <fieldset disabled={locked} className="min-w-0 space-y-4">
    <legend className="text-sm font-medium">{k('문항')} <span className="font-normal text-muted-foreground">{k('{{n}}개', { n: questions.length })}</span></legend>
    {locked && <p className="text-sm text-muted-foreground">{k('응답이 들어온 설문은 문항과 익명 설정을 바꿀 수 없습니다.')}</p>}
    <ol className="min-w-0 space-y-4">{questions.map((q, i) => <li key={q.id} className="min-w-0 space-y-3 rounded-lg border border-border p-4">
      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64 space-y-2"><Label htmlFor={`q-text-${q.id}`}>{k('{{n}}번 질문', { n: i + 1 })}</Label><Textarea id={`q-text-${q.id}`} rows={2} maxLength={500} value={q.text} onChange={e => patch(i, { text: e.target.value })} /></div>
        <div className="w-full space-y-2 sm:w-52"><Label htmlFor={`q-type-${q.id}`}>{k('문항 유형')}</Label>
          <Select value={q.type} onValueChange={v => setType(i, v as QuestionType)}><SelectTrigger id={`q-type-${q.id}`}><SelectValue /></SelectTrigger><SelectContent>{TYPES.map(type => <SelectItem key={type} value={type}>{k(QUESTION_TYPE_LABEL[type])}</SelectItem>)}</SelectContent></Select></div>
      </div>
      {(q.type === 'single' || q.type === 'multi') && <div className="min-w-0 space-y-2">
        <p className="text-sm text-muted-foreground">{k('선택지')}</p>
        {(q.options ?? []).map((option, oi) => <div key={oi} className="flex min-w-0 items-center gap-2">
          <Input aria-label={k('{{n}}번 질문', { n: i + 1 }) + ' ' + k('선택지 {{n}}', { n: oi + 1 })} maxLength={200} value={option} onChange={e => patch(i, { options: (q.options ?? []).map((o, x) => (x === oi ? e.target.value : o)) })} />
          <Button type="button" variant="ghost" size="icon" aria-label={k('선택지 {{n}}', { n: oi + 1 }) + ' ' + k('삭제')} disabled={(q.options ?? []).length <= 2} onClick={() => patch(i, { options: (q.options ?? []).filter((_, x) => x !== oi) })}><Trash2 className="h-4 w-4" /></Button>
        </div>)}
        <Button type="button" variant="outline" size="sm" disabled={(q.options ?? []).length >= 10} onClick={() => patch(i, { options: [...(q.options ?? []), ''] })}><Plus className="h-4 w-4" />{k('선택지 추가')}</Button>
      </div>}
      {q.type === 'scale' && <p className="text-sm text-muted-foreground">{k('1점(전혀 그렇지 않다)부터 5점(매우 그렇다)까지 고릅니다.')}</p>}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Switch id={`q-req-${q.id}`} checked={q.required} onCheckedChange={required => patch(i, { required })} /><Label htmlFor={`q-req-${q.id}`}>{k('필수 문항')}</Label></div>
        <Button type="button" variant="ghost" size="sm" disabled={questions.length <= 1} onClick={() => onChange(questions.filter((_, x) => x !== i))}><Trash2 className="h-4 w-4" />{k('문항 삭제')}</Button>
      </div>
    </li>)}</ol>
    <Button type="button" variant="outline" disabled={questions.length >= 30} onClick={() => onChange([...questions, newQuestion()])}><Plus className="h-4 w-4" />{k('문항 추가')}</Button>
  </fieldset>;
}
