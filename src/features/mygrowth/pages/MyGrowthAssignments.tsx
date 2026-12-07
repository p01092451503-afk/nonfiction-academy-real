import { useTranslation } from 'react-i18next';
import TrainerBranches from '../components/TrainerBranches';
import { k } from '../uiText';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Loader2, Save, Search, UserCog, UserMinus, UserPlus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Database } from '@/integrations/supabase/types';

type Person = Database['public']['Functions']['mygrowth_manager_registration_directory']['Returns'][number];
type Edit = { person: Person; revoke: boolean };

export default function MyGrowthAssignments({ branchId }: { branchId?: string } = {}) {
  useTranslation();
  const { user } = useUser();
  const client = useQueryClient();
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('all');
  const [edit, setEdit] = useState<Edit>();
  const [destination, setDestination] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const key = ['mygrowth-assignments', user?.id];
  const query = useQuery({
    queryKey: key, staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15_000,
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const authority = await supabase.rpc('mygrowth_can_appoint');
      if (authority.error) throw authority.error;
      if (authority.data !== true) throw new Error('지점 담당자 지정 권한이 없습니다.');
      const [directory, branches, history] = await Promise.all([
        supabase.rpc('mygrowth_manager_registration_directory'),
        supabase.rpc('mygrowth_team_branches'),
        supabase.rpc('mygrowth_manager_registration_history'),
      ]);
      if (directory.error) throw directory.error;
      if (branches.error) throw branches.error;
      if (history.error) throw history.error;
      return { rows: directory.data ?? [], branches: branches.data ?? [], history: history.data ?? [] };
    },
  });
  const mutation = useMutation({
    mutationFn: async (input: { edit: Edit; branchId: string }) => {
      const person = input.edit.person;
      // PostgREST accepts SQL NULL; the generated timestamp argument omits nullability.
      const result = input.edit.revoke
        ? await supabase.rpc('mygrowth_set_assignment', { _user_id: person.user_id, _role: 'store_manager', _active: false })
        : await supabase.rpc('mygrowth_save_store_manager', {
          _user_id: person.user_id, _branch_id: input.branchId, _expected_branch_id: person.branch_id,
          _expected_assigned_at: person.assigned_at as string,
        });
      if (result.error) throw result.error;
    },
    onSuccess: async (_, input) => {
      setEdit(undefined);
      setNotice(input.edit.revoke ? '스토어매니저 지정을 해제했습니다.' : input.edit.person.branch_id !== input.branchId ? '지점을 변경하고 담당 권한을 갱신했습니다.' : '스토어매니저로 지정했습니다.');
      await client.invalidateQueries({ predicate: q => String(q.queryKey[0]).startsWith('mygrowth-') });
    },
    onError: () => { setNotice('저장하지 못했습니다. 현재 소속과 지정 내역을 다시 확인해 주십시오.'); void query.refetch(); },
  });
  const data = query.isError ? undefined : query.data;
  const staff = (data?.rows ?? []).filter(row => (!branchId || row.branch_id === branchId) && (branch === 'all' || row.branch_id === branch) && `${row.full_name} ${row.branch_name}`.includes(search.trim()));
  const openEdit = (person: Person, revoke = false) => { setNotice(''); setDestination(person.branch_id); setEdit({ person, revoke }); };
  return <section className="min-w-0 space-y-6">
    <header className="border-b-2 border-border/80 pb-4">
      <h1 className="flex min-w-0 items-center gap-2 text-xl sm:text-2xl font-semibold"><UserCog className="h-6 w-6 shrink-0" />지점 담당자 지정</h1>
      <p className="text-muted-foreground mt-1">스토어매니저 지정·지점 변경·지정 해제</p>
    </header>
    {notice && <p role={mutation.isError ? 'alert' : 'status'} className="text-sm text-foreground">{notice}</p>}
    {query.isLoading ? <div className="flex min-w-0 items-center gap-2 py-12 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />불러오는 중입니다.</div>
      : query.isError ? <Alert variant="destructive"><AlertDescription>권한과 지정 내역을 확인하지 못했습니다.</AlertDescription><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>다시 확인</Button></Alert>
      : <>
        <div className="flex min-w-0 flex-col sm:flex-row gap-3 sm:items-end">
          <div className="min-w-0 flex-1"><Label htmlFor="manager-search">직원·지점 검색</Label><div className="relative mt-2"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="manager-search" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div></div>
          {!branchId && <div className="min-w-0 sm:w-56"><Label>지점</Label><Select value={branch} onValueChange={setBranch}><SelectTrigger className="mt-2" aria-label="지점 필터"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">전체 지점</SelectItem>{data?.branches.map(b => <SelectItem key={b.branch_id} value={b.branch_id}>{b.branch_name}</SelectItem>)}</SelectContent></Select></div>}
          <Button variant="outline" onClick={() => setShowHistory(v => !v)}><History className="h-4 w-4" />변경 이력</Button>
        </div>
        <p className="text-sm text-muted-foreground">직원 {staff.length}명 · 스토어매니저 {staff.filter(s => s.assignment_id).length}명</p>
        {staff.length === 0 ? <p className="py-12 text-sm text-muted-foreground">해당 직원이 없습니다.</p> : <ul className="min-w-0">{staff.map(person => <li key={person.user_id} className="border-b-2 border-border/80 py-5 flex min-w-0 flex-col lg:flex-row lg:items-center gap-4">
          <div className="min-w-0 flex-1"><h2 className="font-semibold break-words">{person.full_name}</h2><p className="text-sm text-muted-foreground mt-1 break-words">{person.branch_name} · {person.assignment_id ? '스토어매니저' : '직원'}</p></div>
          <div className="flex min-w-0 flex-wrap gap-2">
            <Button size="sm" variant={person.assignment_id ? 'outline' : 'default'} disabled={mutation.isPending} aria-label={`${person.full_name} ${person.assignment_id ? '지점 변경' : '스토어매니저 지정'}`} onClick={() => openEdit(person)}>{person.assignment_id ? <UserCog className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}{person.assignment_id ? '지점 변경' : '스토어매니저 지정'}</Button>
            {person.assignment_id && <Button size="sm" variant="outline" disabled={mutation.isPending} aria-label={`${person.full_name} 지정 해제`} onClick={() => openEdit(person, true)}><UserMinus className="h-4 w-4" />지정 해제</Button>}
          </div>
        </li>)}</ul>}
        {showHistory && <section className="min-w-0 space-y-3"><h2 className="text-lg font-semibold">변경 이력</h2>{data?.history.length === 0 ? <p className="text-sm text-muted-foreground">변경 이력이 없습니다.</p> : <ul>{data?.history.filter(h => !branchId || data.branches.find(b => b.branch_id === branchId)?.branch_name === h.branch_name).map((h, i) => <li key={`${h.occurred_at}-${i}`} className="border-b-2 border-border/80 py-3 min-w-0"><p className="text-sm break-words">{h.full_name} · {h.branch_name} · {h.action === 'assign' ? '등록' : '해제'}</p><p className="text-xs text-muted-foreground mt-1">{new Date(h.occurred_at).toLocaleString('ko-KR')} · {h.actor_name}</p></li>)}</ul>}</section>}
      </>}
    <TrainerBranches />
    <Dialog open={Boolean(edit)} onOpenChange={open => { if (!open && !mutation.isPending) setEdit(undefined); }}><DialogContent className="max-w-md"><DialogHeader><DialogTitle>{edit?.revoke ? '스토어매니저 지정 해제' : edit?.person.assignment_id ? '스토어매니저 지점 변경' : '스토어매니저 지정'}</DialogTitle><DialogDescription>{edit?.person.full_name} · 현재 {edit?.person.branch_name}</DialogDescription></DialogHeader>
      {edit?.revoke ? <p className="text-sm">스토어매니저 권한을 해제합니다. 본인의 학습 기록은 유지합니다.</p> : <div className="min-w-0 space-y-2"><Label>담당 지점</Label><Select value={destination} onValueChange={setDestination}><SelectTrigger aria-label="담당 지점"><SelectValue /></SelectTrigger><SelectContent>{data?.branches.map(b => <SelectItem key={b.branch_id} value={b.branch_id}>{b.branch_name}</SelectItem>)}</SelectContent></Select>{edit && destination !== edit.person.branch_id && <p className="text-sm text-muted-foreground">소속 지점도 함께 변경합니다. 이전 지점의 관리 권한은 해제하고 새 지점 권한을 부여합니다. 기존 교육·코칭 기록은 보존합니다.</p>}</div>}
      {mutation.isError && <p role="alert" className="text-sm text-destructive">저장하지 못했습니다. 창을 닫고 최신 목록에서 다시 선택해 주십시오.</p>}
      <div className="flex min-w-0 justify-end gap-2"><Button variant="outline" disabled={mutation.isPending} onClick={() => setEdit(undefined)}>취소</Button><Button disabled={mutation.isPending || !data || !destination} onClick={() => { if (edit) mutation.mutate({ edit, branchId: destination }); }}>{mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{edit?.revoke ? '지정 해제 확인' : '지정 저장'}</Button></div>
    </DialogContent></Dialog>
  </section>;
}
