import { CalendarCheck, CheckCircle2, MessageSquareText, CircleDashed, Clock, ListChecks } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import RoleFlowChart from './RoleFlowChart';
import { DECISIONS, FEATURES, STATUS_LABEL, summarize, type FeatureStatus } from './progressData';

const icon: Record<FeatureStatus, typeof CheckCircle2> = { done: CheckCircle2, partial: CircleDashed, waiting: Clock, excluded: Clock };
const tone: Record<FeatureStatus, string> = { done: 'text-primary', partial: 'text-muted-foreground', waiting: 'text-destructive', excluded: 'text-muted-foreground' };

export default function DevStatus() {
  const s = summarize();
  const open = FEATURES.filter(f => f.status !== 'done' && f.status !== 'excluded');
  const stats = [['전체 기능', s.total], ['완료', s.done], ['일부 완료', s.partial], ['범위 제외', s.excluded], ['미확정 안건', s.decisions]] as const;
  return <div className="min-w-0 space-y-8">
    <header className="border-b-2 border-border/80 pb-4 min-w-0">
      <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-semibold"><ListChecks className="h-6 w-6 shrink-0" />개발 현황 요약</h1>
      <p className="text-muted-foreground mt-1">11월 18일 고객 답변 반영 · 직원·스토어매니저·러닝 리더·트레이너·관리자</p>
    </header>
    <section className="min-w-0 space-y-3">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
        <div><p className="text-sm text-muted-foreground">완료율</p><p className="text-4xl font-semibold">{s.rate}%</p></div>
        <p className="text-sm text-muted-foreground">남은 비율 <span className="font-semibold text-foreground">{s.remaining}%</span></p>
      </div>
      <Progress value={s.rate} aria-label="완료율" />
      <p className="text-xs text-muted-foreground">완료 1점 · 일부 완료 0.5점 · 대기 0점으로 계산한 참고 수치입니다. 외부 성과·과거 자료 이관·번역 및 추가 피드백 3개는 현재 개발 범위에서 제외했습니다. 기능별 개발 검수 16개는 완료했으며, 고객 실제 자료·기기와 운영 반영·최종 검수는 마지막 항목에서 별도로 확인합니다.</p>
      <p className="text-sm text-muted-foreground">현재 마이그로스 다국어 작업은 아직 진행하지 않았습니다. 디자인 커스터마이징은 진행 예정이므로, 이번 검수는 화면의 모양보다 기능과 사용 흐름을 중심으로 확인해 주십시오.</p>
    </section>
    <section className="grid min-w-0 grid-cols-2 gap-4 sm:grid-cols-5">
      {stats.map(([k, v]) => <div key={k} className="min-w-0 rounded-lg border border-border p-4"><p className="text-sm text-muted-foreground">{k}</p><p className="text-2xl font-semibold">{v}</p></div>)}
    </section>
    <section className="min-w-0 space-y-2 border-b-2 border-border/80 pb-5">
      <h2 className="font-semibold">고객사 사용자 시안 반영</h2>
      <p className="text-sm text-muted-foreground">교육·코칭은 실시 후 결과를 기록합니다. 본사 코칭 공개·지점 이동 전 기록 조회·계획 잠금·복습 합산을 반영했습니다. 스탬프·주의 표시·평균·후속 기간과 알림은 제외합니다. 비율은 회의에서 확정한 현재 개발 범위를 기준으로 다시 계산했습니다.</p>
    </section>
    <RoleFlowChart />
    <section className="min-w-0" aria-labelledby="decisions-title">
      <h2 id="decisions-title" className="flex items-center gap-2 font-semibold"><MessageSquareText className="h-5 w-5" />고객 회의 결정·반영 결과 {DECISIONS.length}개</h2>
      <p className="text-sm text-muted-foreground mt-1">작성해 주신 답변을 기준으로 반영·제외·보류를 구분했습니다.</p>
      <ol className="mt-2">{DECISIONS.map(d => <li key={d.no} className="min-w-0 border-b-2 border-border/80 py-4">
        <p className="font-medium break-words">{d.no}. {d.title} · {d.disposition}</p>
        <p className="mt-1 text-sm text-muted-foreground break-words">{d.why}</p>
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">{d.result}</span>
          {d.options.map(o => <span key={o} className="rounded-full border border-border px-2 py-0.5">{o}</span>)}
          <span className="ml-1 text-muted-foreground break-words">관련 기능: {d.features.map(n => `${n}. ${FEATURES.find(f => f.no === n)?.name ?? ''}`).join(' · ')}</span>
        </div>
      </li>)}</ol>
    </section>
    <section className="min-w-0">
      <h2 className="flex items-center gap-2 font-semibold"><CalendarCheck className="h-5 w-5" />남은 항목 {open.length}개</h2>
      <ul>{open.map(f => { const I = icon[f.status]; return <li key={f.no} className="flex min-w-0 items-start gap-3 border-b-2 border-border/80 py-3">
        <I className={`mt-0.5 h-5 w-5 shrink-0 ${tone[f.status]}`} />
        <div className="min-w-0 flex-1"><p className="font-medium break-words">{f.no}. {f.name} <span className="ml-1 text-xs text-muted-foreground">{STATUS_LABEL[f.status]}{f.needsDecision ? ' · 고객 결정 필요' : ''}</span></p><p className="text-sm text-muted-foreground break-words">{f.note}</p></div>
      </li>; })}</ul>
    </section>
    <section className="min-w-0"><h2 className="font-semibold">현재 범위에서 제외한 기능 {s.excluded}개</h2><ul>{FEATURES.filter(f => f.status === 'excluded').map(f => <li key={f.no} className="border-b-2 border-border/80 py-3"><p className="font-medium">{f.no}. {f.name}</p><p className="mt-1 text-sm text-muted-foreground">{f.note}</p></li>)}</ul></section>
    <section className="min-w-0">
      <h2 className="font-semibold">완료한 기능 {s.done}개</h2>
      <ul>{FEATURES.filter(f => f.status === 'done').map(f => <li key={f.no} className="flex min-w-0 items-start gap-3 border-b-2 border-border/80 py-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><p className="font-medium">{f.no}. {f.name}</p><p className="text-sm text-muted-foreground">{f.note}</p></div></li>)}</ul>
    </section>
  </div>;
}
