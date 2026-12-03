import { Link } from 'react-router-dom';
import { ClipboardCheck, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGrowthFeed, screenStatus, type ScreenRow } from './data';
import { QueryState, TypeIcon } from './Shared';
import { learningDetailPath } from './IntegratedLearning';
import { growthText } from '../localization';

export function actionableRows(rows: ScreenRow[]) {
  return rows.filter(row => row.record_type.endsWith('_coaching') && row.status === 'attended');
}
export default function HomeTasks() {
  const query = useGrowthFeed();
  const rows = actionableRows(query.isError ? [] : query.data ?? []);
  const pending = rows.filter(row => !row.plan_id);
  const results = rows.filter(row => screenStatus(row) === 'checked');
  return <section className="min-w-0 space-y-3 border-b-2 border-border/80 pb-5" aria-label="오늘 할 일">
    <h2 className="flex items-center gap-2 font-semibold"><ClipboardCheck className="h-5 w-5"/>{growthText('오늘 할 일')}</h2>
    <QueryState query={query}>{pending.length || results.length ? <ul className="min-w-0 grid gap-x-6 sm:grid-cols-2">
      {[...pending, ...results].slice(0, 6).map(row => <li key={row.feed_key} className="border-b border-border">
        <Button asChild variant="ghost" className="h-auto w-full min-w-0 justify-start whitespace-normal px-0 py-3"><Link to={learningDetailPath(row)}>
          <TypeIcon type={row.record_type}/><div className="min-w-0 flex-1 text-left"><p className="font-medium">{growthText(row.plan_id ? '후속 결과 확인' : '실행 계획 작성')}</p><p className="mt-1 text-xs text-muted-foreground break-words">{row.title} · {row.occurred_on}</p></div><ChevronRight className="h-4 w-4 shrink-0"/>
        </Link></Button>
      </li>)}
    </ul> : <p className="py-3 text-sm text-muted-foreground">{growthText('현재 확인할 항목이 없습니다.')}</p>}</QueryState>
  </section>;
}