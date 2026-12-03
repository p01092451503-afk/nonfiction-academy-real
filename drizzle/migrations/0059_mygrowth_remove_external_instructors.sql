CREATE OR REPLACE FUNCTION public.mygrowth_instructor_save(_id uuid, _name text, _kind text, _affiliation text, _course_ids uuid[], _note text, _active boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION '외부 강사 등록 기능은 삭제되었습니다.' USING ERRCODE='42501';
END $function$;

COMMENT ON TABLE public.mygrowth_instructors IS 'DEPRECATED: 외부 강사 없음(고객사 결정 2026-12-03). 등록 기능 삭제, 더 이상 사용하지 않음';

CREATE OR REPLACE FUNCTION public.mygrowth_instructor_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid:=public.mygrowth_edu_tenant(); BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '트레이너만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('seniors',coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',e.user_id,'name',p.full_name,'branch','트레이너') ORDER BY p.full_name) FROM public.mygrowth_education_team e JOIN public.profiles p ON p.user_id=e.user_id AND p.tenant_id=e.tenant_id JOIN public.mygrowth_reviewers r ON r.user_id=e.user_id WHERE e.tenant_id=t AND e.active AND e.country='KR'),'[]'::jsonb),'others','[]'::jsonb);
END $function$;