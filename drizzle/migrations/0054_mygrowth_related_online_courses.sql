ALTER TABLE public.mygrowth_trainings ADD COLUMN IF NOT EXISTS related_courses_version integer NOT NULL DEFAULT 0;
CREATE TABLE public.mygrowth_related_courses(training_id uuid NOT NULL REFERENCES public.mygrowth_trainings(id),course_id uuid NOT NULL REFERENCES public.courses(id),linked_by uuid NOT NULL REFERENCES auth.users(id),linked_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(training_id,course_id));
GRANT ALL ON public.mygrowth_related_courses TO service_role;
ALTER TABLE public.mygrowth_related_courses ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.mygrowth_course_company_scope(_course uuid,_tenant uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.courses c WHERE c.id=_course AND c.status='published' AND (EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=c.instructor_id AND p.tenant_id=_tenant) OR EXISTS(SELECT 1 FROM public.enrollments e JOIN public.profiles p ON p.user_id=e.user_id WHERE e.course_id=c.id AND p.tenant_id=_tenant)))
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_related_course_options(_training_id uuid) RETURNS TABLE(course_id uuid,title text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.mygrowth_trainings%ROWTYPE;
BEGIN
 SELECT * INTO t FROM public.mygrowth_trainings WHERE id=_training_id AND session_kind='education';
 IF NOT FOUND OR NOT public.mygrowth_session_scope(t.id) THEN RAISE EXCEPTION '교육 관리 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT c.id,c.title FROM public.courses c WHERE public.mygrowth_course_company_scope(c.id,t.tenant_id) ORDER BY c.title,c.id;
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_related_courses_detail(_training_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.mygrowth_trainings%ROWTYPE; staff boolean;
BEGIN
 SELECT * INTO t FROM public.mygrowth_trainings WHERE id=_training_id AND session_kind='education';
 IF NOT FOUND OR NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '교육 조회 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 staff:=public.mygrowth_session_scope(t.id);
 IF NOT staff AND NOT public.mygrowth_owner_read_target(t.id) THEN RAISE EXCEPTION '본인 참석 교육만 확인할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('version',t.related_courses_version,'can_edit',staff,'courses',coalesce((SELECT jsonb_agg(jsonb_build_object('course_id',c.id,'title',c.title,'can_open',EXISTS(SELECT 1 FROM public.enrollments e WHERE e.user_id=auth.uid() AND e.course_id=c.id AND e.status='approved')) ORDER BY c.title,c.id) FROM public.mygrowth_related_courses l JOIN public.courses c ON c.id=l.course_id WHERE l.training_id=t.id AND public.mygrowth_course_company_scope(c.id,t.tenant_id)),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_save_related_courses(_training_id uuid,_course_ids uuid[],_expected_version integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.mygrowth_trainings%ROWTYPE; ids uuid[];
BEGIN
 SELECT * INTO t FROM public.mygrowth_trainings WHERE id=_training_id FOR UPDATE;
 IF NOT FOUND OR t.session_kind<>'education' OR NOT public.mygrowth_session_scope(t.id) THEN RAISE EXCEPTION '교육 관리 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 IF _expected_version IS NULL OR t.related_courses_version<>_expected_version THEN RAISE EXCEPTION '관련 강의가 변경되었습니다. 최신 목록을 다시 확인해 주십시오.' USING ERRCODE='40001'; END IF;
 IF _course_ids IS NULL OR array_position(_course_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION '강의 선택을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 SELECT coalesce(array_agg(DISTINCT u ORDER BY u),ARRAY[]::uuid[]) INTO ids FROM unnest(_course_ids) u;
 PERFORM 1 FROM public.courses WHERE id=ANY(ids) FOR SHARE;
 IF EXISTS(SELECT 1 FROM unnest(ids) u WHERE NOT public.mygrowth_course_company_scope(u,t.tenant_id)) THEN RAISE EXCEPTION '소속 회사의 공개 강의만 연결할 수 있습니다.' USING ERRCODE='42501'; END IF;
 DELETE FROM public.mygrowth_related_courses WHERE training_id=t.id AND NOT(course_id=ANY(ids));
 INSERT INTO public.mygrowth_related_courses(training_id,course_id,linked_by) SELECT t.id,u,auth.uid() FROM unnest(ids) u ON CONFLICT(training_id,course_id) DO NOTHING;
 UPDATE public.mygrowth_trainings SET related_courses_version=related_courses_version+1 WHERE id=t.id RETURNING related_courses_version INTO t.related_courses_version;
 RETURN t.related_courses_version;
END $$;
REVOKE ALL ON FUNCTION public.mygrowth_course_company_scope(uuid,uuid),public.mygrowth_related_course_options(uuid),public.mygrowth_related_courses_detail(uuid),public.mygrowth_save_related_courses(uuid,uuid[],integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_related_course_options(uuid),public.mygrowth_related_courses_detail(uuid),public.mygrowth_save_related_courses(uuid,uuid[],integer) TO authenticated,service_role;