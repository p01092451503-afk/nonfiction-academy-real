import { Search, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { growthText } from '../localization';
import { emptyPlanFilters, type PlanFilters } from '../planFilters';

export default function PlanListFilters({ value, onChange, count, total, mine }: {
  value: PlanFilters; onChange: (value: PlanFilters) => void; count: number; total: number; mine: boolean;
}) {
  return <div role="search" aria-label={growthText('실행 계획 검색')} className="min-w-0 space-y-4">
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="min-w-0 space-y-2"><Label htmlFor="plan-list-search">{growthText('제목·직원·지점 검색')}</Label><div className="relative min-w-0"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input id="plan-list-search" className="pl-9" value={value.search} onChange={e => onChange({ ...value, search: e.target.value })}/></div></div>
      <div className="min-w-0 space-y-2"><Label>{growthText('교육·코칭 종류')}</Label><Select value={value.kind} onValueChange={kind => onChange({ ...value, kind })}><SelectTrigger aria-label={growthText('교육·코칭 종류')}><SelectValue/></SelectTrigger><SelectContent>{[['all', '전체 종류'], ['education', '오프라인 교육'], ['field_coaching', '필드 코칭'], ['manager_coaching', '스토어매니저 필드 코칭']].map(([key, label]) => <SelectItem key={key} value={key}>{growthText(label)}</SelectItem>)}</SelectContent></Select></div>
      {mine && <div className="min-w-0 space-y-2"><Label>{growthText('계획 작성 여부')}</Label><Select value={value.written} onValueChange={written => { if (written === 'all' || written === 'written' || written === 'missing') onChange({ ...value, written }); }}><SelectTrigger aria-label={growthText('계획 작성 여부')}><SelectValue/></SelectTrigger><SelectContent>{[['all', '전체 작성 상태'], ['written', '작성됨'], ['missing', '아직 작성하지 않음']].map(([key, label]) => <SelectItem key={key} value={key}>{growthText(label)}</SelectItem>)}</SelectContent></Select></div>}
    </div>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm text-muted-foreground">{growthText('조회 결과')} {count} / {total}{growthText('건')}</p><Button variant="outline" onClick={() => onChange(emptyPlanFilters())}><RotateCcw className="h-4 w-4"/>{growthText('초기화')}</Button></div>
  </div>;
}