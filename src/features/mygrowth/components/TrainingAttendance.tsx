import { growthText, growthDate } from '@/features/mygrowth/localization';
import { useTranslation } from 'react-i18next';
import { k } from '../uiText';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { Check, Download, Loader2, Pencil, Save, Search, Users, UserX } from 'lucide-react';
import { attendanceSchema, buildAttendanceWorkbook, loadAttendanceExport, type AttendanceData } from '../attendanceExport';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

type Person = AttendanceData['people'][number];

function PeopleList({ people, empty }: { people: Person[]; empty: string }) { useTranslation();
  return people.length === 0 ? <p className="py-5 text-sm text-muted-foreground">{empty}</p> :
    <ul>{people.map(p => <li key={p.user_id} className="border-b-2 border-border/80 py-4 min-w-0 break-words">{p.full_name}</li>)}</ul>;
}

export default function TrainingAttendance({ trainingId, kind = 'education' }: { trainingId: string; kind?: 'education' | 'field' | 'manager' }) { useTranslation();
  const { user } = useUser();
  const client = useQueryClient();
  const key = ['mygrowth-attendance', user?.id, trainingId];
  const [draft, setDraft] = useState<{ version: number; ids: string[] }>();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const download = async () => {
    if (exporting || !user?.id || draft) return;
    setExporting(true); setExportError(false);
    try {
      const { session, attendance } = await loadAttendanceExport(async () => {
        const { data, error } = await supabase.rpc(kind === 'manager' ? 'mygrowth_manager_coaching_list' : kind === 'field' ? 'mygrowth_field_coaching_list' : 'mygrowth_training_list');
        if (error) throw error;
        return data?.find(record => record.id === trainingId);
      }, async () => {
        const { data, error } = await supabase.rpc('mygrowth_attendance_detail', { _training_id: trainingId });
        if (error) throw error;
        return data;
      });
      const book = buildAttendanceWorkbook(attendance, [
        [growthText('제목'), session.title], [growthText('일자'), session.training_date],
        [growthText('지점'), session.branch_name], [growthText('담당자'), session.trainer_name],
        [growthText('차수'), attendance.version], [growthText('최근 저장'), attendance.updated_at ? growthDate(attendance.updated_at) : growthText('미기록')],
      ], { roster: growthText('참석 명단'), history: growthText('변경 이력'), criteria: growthText('조회 기준'), name: growthText('이름'), status: growthText('참석 상태'), pending: growthText('참석 확인 대기'), attended: growthText('참석'), absent: growthText('미참석'), version: growthText('차수'), changedAt: growthText('변경 시각'), changedBy: growthText('변경자'), attendedCount: growthText('참석 인원') });
      const url = URL.createObjectURL(new Blob([XLSX.write(book, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const link = document.createElement('a'); link.href = url; link.download = '참석명단.xlsx'; document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setExportError(true); } finally { setExporting(false); }
  };
  const query = useQuery({ queryKey: key, enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15_000, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_attendance_detail', { _training_id: trainingId });
    if (error) throw error;
    return attendanceSchema.parse(data);
  }});
  const save = useMutation({ mutationFn: async () => {
    if (!draft) throw new Error(growthText("참석 선택을 확인해 주십시오."));
    const { error } = await supabase.rpc('mygrowth_attendance_save', { _training_id: trainingId, _attended_ids: draft.ids, _expected_version: draft.version });
    if (error) throw error;
  }, onSuccess: async () => {
    setDraft(undefined);
    setNotice(growthText("참석 내역을 저장했습니다."));
    await client.invalidateQueries({ queryKey: key });
    await client.invalidateQueries({ queryKey: ['mygrowth-learning', user?.id] });
  }, onError: async (error: { code?: string }) => {
    if (error.code === '40001') {
      setDraft(undefined);
      setNotice(growthText("다른 담당자가 참석 내역을 변경했습니다. 최신 내역을 확인한 뒤 다시 선택해 주십시오."));
    } else setNotice(growthText("저장하지 못했습니다. 담당 권한과 직원의 소속을 다시 확인해 주십시오."));
    await client.invalidateQueries({ queryKey: key });
  }});
  if (query.isPending) return <p className="flex min-w-0 items-center gap-2 py-6 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />{growthText("참석 내역을 불러오는 중입니다.")}</p>;
  if (query.isError || !query.data) return <div role="alert" className="space-y-3"><p>{growthText("참석 내역과 담당 권한을 확인하지 못했습니다.")}</p><Button variant="outline" onClick={() => void query.refetch()}>{growthText("다시 확인")}</Button></div>;
  const data = query.data;
  const attended = data.people.filter(p => p.status === 'attended');
  const absent = data.people.filter(p => p.status === 'absent');
  const filtered = data.people.filter(p => p.full_name.includes(search.trim()));
  return <section className="min-w-0 space-y-5 border-t border-border pt-6">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <h3 className="flex min-w-0 items-center gap-2 font-semibold"><Users className="h-5 w-5 shrink-0" />{growthText("참석 관리")}<span className="text-sm font-normal text-muted-foreground">{growthText("대상")}{data.people.length}{growthText("명")}</span></h3>
      {!draft && <div className="flex min-w-0 flex-wrap gap-2"><Button variant="outline" disabled={exporting || query.isFetching} onClick={download}>{exporting ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none"/> : <Download className="h-4 w-4"/>}{growthText('참석 명단 내려받기')}</Button><Button variant="outline" onClick={() => { setDraft({ version: data.version, ids: attended.map(p => p.user_id) }); setSearch(''); setNotice(''); }}><Pencil className="h-4 w-4" />{data.version === 0 ? growthText("참석 등록") : growthText("참석 수정")}</Button></div>}
    </div>
    {notice && <p role="status" className="text-sm break-words">{notice}</p>}
    {exportError && <p role="alert" className="text-sm text-destructive">{growthText('파일을 내려받지 못했습니다. 현재 참석·소속·담당 권한을 다시 확인하십시오.')}</p>}
    {draft ? <form className="space-y-5" onSubmit={e => { e.preventDefault(); setNotice(''); save.mutate(); }}>
      <fieldset disabled={save.isPending || query.isFetching} className="min-w-0 space-y-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><h4 className="font-semibold">{growthText("실제 참석 직원")}<span className="text-muted-foreground">{draft.ids.length}{growthText("명 선택")}</span></h4><div className="flex min-w-0 flex-wrap gap-2"><Button type="button" variant="ghost" disabled={filtered.length === 0} onClick={() => setDraft({ ...draft, ids: [...new Set([...draft.ids, ...filtered.map(p => p.user_id)])] })}><Check className="h-4 w-4" />{growthText("검색 결과 전체 선택")}</Button><Button type="button" variant="ghost" onClick={() => setDraft({ ...draft, ids: [] })}>{growthText("선택 해제")}</Button></div></div>
        <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label={growthText("참석 대상 이름 검색")} placeholder={growthText("직원 이름 검색")} className="pl-9" value={search} onChange={e => setSearch(e.target.value)} /></div>
        {filtered.length === 0 ? <p className="py-4 text-sm text-muted-foreground">{growthText("해당 직원이 없습니다.")}</p> : <ul>{filtered.map(p => <li key={p.user_id} className="border-b-2 border-border/80 py-4"><label className="flex min-w-0 items-center gap-3 cursor-pointer"><Checkbox aria-label={`${p.full_name} ${growthText("참석")}`} checked={draft.ids.includes(p.user_id)} onCheckedChange={checked => setDraft({ ...draft, ids: checked === true ? [...new Set([...draft.ids, p.user_id])] : draft.ids.filter(id => id !== p.user_id) })} /><span className="min-w-0 break-words">{p.full_name}</span></label></li>)}</ul>}
        <p className="text-sm text-muted-foreground">{growthText("참석")}{draft.ids.length}{growthText("명 · 미참석")}{data.people.length - draft.ids.length}{growthText("명")}</p>
      </fieldset>
      <div className="flex min-w-0 justify-end gap-3"><Button type="button" variant="outline" disabled={save.isPending} onClick={() => setDraft(undefined)}>{growthText("취소")}</Button><Button type="submit" disabled={save.isPending || query.isFetching}>{save.isPending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Save className="h-4 w-4" />}{growthText("참석 저장")}</Button></div>
    </form> : data.version === 0 ? <div><h4 className="text-sm text-muted-foreground">{growthText("참석 확인 대기")}{data.people.length}{growthText("명")}</h4><PeopleList people={data.people} empty={growthText("등록된 참석 대상이 없습니다.")} /></div> : <>
      <div className="grid min-w-0 gap-6 sm:grid-cols-2"><div className="min-w-0"><h4 className="flex min-w-0 items-center gap-2 font-semibold"><Check className="h-4 w-4 text-success" />{growthText("참석자")}{attended.length}{growthText("명")}</h4><PeopleList people={attended} empty={growthText("참석자가 없습니다.")} /></div><div className="min-w-0"><h4 className="flex min-w-0 items-center gap-2 font-semibold"><UserX className="h-4 w-4 text-muted-foreground" />{growthText("미참석자")}{absent.length}{growthText("명")}</h4><PeopleList people={absent} empty={growthText("미참석자가 없습니다.")} /></div></div>
      {data.updated_at && <p className="text-sm text-muted-foreground">{growthText("최근 저장")}{growthDate(data.updated_at)}</p>}
    </>}
    {data.history.length > 0 && <details className="border-t border-border pt-4"><summary className="cursor-pointer text-sm font-medium">{growthText("참석 변경 이력")}{data.history.length}{growthText("건")}</summary><ul className="mt-3">{data.history.map(h => <li key={h.version} className="border-b-2 border-border/80 py-3 text-sm break-words">{growthDate(h.changed_at)} · {h.changed_by} {growthText("· 참석")}{h.attended_count}{growthText("명 / 미참석")}{data.people.length - h.attended_count}{growthText("명")}</li>)}</ul></details>}
  </section>;
}
