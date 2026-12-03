import { ArrowRight, Users } from 'lucide-react';
import { ROLE_FLOWS, STATUS_LABEL, flowSummary } from './progressData';

const seg = { done: 'bg-primary', partial: 'bg-primary/40', waiting: 'bg-destructive/60' } as const;

export default function RoleFlowChart() {
  return <section className="min-w-0 space-y-6">
    <div className="min-w-0">
      <h2 className="flex items-center gap-2 font-semibold"><Users className="h-5 w-5" />역할별 교육 흐름 개발 현황</h2>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        {(['done', 'partial', 'waiting'] as const).map(k => <span key={k} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${seg[k]}`} />{STATUS_LABEL[k]}</span>)}
      </div>
    </div>
    {ROLE_FLOWS.map(flow => { const s = flowSummary(flow); return <div key={flow.role} className="min-w-0 rounded-lg border border-border p-4 space-y-4">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
        <div className="min-w-0"><p className="font-semibold">{flow.role}</p><p className="text-sm text-muted-foreground">{flow.desc}</p></div>
        <p className="text-sm text-muted-foreground">완료율 <span className="text-xl font-semibold text-foreground">{s.rate}%</span> · 남은 {s.remaining}%</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground">
        {s.steps.map((st, i) => <span key={st.label} className="flex items-center gap-1">{i > 0 && <ArrowRight className="h-3 w-3" />}{st.label}</span>)}
      </div>
      <ul className="space-y-3">{s.steps.map((st, i) => <li key={st.label} className="grid min-w-0 grid-cols-[minmax(0,8rem)_minmax(0,1fr)_3rem] items-center gap-3 text-sm sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_3.5rem]">
        <span className="truncate" title={st.label}>{i + 1}. {st.label}</span>
        <div className="flex h-5 min-w-0 gap-0.5 overflow-hidden rounded bg-muted" title={st.items.map(f => `${f.no}. ${f.name} — ${STATUS_LABEL[f.status]}`).join('\n')}>
          {st.items.map(f => <div key={f.no} className={`h-full flex-1 ${seg[f.status]}`} aria-label={`${f.name} ${STATUS_LABEL[f.status]}`} />)}
        </div>
        <span className="text-right font-medium">{st.rate}%</span>
      </li>)}</ul>
      <p className="text-xs text-muted-foreground">막대 한 칸이 관련 기능 하나입니다. 칸에 마우스를 올리면 기능 이름과 상태가 보입니다.</p>
    </div>; })}
  </section>;
}
