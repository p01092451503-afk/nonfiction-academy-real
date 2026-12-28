import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { k } from '../uiText';
import { readPeriod, shiftMonth } from './period';

export function usePeriod() {
  const [params, setParams] = useSearchParams();
  const { year, month } = readPeriod(params);
  const set = (next: { year: number; month: number }) => setParams((prev) => { const p = new URLSearchParams(prev); p.set('year', String(next.year)); p.set('month', String(next.month)); return p; }, { replace: true });
  return { year, month, move: (delta: number) => set(shiftMonth(year, month, delta)) };
}

export default function PeriodNav({ year, month, onMove }: { year: number; month: number; onMove: (delta: number) => void }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
      <Button size="icon" variant="ghost" aria-label={k('이전 달')} onClick={() => onMove(-1)}><ChevronLeft className="h-5 w-5" /></Button>
      <h2 aria-live="polite" className="min-w-32 text-center font-semibold">{k('{{year}}년 {{month}}월', { year, month })}</h2>
      <Button size="icon" variant="ghost" aria-label={k('다음 달')} onClick={() => onMove(1)}><ChevronRight className="h-5 w-5" /></Button>
    </div>
  );
}
