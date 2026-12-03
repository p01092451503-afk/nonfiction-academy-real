import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { BookOpen, Loader2, Pencil, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

const schema = z.object({ version: z.number(), can_edit: z.boolean(), courses: z.array(z.object({ course_id: z.string(), title: z.string(), can_open: z.boolean() })) });

export default function RelatedOnlineCourses({ trainingId, editable = false }: { trainingId: string; editable?: boolean }) {
  const { user } = useUser();
  const client = useQueryClient();
  const [draft, setDraft] = useState<{ ids: string[]; version: number }>();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const key = ['mygrowth-related-courses', user?.id, trainingId];
  const query = useQuery({ queryKey: key, enabled: Boolean(user?.id), staleTime: 0, gcTime: 0, retry: false, refetchInterval: 15000, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_related_courses_detail', { _training_id: trainingId });
    if (error) throw error;
    return schema.parse(data);
  } });
  const options = useQuery({ queryKey: ['mygrowth-related-course-options', user?.id, trainingId], enabled: editable && query.data?.can_edit === true && Boolean(draft), staleTime: 0, gcTime: 0, retry: false, queryFn: async () => {
    const { data, error } = await supabase.rpc('mygrowth_related_course_options', { _training_id: trainingId });
    if (error) throw error;
    return data ?? [];
  } });
  const save = useMutation({ mutationFn: async () => {
    if (!draft) throw new Error('강의 선택을 확인해 주십시오.');
    const { error } = await supabase.rpc('mygrowth_save_related_courses', { _training_id: trainingId, _course_ids: draft.ids, _expected_version: draft.version });
    if (error) throw error;
  }, onSuccess: async () => { setDraft(undefined); setNotice('관련 온라인 강의를 저장했습니다.'); await client.invalidateQueries({ queryKey: key }); }, onError: async () => { setNotice('저장하지 못했습니다. 최신 목록을 확인한 뒤 다시 선택해 주십시오.'); await client.invalidateQueries({ queryKey: key }); } });
  if (query.isPending) return <p className="flex min-w-0 gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />관련 강의를 불러오는 중입니다.</p>;
  if (query.isError || !query.data) return <div role="alert" className="space-y-3"><p className="text-sm">관련 온라인 강의를 확인하지 못했습니다.</p><Button variant="outline" onClick={() => void query.refetch()}>다시 확인</Button></div>;
  const data = query.data;
  const canEdit = editable && data.can_edit;
  const choices = (options.isError ? [] : options.data ?? []).filter(c => c.title.includes(search.trim()));
  return <section className="min-w-0 space-y-4 border-t border-border pt-6">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><h3 className="flex min-w-0 items-center gap-2 font-semibold"><BookOpen className="h-5 w-5 shrink-0" />관련 온라인 강의</h3>{canEdit && !draft && <Button variant="outline" onClick={() => { setDraft({ ids: data.courses.map(c => c.course_id), version: data.version }); setSearch(''); setNotice(''); }}><Pencil className="h-4 w-4" />강의 연결·변경</Button>}</div>
    {notice && <p role={save.isError ? 'alert' : 'status'} className="text-sm">{notice}</p>}
    {draft && canEdit ? <div className="min-w-0 space-y-4">
      <Input aria-label="관련 온라인 강의 검색" placeholder="강의 제목 검색" value={search} onChange={e => setSearch(e.target.value)} />
      {options.isPending ? <p className="text-sm text-muted-foreground">강의를 불러오는 중입니다.</p> : options.isError ? <div role="alert"><p className="text-sm">연결 가능한 강의를 확인하지 못했습니다.</p><Button variant="outline" onClick={() => void options.refetch()}>다시 확인</Button></div> : choices.length === 0 ? <p className="text-sm text-muted-foreground">해당 강의가 없습니다.</p> : <ul className="min-w-0">{choices.map(c => <li key={c.course_id} className="border-b-2 border-border/80 py-4"><label className="flex min-w-0 gap-3 items-center cursor-pointer"><Checkbox aria-label={`${c.title} 연결`} disabled={save.isPending} checked={draft.ids.includes(c.course_id)} onCheckedChange={checked => setDraft({ ...draft, ids: checked === true ? [...new Set([...draft.ids, c.course_id])] : draft.ids.filter(id => id !== c.course_id) })} /><span className="min-w-0 break-words text-sm">{c.title}</span></label></li>)}</ul>}
      <div className="flex min-w-0 flex-wrap justify-end gap-2"><Button variant="outline" disabled={save.isPending} onClick={() => setDraft(undefined)}>취소</Button><Button disabled={save.isPending || options.isPending || options.isError} onClick={() => save.mutate()}>{save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}연결 저장</Button></div>
    </div> : data.courses.length === 0 ? <p className="text-sm text-muted-foreground">연결된 온라인 강의가 없습니다.</p> : <ul className="min-w-0">{data.courses.map(c => <li key={c.course_id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b-2 border-border/80 py-4"><p className="min-w-0 flex-1 break-words font-medium text-sm">{c.title}</p>{!editable && (c.can_open ? <Button asChild variant="outline" size="sm"><Link to={`/student/courses/${c.course_id}?view=learn`}>강의 열기</Link></Button> : <span className="text-xs text-muted-foreground">수강 권한 없음</span>)}</li>)}</ul>}
  </section>;
}
