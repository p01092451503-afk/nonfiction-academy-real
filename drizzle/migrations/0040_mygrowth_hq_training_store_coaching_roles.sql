CREATE OR REPLACE FUNCTION public.mygrowth_training_scope(_tenant uuid,_branch uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_education_team e JOIN public.tenants t ON t.id=e.tenant_id JOIN public.departments d ON d.id=_branch WHERE e.user_id=auth.uid() AND e.active AND e.country='KR' AND e.tenant_id=_tenant AND t.is_active AND d.is_active)
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_has_branch_role(_branch_id uuid,_role text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT _role='store_manager' AND public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_assignments a JOIN public.mygrowth_staff_registry s ON s.user_id=a.user_id JOIN public.profiles p ON p.user_id=s.user_id JOIN public.departments d ON d.id=s.branch_id JOIN public.tenants t ON t.id=s.tenant_id WHERE a.user_id=auth.uid() AND a.active AND s.active AND s.is_senior AND a.role=_role AND a.branch_id=_branch_id AND a.branch_id=s.branch_id AND a.tenant_id=s.tenant_id AND p.department_id=s.branch_id AND p.tenant_id=s.tenant_id AND d.is_active AND t.is_active)
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_screen_capabilities() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE hq boolean; manager boolean;
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 hq:=public.mygrowth_can_appoint() AND EXISTS(SELECT 1 FROM public.mygrowth_education_team e JOIN public.tenants t ON t.id=e.tenant_id WHERE e.user_id=auth.uid() AND e.active AND e.country='KR' AND t.is_active);
 SELECT coalesce(bool_or(public.mygrowth_has_branch_role(s.branch_id,'store_manager')),false) INTO manager FROM public.mygrowth_staff_registry s WHERE s.user_id=auth.uid() AND s.active;
 RETURN jsonb_build_object('can_appoint',hq,'trainer',hq,'manager',manager,'can_educate',hq);
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_session_scope(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT EXISTS(SELECT 1 FROM public.mygrowth_trainings t WHERE t.id=_id AND CASE WHEN t.session_kind='education' THEN public.mygrowth_training_scope(t.tenant_id,t.branch_id) WHEN t.session_kind IN ('field_coaching','manager_coaching') THEN t.trainer_id=auth.uid() AND public.mygrowth_manager_scope(t.tenant_id,t.branch_id) ELSE false END)
$$;
ALTER POLICY "Scoped coaching read" ON public.mygrowth_field_coaching USING(public.mygrowth_session_scope(training_id));
CREATE OR REPLACE FUNCTION public.mygrowth_field_coaching_list() RETURNS TABLE(id uuid,title text,training_type text,training_date date,location text,trainer_name text,branch_name text,planned_minutes integer,actual_minutes integer,summary text,target_count bigint,created_at timestamptz,observation text,feedback text,next_action text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT t.id,t.title,t.training_type,t.training_date,t.location,coalesce(p.full_name,'이름 미등록'),d.name,t.planned_minutes,t.actual_minutes,t.summary,(SELECT count(*) FROM public.mygrowth_training_targets x WHERE x.training_id=t.id),t.created_at,c.observation,c.feedback,c.next_action FROM public.mygrowth_trainings t JOIN public.mygrowth_field_coaching c ON c.training_id=t.id JOIN public.departments d ON d.id=t.branch_id LEFT JOIN public.profiles p ON p.user_id=t.trainer_id WHERE t.session_kind='field_coaching' AND public.mygrowth_session_scope(t.id) ORDER BY t.training_date DESC,t.created_at DESC
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_create_field_coaching(_request_id uuid,_branch_id uuid,_trainer_id uuid,_title text,_training_date date,_location text,_planned_minutes integer,_actual_minutes integer,_observation text,_feedback text,_next_action text,_target_ids uuid[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN RAISE EXCEPTION '매장 코칭 화면에서 스토어매니저가 등록해야 합니다.' USING ERRCODE='42501'; END $$;
COMMENT ON FUNCTION public.mygrowth_create_field_coaching(uuid,uuid,uuid,text,date,text,integer,integer,text,text,text,uuid[]) IS 'DEPRECATED: new coaching uses mygrowth_create_manager_coaching; existing field records are preserved.';
CREATE OR REPLACE FUNCTION public.mygrowth_training_directory() RETURNS TABLE(user_id uuid,full_name text,tenant_id uuid,branch_id uuid,branch_name text,is_trainer boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT s.user_id,coalesce(p.full_name,'이름 미등록'),s.tenant_id,s.branch_id,d.name,false FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id JOIN public.departments d ON d.id=s.branch_id WHERE s.active AND p.department_id=s.branch_id AND p.tenant_id=s.tenant_id AND public.mygrowth_training_scope(s.tenant_id,s.branch_id)
UNION ALL
SELECT e.user_id,coalesce(p.full_name,'본사 트레이너'),e.tenant_id,b.branch_id,d.name,true FROM public.mygrowth_education_team e JOIN public.profiles p ON p.user_id=e.user_id AND p.tenant_id=e.tenant_id JOIN public.mygrowth_reviewers r ON r.user_id=e.user_id CROSS JOIN (SELECT DISTINCT tenant_id,branch_id FROM public.mygrowth_staff_registry WHERE active) b JOIN public.departments d ON d.id=b.branch_id WHERE e.active AND e.country='KR' AND b.tenant_id=e.tenant_id AND public.mygrowth_training_scope(e.tenant_id,b.branch_id)
ORDER BY 5,2,6
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_create_training(_request_id uuid,_branch_id uuid,_trainer_id uuid,_title text,_training_type text,_training_date date,_location text,_planned_minutes integer,_actual_minutes integer,_summary text,_target_ids uuid[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE hq public.mygrowth_education_team%ROWTYPE; existing public.mygrowth_trainings%ROWTYPE; payload jsonb; targets uuid[]; result uuid;
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '검수 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 SELECT * INTO hq FROM public.mygrowth_education_team WHERE user_id=_trainer_id AND active AND country='KR' FOR SHARE;
 IF NOT FOUND OR NOT public.mygrowth_training_scope(hq.tenant_id,_branch_id) THEN RAISE EXCEPTION '본사 트레이너만 집합 교육을 진행할 수 있습니다.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.profiles p JOIN public.mygrowth_reviewers r ON r.user_id=p.user_id WHERE p.user_id=hq.user_id AND p.tenant_id=hq.tenant_id FOR SHARE OF p,r;
 IF NOT FOUND THEN RAISE EXCEPTION '유효한 본사 트레이너가 아닙니다.' USING ERRCODE='42501'; END IF;
 IF _request_id IS NULL OR nullif(btrim(_title),'') IS NULL OR length(btrim(_title))>200 OR nullif(btrim(_training_type),'') IS NULL OR _training_date IS NULL OR nullif(btrim(_location),'') IS NULL OR length(btrim(_location))>300 OR _planned_minutes IS NULL OR _planned_minutes<=0 OR _actual_minutes<0 OR coalesce(cardinality(_target_ids),0)=0 OR array_position(_target_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 SELECT array_agg(DISTINCT u ORDER BY u) INTO targets FROM unnest(_target_ids) u;
 PERFORM 1 FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) FOR SHARE OF x,p;
 IF (SELECT count(*) FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) AND x.active AND x.tenant_id=hq.tenant_id AND x.branch_id=_branch_id AND p.tenant_id=x.tenant_id AND p.department_id=x.branch_id)<>cardinality(targets) THEN RAISE EXCEPTION '선택한 매장의 재직 직원만 지정할 수 있습니다.' USING ERRCODE='42501'; END IF;
 payload=jsonb_build_object('branch',_branch_id,'trainer',_trainer_id,'title',btrim(_title),'type',btrim(_training_type),'date',_training_date,'location',btrim(_location),'planned',_planned_minutes,'actual',_actual_minutes,'summary',nullif(btrim(_summary),''),'targets',targets);
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_request_id::text,0));
 SELECT * INTO existing FROM public.mygrowth_trainings WHERE created_by=auth.uid() AND request_id=_request_id;
 IF FOUND THEN
 IF existing.session_kind<>'education' OR existing.request_payload IS DISTINCT FROM payload THEN RAISE EXCEPTION '같은 요청으로 다른 교육을 저장할 수 없습니다.' USING ERRCODE='22023'; END IF;
 RETURN existing.id; END IF;
 INSERT INTO public.mygrowth_trainings(tenant_id,branch_id,title,training_type,training_date,location,trainer_id,planned_minutes,actual_minutes,summary,created_by,request_id,request_payload,session_kind) VALUES(hq.tenant_id,_branch_id,btrim(_title),btrim(_training_type),_training_date,btrim(_location),_trainer_id,_planned_minutes,_actual_minutes,nullif(btrim(_summary),''),auth.uid(),_request_id,payload,'education') RETURNING id INTO result;
 INSERT INTO public.mygrowth_training_targets(training_id,user_id,tenant_id,branch_id) SELECT result,u,hq.tenant_id,_branch_id FROM unnest(targets) u;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_staff_record_scope(_employee uuid,_training uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id JOIN public.mygrowth_staff_registry s ON s.user_id=x.user_id JOIN public.profiles p ON p.user_id=s.user_id JOIN public.mygrowth_staff_registry me ON me.user_id=auth.uid() JOIN public.profiles mp ON mp.user_id=me.user_id WHERE x.user_id=_employee AND t.id=_training AND s.active AND me.active AND s.tenant_id=t.tenant_id AND s.branch_id=t.branch_id AND x.tenant_id=t.tenant_id AND x.branch_id=t.branch_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id AND me.tenant_id=s.tenant_id AND me.branch_id=s.branch_id AND mp.tenant_id=me.tenant_id AND mp.department_id=me.branch_id AND public.mygrowth_has_branch_role(t.branch_id,'store_manager') AND (t.session_kind='education' OR public.mygrowth_session_scope(t.id)))
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_set_assignment(_user_id uuid,_role text,_active boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.mygrowth_staff_registry%ROWTYPE; a public.mygrowth_assignments%ROWTYPE;
BEGIN
 IF NOT public.mygrowth_can_appoint() THEN RAISE EXCEPTION '담당자 지정 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 IF _role IS DISTINCT FROM 'store_manager' OR _active IS NULL THEN RAISE EXCEPTION '매장 담당자는 스토어매니저로 지정해야 합니다.' USING ERRCODE='22023'; END IF;
 SELECT * INTO s FROM public.mygrowth_staff_registry WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.mygrowth_education_team e WHERE e.user_id=auth.uid() AND e.active AND e.tenant_id=s.tenant_id) THEN RAISE EXCEPTION '지정 가능한 소속이 아닙니다.' USING ERRCODE='42501'; END IF;
 IF _active THEN
 PERFORM 1 FROM public.profiles p JOIN public.departments d ON d.id=p.department_id JOIN public.tenants t ON t.id=p.tenant_id WHERE p.user_id=s.user_id AND p.department_id=s.branch_id AND p.tenant_id=s.tenant_id AND d.is_active AND t.is_active FOR SHARE OF p;
 IF NOT FOUND OR NOT s.active OR NOT s.is_senior THEN RAISE EXCEPTION '현재 소속 매장의 선임 직원만 지정할 수 있습니다.' USING ERRCODE='42501'; END IF;
 INSERT INTO public.mygrowth_assignments(user_id,tenant_id,branch_id,role,assigned_by) VALUES(s.user_id,s.tenant_id,s.branch_id,_role,auth.uid()) ON CONFLICT(user_id,role) DO UPDATE SET tenant_id=EXCLUDED.tenant_id,branch_id=EXCLUDED.branch_id,active=true,assigned_by=auth.uid(),assigned_at=now(),revoked_by=NULL,revoked_at=NULL RETURNING * INTO a;
 ELSE
 UPDATE public.mygrowth_assignments SET active=false,revoked_by=auth.uid(),revoked_at=now() WHERE user_id=_user_id AND role=_role AND active AND tenant_id=s.tenant_id RETURNING * INTO a;
 IF NOT FOUND THEN RAISE EXCEPTION '해제할 지정 내역이 없습니다.' USING ERRCODE='22023'; END IF;
 END IF;
 INSERT INTO public.mygrowth_assignment_audit(assignment_id,actor_id,user_id,tenant_id,branch_id,role,action) VALUES(a.id,auth.uid(),a.user_id,a.tenant_id,a.branch_id,a.role,CASE WHEN _active THEN 'assign' ELSE 'revoke' END);
 RETURN a.id;
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_instructor_list() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid:=public.mygrowth_edu_tenant(); BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('seniors',coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',e.user_id,'name',p.full_name,'branch','본사 교육팀') ORDER BY p.full_name) FROM public.mygrowth_education_team e JOIN public.profiles p ON p.user_id=e.user_id AND p.tenant_id=e.tenant_id JOIN public.mygrowth_reviewers r ON r.user_id=e.user_id WHERE e.tenant_id=t AND e.active AND e.country='KR'),'[]'::jsonb),'others',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'kind',i.kind,'affiliation',i.affiliation,'course_ids',to_jsonb(i.course_ids),'note',i.note,'active',i.active) ORDER BY i.active DESC,i.name) FROM public.mygrowth_instructors i WHERE i.tenant_id=t),'[]'::jsonb));
END $$;