import { useSearchParams } from 'react-router-dom';
import { UsersRound } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { k } from '../uiText';
import WeeklyContents from './WeeklyContents';

/** 트레이너 「코칭 > Learning Leader 관리」 3탭. */
export default function TrainerLeaderAdmin() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'contents';
  return (
    <section className="min-w-0 space-y-6">
      <header className="border-b-2 border-border/80 pb-4">
        <h1 className="flex min-w-0 items-center gap-2 text-xl font-semibold sm:text-2xl"><UsersRound className="h-6 w-6 shrink-0" />{k('Learning Leader 관리')}</h1>
        <p className="mt-1 text-muted-foreground">{k('주차별 콘텐츠 · 매장별 전파교육 스케줄 · 먼슬리 리포트')}</p>
      </header>
      <Tabs value={tab} onValueChange={(value) => setParams((prev) => { const p = new URLSearchParams(prev); p.set('tab', value); return p; }, { replace: true })}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start sm:w-auto">
          <TabsTrigger value="contents">{k('주차별 콘텐츠')}</TabsTrigger>
        </TabsList>
        <TabsContent value="contents"><WeeklyContents editable /></TabsContent>
      </Tabs>
    </section>
  );
}
