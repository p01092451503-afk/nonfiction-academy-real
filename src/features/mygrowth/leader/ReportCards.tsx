import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Textarea } from '@/components/ui/textarea';
import { k } from '../uiText';
import CoachingText from '../components/CoachingText';
import type { LeaderReport } from './data';

const day = (iso: string) => new Date(iso).toLocaleDateString('ko-KR');

function FeedbackForm({ reportId }: { reportId: string }) {
  const client = useQueryClient();
  const [body, setBody] = useState('');
  const save = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc('mygrowth_ll_report_feedback_add', { _report: reportId, _body: body }); if (error) throw error; },
    onSuccess: async () => { setBody(''); await client.invalidateQueries({ queryKey: ['mygrowth-ll-reports'] }); },
  });
  return (
    <form className="min-w-0 space-y-2" onSubmit={(e) => { e.preventDefault(); if (body.trim()) save.mutate(); }}>
      <Textarea aria-label={k('트레이너 피드백')} placeholder={k('트레이너 피드백')} rows={3} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
      {save.isError && <p role="alert" className="text-sm text-destructive">{k('저장하지 못했습니다.')}</p>}
      <div className="flex justify-end"><Button type="submit" size="sm" disabled={!body.trim() || save.isPending}>{k('피드백 저장')}</Button></div>
    </form>
  );
}

/** 먼슬리 리포트 목록: 접고 펼치며, 피드백은 볼 수 있는 사람에게만 내려옵니다. */
export default function ReportCards({ reports, canFeedback = false, defaultOpen = false }: { reports: LeaderReport[]; canFeedback?: boolean; defaultOpen?: boolean }) {
  if (!reports.length) return <p className="py-8 text-muted-foreground">{k('이 달에 작성된 리포트가 없습니다.')}</p>;
  return (
    <ul className="min-w-0">
      {reports.map((report) => (
        <li key={report.id} className="min-w-0 border-b-2 border-border/80">
          <Collapsible defaultOpen={defaultOpen}>
            <CollapsibleTrigger className="group flex w-full min-w-0 items-center justify-between gap-3 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0">
                <span className="block break-words font-semibold">{report.branch_name}</span>
                <span className="block text-xs text-muted-foreground">{report.leader_name} · {day(report.updated_at)}{report.feedback ? ` · ${k('피드백')} ${report.feedback.length}` : ''}</span>
              </span>
              <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent className="min-w-0 space-y-4 pb-4">
              <CoachingText value={report.body} />
              {report.feedback && report.feedback.length > 0 && (
                <div className="min-w-0 space-y-2 rounded-lg bg-secondary/50 p-3">
                  <h4 className="text-sm font-semibold">{k('트레이너 피드백')}</h4>
                  {report.feedback.map((item, index) => (
                    <div key={index} className="min-w-0 text-sm"><p className="text-xs text-muted-foreground">{item.author} · {day(item.created_at)}</p><p className="whitespace-pre-wrap break-words">{item.body}</p></div>
                  ))}
                </div>
              )}
              {canFeedback && <FeedbackForm reportId={report.id} />}
            </CollapsibleContent>
          </Collapsible>
        </li>
      ))}
    </ul>
  );
}
