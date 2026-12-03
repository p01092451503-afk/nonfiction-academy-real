CREATE OR REPLACE FUNCTION public.is_mygrowth_reviewer() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.mygrowth_reviewers r WHERE r.user_id=auth.uid()) AND (
 EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id JOIN public.departments d ON d.id=s.branch_id JOIN public.tenants t ON t.id=s.tenant_id WHERE s.user_id=auth.uid() AND s.active AND d.is_active AND d.country='KR' AND t.is_active)
 OR EXISTS(SELECT 1 FROM public.mygrowth_education_team e JOIN public.profiles p ON p.user_id=e.user_id AND p.tenant_id=e.tenant_id JOIN public.tenants t ON t.id=e.tenant_id WHERE e.user_id=auth.uid() AND e.active AND e.country='KR' AND t.is_active))
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_plan_locked(_plan uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.mygrowth_action_plans a WHERE a.id=_plan AND public.is_mygrowth_reviewer() AND (a.user_id=auth.uid() OR public.mygrowth_staff_record_scope(a.user_id,a.training_id)) AND EXISTS(SELECT 1 FROM public.mygrowth_followup_audit h WHERE h.plan_id=a.id))
$$;
REVOKE ALL ON FUNCTION public.mygrowth_plan_locked(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_plan_locked(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.mygrowth_save_action_plan(_training_id uuid,_body text,_original_language text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result uuid;
BEGIN
 IF NOT public.mygrowth_current_owner_target(_training_id) THEN RAISE EXCEPTION '현재 소속과 본인 참석을 확인하십시오.' USING ERRCODE='42501'; END IF;
 IF nullif(btrim(_body),'') IS NULL OR length(_body)>5000 OR _original_language IS NULL OR _original_language NOT IN ('ko','en','ja','zh','yue') THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 SELECT id INTO result FROM public.mygrowth_action_plans WHERE training_id=_training_id AND user_id=auth.uid() FOR UPDATE;
 IF result IS NOT NULL AND EXISTS(SELECT 1 FROM public.mygrowth_followup_audit h WHERE h.plan_id=result) THEN RAISE EXCEPTION '후속 확인이 끝난 실행 계획은 수정할 수 없습니다.' USING ERRCODE='42501'; END IF;
 INSERT INTO public.mygrowth_action_plans(training_id,user_id,body,original_language) VALUES(_training_id,auth.uid(),btrim(_body),_original_language) ON CONFLICT(training_id,user_id) DO UPDATE SET body=EXCLUDED.body,original_language=EXCLUDED.original_language,updated_at=now() RETURNING id INTO result;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_notify_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_notification_visible(_training uuid,_plan uuid,_event text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT false $$;
COMMENT ON FUNCTION public.mygrowth_notify_event() IS 'Meeting decision: no My Growth review/reminder notifications; LMS notifications remain unchanged.';