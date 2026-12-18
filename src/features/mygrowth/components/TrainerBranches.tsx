import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { k } from '../uiText';

/** One trainer may be put in charge of several branches; the server re-checks appointing authority on every change. */
export default function TrainerBranches() {
  const { user } = useUser();
  const client = useQueryClient();
  const [notice, setNotice] = useState('');
  const key = ['mygrowth-trainer-branches', user?.id];
  const query = useQuery({ queryKey: key, enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_trainer_branch_directory');
    if (error) throw error;
    return data ?? [];
  }});
  const change = useMutation({
    mutationFn: async (input: { userId: string; branchId: string; active: boolean }) => {
      const { error } = await supabase.rpc('mygrowth_set_trainer_branch', { _user_id: input.userId, _branch_id: input.branchId, _active: input.active });
      if (error) throw error;
    },
    onSuccess: async (_, input) => {
      await client.invalidateQueries({ queryKey: key });
      for (const other of ['mygrowth-training', 'mygrowth-field-coaching-records', 'mygrowth-capabilities']) void client.invalidateQueries({ queryKey: [other] });
      setNotice(input.active ? k('담당 지점을 지정했습니다.') : k('담당 지점 지정을 해제했습니다.'));
    },
    onError: () => setNotice(k('처리하지 못했습니다. 지정 권한과 지점을 다시 확인해 주십시오.')),
  });
  const rows = query.data ?? [];
  const trainers = [...new Map(rows.map(r => [r.user_id, r])).values()];
  return <section aria-labelledby="trainer-branches" className="min-w-0 space-y-4 pt-4">
    <header className="border-b-2 border-border/80 pb-3">
      <h2 id="trainer-branches" className="flex min-w-0 items-center gap-2 text-lg font-semibold"><MapPin className="h-5 w-5 shrink-0" />{k('트레이너 담당 지점')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{k('트레이너 한 사람이 여러 지점을 맡을 수 있습니다. 맡은 지점의 교육·트레이너 코칭 담당자로 기록하고 후속 판정을 할 수 있습니다.')}</p>
    </header>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {query.isPending ? <p className="flex min-w-0 items-center gap-2 py-6 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />{k('불러오는 중입니다.')}</p>
      : query.isError ? <div role="alert" className="space-y-2"><p className="text-sm">{k('트레이너 담당 지점을 확인하지 못했습니다.')}</p><Button variant="outline" onClick={() => void query.refetch()}>{k('다시 확인')}</Button></div>
      : trainers.length === 0 ? <p className="py-6 text-sm text-muted-foreground">{k('지정할 수 있는 트레이너가 없습니다.')}</p>
      : <ul className="min-w-0">{trainers.map(person => {
        const mine = rows.filter(r => r.user_id === person.user_id);
        return <li key={person.user_id} className="min-w-0 border-b-2 border-border/80 py-5">
          <h3 className="font-semibold break-words">{person.full_name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{k('담당 지점 {{n}}곳', { n: mine.filter(r => r.assigned).length })}</p>
          <fieldset disabled={change.isPending || query.isFetching} className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <legend className="sr-only">{person.full_name} {k('담당 지점')}</legend>
            {mine.map(r => <label key={r.branch_id} className="flex min-w-0 items-center gap-2 text-sm">
              <Checkbox checked={r.assigned} onCheckedChange={v => { if (v !== true && !window.confirm(`${person.full_name} · ${r.branch_name}\n${k('이 지점의 담당 지정을 해제하시겠습니까? 해제하면 이 지점의 교육·트레이너 코칭을 기록할 수 없습니다.')}`)) return; setNotice(''); change.mutate({ userId: r.user_id, branchId: r.branch_id, active: v === true }); }} />
              <span className="min-w-0 break-words">{r.branch_name}</span>
            </label>)}
          </fieldset>
        </li>;
      })}</ul>}
  </section>;
}
