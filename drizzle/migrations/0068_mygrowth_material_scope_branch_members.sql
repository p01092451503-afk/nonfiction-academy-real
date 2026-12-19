CREATE FUNCTION public.mygrowth_material_branch_member(_training uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT public.is_mygrowth_reviewer() AND EXISTS(
  SELECT 1 FROM public.mygrowth_trainings t
  JOIN public.mygrowth_staff_registry s ON s.tenant_id=t.tenant_id AND s.branch_id=t.branch_id
  JOIN public.profiles p ON p.user_id=s.user_id
  WHERE t.id=_training AND t.session_kind='education' AND s.user_id=auth.uid() AND s.active
   AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id)
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_material_branch_member(uuid) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.mygrowth_material_branch_member(uuid) IS '교육이 열린 지점에 현재 소속된 직원인지 확인(교육 자료 미참석자 열람용). TODO: 교육의 국가·복수 매장 지정이 확정되면 대상 범위 기준으로 확장';

CREATE OR REPLACE FUNCTION public.mygrowth_material_scope(_training uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_trainings t WHERE t.id=_training AND t.session_kind='education' AND (public.mygrowth_session_scope(t.id) OR public.mygrowth_owner_read_target(t.id) OR public.mygrowth_material_branch_member(t.id)))
$function$;

CREATE FUNCTION public.mygrowth_branch_material_trainings()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('training_id',t.id,'title',t.title,'training_date',t.training_date,'material_count',mc.n) ORDER BY t.training_date DESC,t.id)
  FROM public.mygrowth_trainings t
  JOIN LATERAL (SELECT count(*) AS n FROM public.mygrowth_materials m WHERE m.training_id=t.id AND m.ready AND m.archived_at IS NULL) mc ON mc.n>0
  WHERE t.session_kind='education' AND public.mygrowth_material_branch_member(t.id) AND NOT public.mygrowth_owner_read_target(t.id)),'[]'::jsonb);
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_branch_material_trainings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_branch_material_trainings() TO authenticated, service_role;