-- Customer decisions 2026-12-03, re-applied on top of the five-role authority model (0037-0056).
-- Kept from main unchanged: mygrowth_create_training, mygrowth_time_report and mygrowth_screen_capabilities (HQ trainers already hold company-wide education scope and reports already show both coaching times).
ALTER TABLE public.mygrowth_hq_visibility ALTER COLUMN enabled SET DEFAULT true;
INSERT INTO public.mygrowth_hq_visibility(id,enabled) VALUES(true,true) ON CONFLICT(id) DO UPDATE SET enabled=true,updated_at=now();

-- One trainer may be in charge of several branches; a store manager still holds exactly one branch.
ALTER TABLE public.mygrowth_assignments DROP CONSTRAINT IF EXISTS mygrowth_assignments_user_id_role_key;
ALTER TABLE public.mygrowth_assignments DROP CONSTRAINT IF EXISTS mygrowth_assignments_user_role_branch_key;
ALTER TABLE public.mygrowth_assignments ADD CONSTRAINT mygrowth_assignments_user_role_branch_key UNIQUE(user_id,role,branch_id);
CREATE UNIQUE INDEX IF NOT EXISTS mygrowth_assignments_one_store_manager_key ON public.mygrowth_assignments(user_id) WHERE role='store_manager';

CREATE OR REPLACE FUNCTION public.mygrowth_has_branch_role(_branch_id uuid,_role text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.is_mygrowth_reviewer() AND (
 (_role='store_manager' AND EXISTS(SELECT 1 FROM public.mygrowth_assignments a JOIN public.mygrowth_staff_registry s ON s.user_id=a.user_id JOIN public.profiles p ON p.user_id=s.user_id JOIN public.departments d ON d.id=s.branch_id JOIN public.tenants t ON t.id=s.tenant_id WHERE a.user_id=auth.uid() AND a.active AND s.active AND s.is_senior AND a.role=_role AND a.branch_id=_branch_id AND a.branch_id=s.branch_id AND a.tenant_id=s.tenant_id AND p.department_id=s.branch_id AND p.tenant_id=s.tenant_id AND d.is_active AND t.is_active))
 OR (_role='trainer' AND EXISTS (
 SELECT 1 FROM public.mygrowth_assignments a
 JOIN public.mygrowth_education_team e ON e.user_id=a.user_id AND e.active AND e.country='KR' AND e.tenant_id=a.tenant_id
 JOIN public.departments d ON d.id=a.branch_id JOIN public.tenants t ON t.id=a.tenant_id
 WHERE a.user_id=auth.uid() AND a.active AND a.role='trainer' AND a.branch_id=_branch_id AND d.is_active AND t.is_active
 AND EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s WHERE s.branch_id=a.branch_id AND s.tenant_id=a.tenant_id AND s.active))))
$$;

CREATE OR REPLACE FUNCTION public.mygrowth_trainer_tenant(_trainer uuid, _branch uuid)
 RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT a.tenant_id FROM public.mygrowth_assignments a JOIN public.mygrowth_reviewers r ON r.user_id=a.user_id
 JOIN public.departments d ON d.id=a.branch_id AND d.is_active JOIN public.tenants t ON t.id=a.tenant_id AND t.is_active
 WHERE a.user_id=_trainer AND a.branch_id=_branch AND a.role='trainer' AND a.active
  AND EXISTS(SELECT 1 FROM public.mygrowth_education_team e WHERE e.user_id=a.user_id AND e.active AND e.country='KR' AND e.tenant_id=a.tenant_id)
  AND EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s WHERE s.branch_id=a.branch_id AND s.tenant_id=a.tenant_id AND s.active)
 LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_trainer_tenant(uuid,uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.mygrowth_invalidate_assignments()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF TG_TABLE_NAME='profiles' THEN
  IF OLD.tenant_id IS DISTINCT FROM NEW.tenant_id THEN UPDATE public.mygrowth_assignments SET active=false,revoked_at=now() WHERE user_id=NEW.user_id AND active;
  ELSIF OLD.department_id IS DISTINCT FROM NEW.department_id THEN UPDATE public.mygrowth_assignments SET active=false,revoked_at=now() WHERE user_id=NEW.user_id AND active AND branch_id=OLD.department_id; END IF;
 ELSE
  IF OLD.tenant_id IS DISTINCT FROM NEW.tenant_id THEN UPDATE public.mygrowth_assignments SET active=false,revoked_at=now() WHERE user_id=NEW.user_id AND active;
  ELSIF OLD.branch_id IS DISTINCT FROM NEW.branch_id OR NOT NEW.active OR NOT NEW.is_senior THEN UPDATE public.mygrowth_assignments SET active=false,revoked_at=now() WHERE user_id=NEW.user_id AND active AND branch_id=OLD.branch_id; END IF;
 END IF;
 RETURN NEW;
END $function$;


CREATE OR REPLACE FUNCTION public.mygrowth_set_trainer_branch(_user_id uuid, _branch_id uuid, _active boolean)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE tenant uuid; a public.mygrowth_assignments%ROWTYPE;
BEGIN
 IF NOT public.mygrowth_can_appoint() THEN RAISE EXCEPTION '담당자 지정 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 IF _user_id IS NULL OR _branch_id IS NULL OR _active IS NULL THEN RAISE EXCEPTION '지정 요청이 올바르지 않습니다.' USING ERRCODE='22023'; END IF;
 SELECT e.tenant_id INTO tenant FROM public.mygrowth_education_team e JOIN public.mygrowth_education_team me ON me.tenant_id=e.tenant_id AND me.user_id=auth.uid() AND me.active
  WHERE e.user_id=_user_id AND e.active AND e.country='KR' FOR SHARE OF e;
 IF NOT FOUND THEN RAISE EXCEPTION '지정 가능한 트레이너가 아닙니다.' USING ERRCODE='42501'; END IF;
 IF _active THEN
  IF NOT EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s JOIN public.departments d ON d.id=s.branch_id JOIN public.tenants t ON t.id=s.tenant_id WHERE s.branch_id=_branch_id AND s.tenant_id=tenant AND s.active AND d.is_active AND t.is_active) THEN RAISE EXCEPTION '지정 가능한 지점이 아닙니다.' USING ERRCODE='42501'; END IF;
  INSERT INTO public.mygrowth_assignments(user_id,tenant_id,branch_id,role,assigned_by) VALUES(_user_id,tenant,_branch_id,'trainer',auth.uid())
  ON CONFLICT(user_id,role,branch_id) DO UPDATE SET tenant_id=EXCLUDED.tenant_id,active=true,assigned_by=auth.uid(),assigned_at=now(),revoked_by=NULL,revoked_at=NULL RETURNING * INTO a;
 ELSE
  UPDATE public.mygrowth_assignments SET active=false,revoked_by=auth.uid(),revoked_at=now() WHERE user_id=_user_id AND role='trainer' AND branch_id=_branch_id AND active AND tenant_id=tenant RETURNING * INTO a;
  IF NOT FOUND THEN RAISE EXCEPTION '해제할 지정 내역이 없습니다.' USING ERRCODE='22023'; END IF;
 END IF;
 INSERT INTO public.mygrowth_assignment_audit(assignment_id,actor_id,user_id,tenant_id,branch_id,role,action) VALUES(a.id,auth.uid(),a.user_id,a.tenant_id,a.branch_id,a.role,CASE WHEN _active THEN 'assign' ELSE 'revoke' END);
 RETURN a.id;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_set_trainer_branch(uuid,uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_set_trainer_branch(uuid,uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.mygrowth_trainer_branch_directory()
 RETURNS TABLE(user_id uuid, full_name text, branch_id uuid, branch_name text, assigned boolean, assigned_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT e.user_id,coalesce(p.full_name,'이름 미등록'),b.branch_id,b.name,a.id IS NOT NULL,a.assigned_at
 FROM public.mygrowth_education_team me JOIN public.mygrowth_education_team e ON e.tenant_id=me.tenant_id AND e.active AND e.country='KR'
 LEFT JOIN public.profiles p ON p.user_id=e.user_id
 JOIN (SELECT DISTINCT s.tenant_id,s.branch_id,d.name FROM public.mygrowth_staff_registry s JOIN public.departments d ON d.id=s.branch_id AND d.is_active WHERE s.active) b ON b.tenant_id=e.tenant_id
 LEFT JOIN public.mygrowth_assignments a ON a.user_id=e.user_id AND a.role='trainer' AND a.branch_id=b.branch_id AND a.tenant_id=e.tenant_id AND a.active
 WHERE public.mygrowth_can_appoint() AND me.user_id=auth.uid() AND me.active
 ORDER BY 2,4
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_trainer_branch_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_trainer_branch_directory() TO authenticated;

CREATE OR REPLACE FUNCTION public.mygrowth_trainer_options()
 RETURNS TABLE(user_id uuid, full_name text, branch_id uuid, branch_name text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT a.user_id,coalesce(p.full_name,'이름 미등록'),a.branch_id,d.name
 FROM public.mygrowth_assignments a JOIN public.mygrowth_education_team e ON e.user_id=a.user_id AND e.active AND e.country='KR' AND e.tenant_id=a.tenant_id
 JOIN public.departments d ON d.id=a.branch_id AND d.is_active LEFT JOIN public.profiles p ON p.user_id=a.user_id
 WHERE public.mygrowth_can_appoint() AND a.active AND a.role='trainer' AND public.mygrowth_training_scope(a.tenant_id,a.branch_id)
 AND public.mygrowth_trainer_tenant(a.user_id,a.branch_id) IS NOT NULL
 ORDER BY 4,2
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_trainer_options() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_trainer_options() TO authenticated;

CREATE OR REPLACE FUNCTION public.mygrowth_set_assignment(_user_id uuid,_role text,_active boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s record; a record; BEGIN IF NOT public.mygrowth_can_appoint() THEN RAISE EXCEPTION '담당자 지정 권한이 없습니다.' USING ERRCODE='42501'; END IF; IF _role IS DISTINCT FROM 'store_manager' OR _active IS NULL THEN RAISE EXCEPTION '매장 담당자는 스토어매니저로 지정해야 합니다.' USING ERRCODE='22023'; END IF; SELECT * INTO s FROM public.mygrowth_staff_registry WHERE user_id=_user_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION '지정 가능한 직원이 아닙니다.' USING ERRCODE='42501'; END IF; IF s.tenant_id IS DISTINCT FROM public.mygrowth_edu_tenant() THEN RAISE EXCEPTION '지정 가능한 소속이 아닙니다.' USING ERRCODE='42501'; END IF; IF _active THEN PERFORM 1 FROM public.profiles p JOIN public.departments d ON d.id=p.department_id JOIN public.tenants t ON t.id=p.tenant_id WHERE p.user_id=s.user_id AND p.department_id=s.branch_id AND p.tenant_id=s.tenant_id AND d.is_active AND t.is_active FOR SHARE OF p; IF NOT FOUND OR NOT s.active OR NOT s.is_senior THEN RAISE EXCEPTION '현재 소속 매장의 선임 직원만 지정할 수 있습니다.' USING ERRCODE='42501'; END IF; INSERT INTO public.mygrowth_assignments(user_id,tenant_id,branch_id,role,assigned_by) VALUES(s.user_id,s.tenant_id,s.branch_id,_role,auth.uid()) ON CONFLICT(user_id) WHERE role='store_manager' DO UPDATE SET tenant_id=EXCLUDED.tenant_id,branch_id=EXCLUDED.branch_id,active=true,assigned_by=auth.uid(),assigned_at=now(),revoked_by=NULL,revoked_at=NULL RETURNING * INTO a; ELSE UPDATE public.mygrowth_assignments SET active=false,revoked_by=auth.uid(),revoked_at=now() WHERE user_id=_user_id AND role=_role AND active AND tenant_id=s.tenant_id RETURNING * INTO a; IF NOT FOUND THEN RAISE EXCEPTION '해제할 지정 내역이 없습니다.' USING ERRCODE='22023'; END IF; END IF; INSERT INTO public.mygrowth_assignment_audit(assignment_id,actor_id,user_id,tenant_id,branch_id,role,action) VALUES(a.id,auth.uid(),a.user_id,a.tenant_id,a.branch_id,a.role,CASE WHEN _active THEN 'assign' ELSE 'revoke' END); RETURN a.id; END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_followup_staff_scope(_plan_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_action_plans a JOIN public.mygrowth_trainings t ON t.id=a.training_id JOIN public.mygrowth_staff_registry s ON s.user_id=a.user_id JOIN public.profiles p ON p.user_id=s.user_id WHERE a.id=_plan_id AND a.user_id<>auth.uid() AND s.active AND s.tenant_id=t.tenant_id AND s.branch_id=t.branch_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id AND public.mygrowth_staff_record_scope(a.user_id,t.id) AND (public.mygrowth_has_branch_role(t.branch_id,'store_manager') OR t.tenant_id=public.mygrowth_admin_tenant() OR (t.session_kind<>'manager_coaching' AND public.mygrowth_has_branch_role(t.branch_id,'trainer')))) $$;

CREATE OR REPLACE FUNCTION public.mygrowth_save_followup(_plan_id uuid, _status text, _note text, _expected_version integer, _expected_plan_updated_at timestamp with time zone, _request_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE a public.mygrowth_action_plans%ROWTYPE; h public.mygrowth_followup_audit%ROWTYPE; current_version integer; name text;
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.mygrowth_reviewers WHERE user_id=auth.uid() FOR SHARE;
 PERFORM 1 FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id JOIN public.mygrowth_assignments x ON x.user_id=s.user_id WHERE s.user_id=auth.uid() FOR SHARE OF s,p,x;
 SELECT * INTO a FROM public.mygrowth_action_plans WHERE id=_plan_id FOR UPDATE;
 IF NOT FOUND OR NOT public.mygrowth_followup_staff_scope(_plan_id) THEN RAISE EXCEPTION '담당 범위가 아닙니다.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id WHERE s.user_id=a.user_id FOR SHARE OF s,p;
 PERFORM 1 FROM public.mygrowth_training_targets x WHERE x.training_id=a.training_id AND x.user_id=a.user_id AND x.attendance_status='attended' FOR SHARE;
 IF NOT FOUND OR NOT public.mygrowth_followup_staff_scope(_plan_id) THEN RAISE EXCEPTION '현재 참석과 담당 범위를 확인해 주십시오.' USING ERRCODE='42501'; END IF;
 IF _status IS NULL OR _status NOT IN ('completed','not_completed') OR nullif(btrim(_note),'') IS NULL OR length(_note)>5000 OR _expected_version IS NULL OR _expected_version<0 OR _expected_plan_updated_at IS NULL OR _request_id IS NULL THEN RAISE EXCEPTION '판정 상태와 의견을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_request_id::text,0));
 SELECT * INTO h FROM public.mygrowth_followup_audit WHERE assessed_by=auth.uid() AND request_id=_request_id;
 IF FOUND THEN
 IF h.plan_id IS DISTINCT FROM _plan_id OR h.status IS DISTINCT FROM _status OR h.note IS DISTINCT FROM btrim(_note) OR h.version-1 IS DISTINCT FROM _expected_version OR h.plan_updated_at IS DISTINCT FROM _expected_plan_updated_at THEN RAISE EXCEPTION '같은 요청으로 다른 판정을 저장할 수 없습니다.' USING ERRCODE='22023'; END IF;
 RETURN h.version;
 END IF;
 SELECT coalesce(max(version),0) INTO current_version FROM public.mygrowth_followup_audit WHERE plan_id=a.id;
 IF current_version<>_expected_version OR a.updated_at IS DISTINCT FROM _expected_plan_updated_at THEN RAISE EXCEPTION '계획 또는 판정이 변경되었습니다. 최신 내용을 다시 확인해 주십시오.' USING ERRCODE='40001'; END IF;
 SELECT coalesce(full_name,'이름 미등록') INTO name FROM public.profiles WHERE user_id=auth.uid();
 INSERT INTO public.mygrowth_followup_audit(plan_id,version,status,note,assessed_by,assessor_name,request_id,plan_body,plan_language,plan_updated_at) VALUES(a.id,current_version+1,_status,btrim(_note),auth.uid(),coalesce(name,'이름 미등록'),_request_id,a.body,a.original_language,a.updated_at);
 RETURN current_version+1;
END $function$;


-- Customer decision: an employee may edit the action plan after a judgment; the append-only audit keeps the judged snapshot.
CREATE OR REPLACE FUNCTION public.mygrowth_save_action_plan(_training_id uuid,_body text,_original_language text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE result uuid; BEGIN
 IF NOT public.mygrowth_current_owner_target(_training_id) THEN RAISE EXCEPTION '현재 소속과 본인 참석을 확인하십시오.' USING ERRCODE='42501'; END IF;
 IF nullif(btrim(_body),'') IS NULL OR length(_body)>5000 OR _original_language IS NULL OR _original_language NOT IN ('ko','en','ja','zh','yue') THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 INSERT INTO public.mygrowth_action_plans(training_id,user_id,body,original_language) VALUES(_training_id,auth.uid(),btrim(_body),_original_language) ON CONFLICT(training_id,user_id) DO NOTHING;
 SELECT id INTO result FROM public.mygrowth_action_plans WHERE training_id=_training_id AND user_id=auth.uid() FOR UPDATE;
 UPDATE public.mygrowth_action_plans SET body=btrim(_body),original_language=_original_language,updated_at=now() WHERE id=result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.mygrowth_plan_locked(_plan uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT false $$;
