import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ClipboardList, Loader2, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { k } from '../uiText';
import { growthDate } from '../localization';
import { answerText, cleanAnswers, missingRequired, SCALE, type SurveyAnswers } from '../survey';
import { useTrainingSurvey } from './surveyData';

/** 직원 집합 교육 상세의 「교육 피드백」. 설문이 없거나 응답 대상이 아니면 아무것도 보이지 않습니다. */
export default function TrainingSurvey({ trainingId }: { trainingId: string }) { useTranslation();
  const { user } = useUser(); const client = useQueryClient();
  const query = useTrainingSurvey(trainingId);
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [notice, setNotice] = useState('');
  const survey = query.isError ? null : query.data;
  const submit = useMutation({ mutationFn: async () => {
    if (!survey) throw new Error('no survey');
    const { error } = await supabase.rpc('mygrowth_survey_submit', { _survey: survey.id, _answers: cleanAnswers(survey.questions, answers) });
    if (error) throw error;
  }, onSuccess: async () => { setNotice(k('교육 피드백을 제출했습니다.')); await client.invalidateQueries({ queryKey: ['mygrowth-training-survey', user?.id, trainingId] }); },
    onError: async (e: { code?: string }) => { setNotice(e.code === '23505' ? k('이미 제출한 설문입니다.') : e.code === '22023' ? k('필수 문항과 답변을 확인해 주십시오. 마감된 설문일 수 있습니다.') : k('제출하지 못했습니다. 다시 시도해 주십시오.')); await client.invalidateQueries({ queryKey: ['mygrowth-training-survey', user?.id, trainingId] }); } });
  if (!survey) return null;
  const set = (id: string, value: SurveyAnswers[string]) => setAnswers(prev => ({ ...prev, [id]: value }));
  const missing = missingRequired(survey.questions, answers);
  const head = <><h3 className="flex min-w-0 items-center gap-2 font-semibold"><ClipboardList className="h-5 w-5 shrink-0" aria-hidden="true" />{k('교육 피드백')}</h3>
    <div className="min-w-0"><p className="break-words font-medium">{survey.title}</p>{survey.description && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{survey.description}</p>}
      <p className="mt-1 text-xs text-muted-foreground">{survey.anonymous ? k('익명 설문입니다. 결과에 이름이 표시되지 않습니다.') : k('실명 설문입니다. 결과에 이름이 표시됩니다.')}</p></div></>;
  if (survey.my_response) return <section aria-label={k('교육 피드백')} className="min-w-0 space-y-4 border-t border-border pt-5">{head}
    <p role="status" className="text-sm">{notice || k('제출을 마쳤습니다.')} <span className="text-muted-foreground">{growthDate(survey.my_response.submitted_at)}</span></p>
    <dl className="min-w-0 space-y-3">{survey.questions.map((q, i) => <div key={q.id} className="min-w-0"><dt className="text-sm text-muted-foreground break-words">{i + 1}. {q.text}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{answerText(q, survey.my_response!.answers[q.id]) || k('답하지 않음')}</dd></div>)}</dl>
  </section>;
  if (survey.status !== 'open') return <section aria-label={k('교육 피드백')} className="min-w-0 space-y-4 border-t border-border pt-5">{head}<p className="text-sm text-muted-foreground">{k('마감된 설문입니다.')}</p></section>;
  return <section aria-label={k('교육 피드백')} className="min-w-0 space-y-4 border-t border-border pt-5">{head}
    <form className="min-w-0 space-y-5" onSubmit={e => { e.preventDefault(); setNotice(''); if (!missing.length) submit.mutate(); }}>
      <fieldset disabled={submit.isPending} className="min-w-0 space-y-5">{survey.questions.map((q, i) => { const name = `survey-${survey.id}-${q.id}`; return <div key={q.id} role="group" aria-labelledby={`${name}-label`} className="min-w-0 space-y-2">
        <p id={`${name}-label`} className="break-words text-sm font-medium">{i + 1}. {q.text}{q.required ? <span className="text-destructive"> *</span> : <span className="font-normal text-muted-foreground"> {k('· 선택')}</span>}</p>
        {q.type === 'single' && <RadioGroup value={answers[q.id] === undefined ? '' : String(answers[q.id])} onValueChange={v => set(q.id, Number(v))} className="gap-2">{(q.options ?? []).map((o, oi) => <div key={oi} className="flex min-w-0 items-center gap-2"><RadioGroupItem id={`${name}-${oi}`} value={String(oi)} /><Label htmlFor={`${name}-${oi}`} className="min-w-0 break-words font-normal">{o}</Label></div>)}</RadioGroup>}
        {q.type === 'multi' && <div className="grid gap-2">{(q.options ?? []).map((o, oi) => { const picked = Array.isArray(answers[q.id]) ? answers[q.id] as number[] : []; return <div key={oi} className="flex min-w-0 items-center gap-2"><Checkbox id={`${name}-${oi}`} checked={picked.includes(oi)} onCheckedChange={on => set(q.id, on ? [...picked, oi].sort((a, b) => a - b) : picked.filter(x => x !== oi))} /><Label htmlFor={`${name}-${oi}`} className="min-w-0 break-words font-normal">{o}</Label></div>; })}</div>}
        {q.type === 'scale' && <RadioGroup value={answers[q.id] === undefined ? '' : String(answers[q.id])} onValueChange={v => set(q.id, Number(v))} className="flex flex-wrap gap-4">{SCALE.map(n => <div key={n} className="flex items-center gap-2"><RadioGroupItem id={`${name}-${n}`} value={String(n)} /><Label htmlFor={`${name}-${n}`} className="font-normal">{k('{{n}}점', { n })}</Label></div>)}</RadioGroup>}
        {q.type === 'text' && <Textarea aria-labelledby={`${name}-label`} rows={3} maxLength={2000} value={typeof answers[q.id] === 'string' ? answers[q.id] as string : ''} onChange={e => set(q.id, e.target.value)} />}
      </div>; })}</fieldset>
      {notice && <p role="alert" className="text-sm text-destructive break-words">{notice}</p>}
      {missing.length > 0 && <p className="text-sm text-muted-foreground">{k('필수 문항 {{n}}번에 답해 주십시오.', { n: missing.join(', ') })}</p>}
      <Button type="submit" disabled={missing.length > 0 || submit.isPending}>{submit.isPending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Send className="h-4 w-4" />}{k('제출하기')}</Button>
      <p className="text-xs text-muted-foreground">{k('제출한 뒤에는 고칠 수 없습니다.')}</p>
    </form>
  </section>;
}
