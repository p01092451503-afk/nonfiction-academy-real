import { Search, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { growthText } from '../localization';
import { emptyTrainingFilters, type TrainingListFilters as Filters } from '../trainingFilters';

export default function TrainingListFilters({ value, onChange, branches, count, total }: {
  value: Filters; onChange: (value: Filters) => void; branches: string[]; count: number; total: number;
}) {
  const invalid = Boolean(value.start && value.end && value.end < value.start);
  return <div className="min-w-0 space-y-4" role="search" aria-label={growthText('교육·코칭 검색')}>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="min-w-0 space-y-2"><Label htmlFor="training-list-search">{growthText('제목·담당자·지점 검색')}</Label><div className="relative min-w-0"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input id="training-list-search" className="pl-9" value={value.search} onChange={e => onChange({ ...value, search: e.target.value })}/></div></div>
      <div className="min-w-0 space-y-2"><Label>{growthText('지점')}</Label><Select value={value.branch || 'all'} onValueChange={branch => onChange({ ...value, branch: branch === 'all' ? '' : branch })}><SelectTrigger aria-label={growthText('지점 선택')}><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">{growthText('전체 지점')}</SelectItem>{branches.map(branch => <SelectItem key={branch} value={branch}>{branch}</SelectItem>)}</SelectContent></Select></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="training-list-start">{growthText('시작일')}</Label><Input id="training-list-start" type="date" value={value.start} aria-invalid={invalid} onChange={e => onChange({ ...value, start: e.target.value })}/></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="training-list-end">{growthText('종료일')}</Label><Input id="training-list-end" type="date" value={value.end} aria-invalid={invalid} onChange={e => onChange({ ...value, end: e.target.value })}/></div>
    </div>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm text-muted-foreground">{growthText('조회 결과')} {count} / {total}{growthText('건')}</p><Button variant="outline" onClick={() => onChange(emptyTrainingFilters())}><RotateCcw className="h-4 w-4"/>{growthText('초기화')}</Button></div>
    {invalid && <p role="alert" className="text-sm text-destructive">{growthText('종료일은 시작일보다 빠를 수 없습니다.')}</p>}
  </div>;
}