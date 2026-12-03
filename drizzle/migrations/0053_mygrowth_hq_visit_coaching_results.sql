ALTER TABLE public.mygrowth_field_coaching ADD COLUMN IF NOT EXISTS hq_visit boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.mygrowth_session_scope(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.mygrowth_trainings t JOIN public.departments d ON d.id=t.branch_id WHERE t.id=_id AND d.is_active AND d.country='KR' AND (t.tenant_id=public.mygrowth_admin_tenant() OR CASE
 WHEN t.session_kind='education' THEN public.mygrowth_training_scope(t.tenant_id,t.branch_id)
 WHEN t.session_kind='field_coaching' AND EXISTS(SELECT 1 FROM public.mygrowth_field_coaching c WHERE c.training_id=t.id AND c.hq_visit) THEN t.trainer_id=auth.uid() AND public.mygrowth_training_scope(t.tenant_id,t.branch_id)
 WHEN t.session_kind IN ('field_coaching','manager_coaching') THEN t.trainer_id=auth.uid() AND public.mygrowth_manager_scope(t.tenant_id,t.branch_id) ELSE false END))
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_record_visit_coaching_result(_request_id uuid,_branch_id uuid,_trainer_id uuid,_title text,_training_date date,_location text,_actual_minutes integer,_observation text,_feedback text,_next_action text,_target_ids uuid[])
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE hq public.mygrowth_education_team%ROWTYPE; existing public.mygrowth_trainings%ROWTYPE; payload jsonb; targets uuid[]; result uuid; notes text;
BEGIN
 IF NOT public.is_mygrowth_reviewer() OR (_trainer_id IS DISTINCT FROM auth.uid() AND public.mygrowth_admin_tenant() IS NULL) THEN RAISE EXCEPTION '본사 트레이너만 본인 방문 코칭을 등록할 수 있습니다.' USING ERRCODE='42501'; END IF;
 SELECT * INTO hq FROM public.mygrowth_education_team WHERE user_id=_trainer_id AND active AND country='KR' FOR SHARE;
 IF NOT FOUND OR NOT public.mygrowth_training_scope(hq.tenant_id,_branch_id) THEN RAISE EXCEPTION '소속 회사의 본사 트레이너와 국내 매장을 선택해 주십시오.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.profiles p JOIN public.mygrowth_reviewers r ON r.user_id=p.user_id WHERE p.user_id=hq.user_id AND p.tenant_id=hq.tenant_id FOR SHARE OF p,r;
 IF NOT FOUND THEN RAISE EXCEPTION '유효한 본사 트레이너가 아닙니다.' USING ERRCODE='42501'; END IF;
 IF _training_date IS NULL OR _training_date>(now() AT TIME ZONE 'Asia/Seoul')::date OR _actual_minutes IS NULL OR _actual_minutes<=0 THEN RAISE EXCEPTION '실시한 일자와 실제 시간을 입력해 주십시오. 미래 일자는 등록할 수 없습니다.' USING ERRCODE='22023'; END IF;
 IF _request_id IS NULL OR nullif(btrim(_title),'') IS NULL OR length(_title)>200 OR nullif(btrim(_location),'') IS NULL OR length(_location)>300 OR nullif(btrim(_feedback),'') IS NULL OR length(_feedback)>5000 OR length(coalesce(_observation,''))>5000 OR length(coalesce(_next_action,''))>5000 OR coalesce(cardinality(_target_ids),0)=0 OR array_position(_target_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION '제목·장소·피드백·참석 직원을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 SELECT array_agg(DISTINCT u ORDER BY u) INTO targets FROM unnest(_target_ids) u;
 PERFORM 1 FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) FOR SHARE OF x,p;
 IF (SELECT count(*) FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) AND x.active AND x.tenant_id=hq.tenant_id AND x.branch_id=_branch_id AND p.tenant_id=x.tenant_id AND p.department_id=x.branch_id)<>cardinality(targets) THEN RAISE EXCEPTION '방문 매장의 현재 재직 직원만 선택할 수 있습니다.' USING ERRCODE='42501'; END IF;
 notes=concat_ws(E'\n\n',CASE WHEN nullif(btrim(_observation),'') IS NOT NULL THEN '현장 관찰: '||btrim(_observation) END,'트레이너 피드백: '||btrim(_feedback),CASE WHEN nullif(btrim(_next_action),'') IS NOT NULL THEN '다음 실행: '||btrim(_next_action) END);
 payload=jsonb_build_object('branch',_branch_id,'trainer',_trainer_id,'title',btrim(_title),'date',_training_date,'location',btrim(_location),'actual',_actual_minutes,'observation',nullif(btrim(_observation),''),'feedback',btrim(_feedback),'next',nullif(btrim(_next_action),''),'targets',targets,'hq_visit',true);
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_request_id::text,0));
 SELECT * INTO existing FROM public.mygrowth_trainings WHERE created_by=auth.uid() AND request_id=_request_id;
 IF FOUND THEN
 IF existing.session_kind<>'field_coaching' OR existing.request_payload IS DISTINCT FROM payload THEN RAISE EXCEPTION '같은 요청으로 다른 코칭을 저장할 수 없습니다.' USING ERRCODE='22023'; END IF;
 RETURN existing.id;
 END IF;
 INSERT INTO public.mygrowth_trainings(tenant_id,branch_id,title,training_type,training_date,location,trainer_id,planned_minutes,actual_minutes,summary,created_by,request_id,request_payload,session_kind) VALUES(hq.tenant_id,_branch_id,btrim(_title),'본사 방문 코칭',_training_date,btrim(_location),_trainer_id,_actual_minutes,_actual_minutes,notes,auth.uid(),_request_id,payload,'field_coaching') RETURNING id INTO result;
 INSERT INTO public.mygrowth_training_targets(training_id,user_id,tenant_id,branch_id) SELECT result,u,hq.tenant_id,_branch_id FROM unnest(targets) u;
 INSERT INTO public.mygrowth_field_coaching(training_id,observation,feedback,next_action,hq_visit) VALUES(result,nullif(btrim(_observation),''),btrim(_feedback),nullif(btrim(_next_action),''),true);
 PERFORM public.mygrowth_attendance_save(result,targets,0);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.mygrowth_record_visit_coaching_result(uuid,uuid,uuid,text,date,text,integer,text,text,text,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_record_visit_coaching_result(uuid,uuid,uuid,text,date,text,integer,text,text,text,uuid[]) TO authenticated,service_role;