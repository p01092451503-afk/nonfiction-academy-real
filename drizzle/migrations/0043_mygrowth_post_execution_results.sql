CREATE OR REPLACE FUNCTION public.mygrowth_create_training(_request_id uuid,_branch_id uuid,_trainer_id uuid,_title text,_training_type text,_training_date date,_location text,_planned_minutes integer,_actual_minutes integer,_summary text,_target_ids uuid[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE hq public.mygrowth_education_team%ROWTYPE; existing public.mygrowth_trainings%ROWTYPE; payload jsonb; targets uuid[]; result uuid;
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '검수 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 SELECT * INTO hq FROM public.mygrowth_education_team WHERE user_id=_trainer_id AND active AND country='KR' FOR SHARE;
 IF NOT FOUND OR NOT public.mygrowth_training_scope(hq.tenant_id,_branch_id) THEN RAISE EXCEPTION '본사 트레이너만 집합 교육을 진행할 수 있습니다.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.profiles p JOIN public.mygrowth_reviewers r ON r.user_id=p.user_id WHERE p.user_id=hq.user_id AND p.tenant_id=hq.tenant_id FOR SHARE OF p,r;
 IF NOT FOUND THEN RAISE EXCEPTION '유효한 본사 트레이너가 아닙니다.' USING ERRCODE='42501'; END IF;
 IF _training_date IS NULL OR _training_date>(now() AT TIME ZONE 'Asia/Seoul')::date OR _actual_minutes IS NULL OR _actual_minutes<=0 THEN RAISE EXCEPTION '실시한 일자와 실제 진행 시간(분)을 입력해 주십시오. 미래 일자는 등록할 수 없습니다.' USING ERRCODE='22023'; END IF;
 _planned_minutes:=_actual_minutes;
 IF _request_id IS NULL OR nullif(btrim(_title),'') IS NULL OR length(btrim(_title))>200 OR nullif(btrim(_training_type),'') IS NULL OR nullif(btrim(_location),'') IS NULL OR length(btrim(_location))>300 OR coalesce(cardinality(_target_ids),0)=0 OR array_position(_target_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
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
 PERFORM public.mygrowth_attendance_save(result,targets,0);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_create_manager_coaching(_request_id uuid,_branch_id uuid,_trainer_id uuid,_title text,_training_date date,_location text,_planned_minutes integer,_actual_minutes integer,_observation text,_feedback text,_next_action text,_original_language text,_target_ids uuid[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.mygrowth_staff_registry%ROWTYPE; existing public.mygrowth_trainings%ROWTYPE; targets uuid[]; payload jsonb; result uuid; notes text;
BEGIN
 IF NOT public.is_mygrowth_reviewer() OR _trainer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION '담당 매니저만 기록할 수 있습니다.' USING ERRCODE='42501'; END IF;
 SELECT * INTO s FROM public.mygrowth_staff_registry WHERE user_id=auth.uid() FOR SHARE;
 IF NOT FOUND OR NOT public.mygrowth_manager_scope(s.tenant_id,_branch_id) OR s.branch_id IS DISTINCT FROM _branch_id THEN RAISE EXCEPTION '담당 지점이 아닙니다.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.mygrowth_assignments a JOIN public.profiles p ON p.user_id=a.user_id JOIN public.mygrowth_reviewers r ON r.user_id=a.user_id WHERE a.user_id=auth.uid() AND a.role='store_manager' AND a.active AND a.tenant_id=s.tenant_id AND a.branch_id=s.branch_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id FOR SHARE OF a,p,r;
 IF NOT FOUND THEN RAISE EXCEPTION '매니저 지정 상태를 확인해 주십시오.' USING ERRCODE='42501'; END IF;
 IF _training_date IS NULL OR _training_date>(now() AT TIME ZONE 'Asia/Seoul')::date OR _actual_minutes IS NULL OR _actual_minutes<=0 THEN RAISE EXCEPTION '실시한 일자와 실제 진행 시간(분)을 입력해 주십시오. 미래 일자는 등록할 수 없습니다.' USING ERRCODE='22023'; END IF;
 _planned_minutes:=_actual_minutes;
 IF _request_id IS NULL OR nullif(btrim(_title),'') IS NULL OR length(_title)>200 OR nullif(btrim(_location),'') IS NULL OR length(_location)>300 OR nullif(btrim(_feedback),'') IS NULL OR length(_feedback)>5000 OR length(coalesce(_observation,''))>5000 OR length(coalesce(_next_action,''))>5000 OR _original_language IS NULL OR _original_language NOT IN ('ko','en','ja','zh','yue') OR coalesce(cardinality(_target_ids),0)=0 OR array_position(_target_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 SELECT array_agg(DISTINCT u ORDER BY u) INTO targets FROM unnest(_target_ids) u;
 PERFORM 1 FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) FOR SHARE OF x,p;
 IF (SELECT count(*) FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) AND x.active AND x.tenant_id=s.tenant_id AND x.branch_id=s.branch_id AND p.tenant_id=x.tenant_id AND p.department_id=x.branch_id)<>cardinality(targets) THEN RAISE EXCEPTION '담당 지점의 재직 직원만 선택할 수 있습니다.' USING ERRCODE='42501'; END IF;
 notes=concat_ws(E'\n\n',CASE WHEN nullif(btrim(_observation),'') IS NOT NULL THEN '관찰: '||btrim(_observation) END,'매니저 피드백: '||btrim(_feedback),CASE WHEN nullif(btrim(_next_action),'') IS NOT NULL THEN '다음 실행: '||btrim(_next_action) END);
 payload=jsonb_build_object('branch',_branch_id,'trainer',_trainer_id,'title',btrim(_title),'date',_training_date,'location',btrim(_location),'planned',_planned_minutes,'actual',_actual_minutes,'observation',nullif(btrim(_observation),''),'feedback',btrim(_feedback),'next',nullif(btrim(_next_action),''),'language',_original_language,'targets',targets);
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_request_id::text,0));
 SELECT * INTO existing FROM public.mygrowth_trainings WHERE created_by=auth.uid() AND request_id=_request_id;
 IF FOUND THEN
 IF existing.session_kind<>'manager_coaching' OR existing.request_payload IS DISTINCT FROM payload THEN RAISE EXCEPTION '같은 요청으로 다른 기록을 저장할 수 없습니다.' USING ERRCODE='22023'; END IF;
 RETURN existing.id;
 END IF;
 INSERT INTO public.mygrowth_trainings(tenant_id,branch_id,title,training_type,training_date,location,trainer_id,planned_minutes,actual_minutes,summary,created_by,request_id,request_payload,session_kind) VALUES(s.tenant_id,s.branch_id,btrim(_title),'매니저 코칭',_training_date,btrim(_location),auth.uid(),_planned_minutes,_actual_minutes,notes,auth.uid(),_request_id,payload,'manager_coaching') RETURNING id INTO result;
 INSERT INTO public.mygrowth_training_targets(training_id,user_id,tenant_id,branch_id) SELECT result,u,s.tenant_id,s.branch_id FROM unnest(targets) u;
 INSERT INTO public.mygrowth_manager_coaching(training_id,observation,feedback,next_action,original_language) VALUES(result,nullif(btrim(_observation),''),btrim(_feedback),nullif(btrim(_next_action),''),_original_language);
 PERFORM public.mygrowth_attendance_save(result,targets,0);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_record_training_result(_request_id uuid,_branch_id uuid,_trainer_id uuid,_title text,_training_type text,_training_date date,_location text,_actual_minutes integer,_summary text,_target_ids uuid[]) RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 SELECT public.mygrowth_create_training(_request_id,_branch_id,_trainer_id,_title,_training_type,_training_date,_location,_actual_minutes,_actual_minutes,_summary,_target_ids)
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_record_coaching_result(_request_id uuid,_branch_id uuid,_trainer_id uuid,_title text,_training_date date,_location text,_actual_minutes integer,_observation text,_feedback text,_next_action text,_original_language text,_target_ids uuid[]) RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 SELECT public.mygrowth_create_manager_coaching(_request_id,_branch_id,_trainer_id,_title,_training_date,_location,_actual_minutes,_actual_minutes,_observation,_feedback,_next_action,_original_language,_target_ids)
$$;
REVOKE ALL ON FUNCTION public.mygrowth_record_training_result(uuid,uuid,uuid,text,text,date,text,integer,text,uuid[]),public.mygrowth_record_coaching_result(uuid,uuid,uuid,text,date,text,integer,text,text,text,text,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_record_training_result(uuid,uuid,uuid,text,text,date,text,integer,text,uuid[]),public.mygrowth_record_coaching_result(uuid,uuid,uuid,text,date,text,integer,text,text,text,text,uuid[]) TO authenticated,service_role;
COMMENT ON COLUMN public.mygrowth_trainings.planned_minutes IS 'DEPRECATED for new results: compatibility mirror of actual_minutes only; historical planned values are preserved.';
COMMENT ON FUNCTION public.mygrowth_create_training(uuid,uuid,uuid,text,text,date,text,integer,integer,text,uuid[]) IS 'Compatibility result-only entry: actual duration required, future dates rejected, attendance saved atomically; planned argument ignored.';
COMMENT ON FUNCTION public.mygrowth_create_manager_coaching(uuid,uuid,uuid,text,date,text,integer,integer,text,text,text,text,uuid[]) IS 'Compatibility result-only entry: actual duration required, future dates rejected, attendance saved atomically; planned argument ignored.';