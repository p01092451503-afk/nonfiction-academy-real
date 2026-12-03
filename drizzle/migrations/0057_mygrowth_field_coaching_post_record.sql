-- Re-applied on top of the five-role authority model (0037-0056): trainer coaching is recorded after it happened.
-- Post records are stored as HQ trainer visits (hq_visit) so the existing session scope keeps one author and one attendance audit.
ALTER TABLE public.mygrowth_trainings ADD COLUMN IF NOT EXISTS record_mode text NOT NULL DEFAULT 'scheduled';
ALTER TABLE public.mygrowth_trainings ADD COLUMN IF NOT EXISTS started_time time;
ALTER TABLE public.mygrowth_trainings ALTER COLUMN planned_minutes DROP NOT NULL;
ALTER TABLE public.mygrowth_trainings DROP CONSTRAINT IF EXISTS mygrowth_trainings_record_mode_check;
ALTER TABLE public.mygrowth_trainings ADD CONSTRAINT mygrowth_trainings_record_mode_check CHECK (
  (record_mode = 'scheduled' AND planned_minutes IS NOT NULL AND started_time IS NULL)
  OR (record_mode = 'post_record' AND session_kind = 'field_coaching' AND planned_minutes IS NULL
      AND actual_minutes IS NOT NULL AND actual_minutes BETWEEN 1 AND 1440 AND started_time IS NOT NULL AND attendance_version > 0)
);
COMMENT ON COLUMN public.mygrowth_trainings.record_mode IS 'scheduled = registered in advance with planned minutes; post_record = trainer coaching recorded after it happened (no planned minutes).';

ALTER TABLE public.mygrowth_field_coaching ADD COLUMN IF NOT EXISTS coaching_content text;
ALTER TABLE public.mygrowth_field_coaching ADD COLUMN IF NOT EXISTS coaching_result text;
ALTER TABLE public.mygrowth_field_coaching DROP CONSTRAINT IF EXISTS mygrowth_field_coaching_post_record_check;
ALTER TABLE public.mygrowth_field_coaching ADD CONSTRAINT mygrowth_field_coaching_post_record_check CHECK (
  length(coalesce(coaching_content, '')) <= 5000 AND length(coalesce(coaching_result, '')) <= 5000
  AND ((coaching_content IS NULL) = (coaching_result IS NULL))
);

CREATE OR REPLACE FUNCTION public.mygrowth_record_field_coaching(_request_id uuid, _branch_id uuid, _trainer_id uuid, _title text, _coached_on date, _started_time time without time zone, _location text, _actual_minutes integer, _content text, _result text, _target_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE tenant uuid; existing public.mygrowth_trainings%ROWTYPE; payload jsonb; targets uuid[]; result uuid;
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '검수 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.mygrowth_staff_registry WHERE user_id=_trainer_id FOR SHARE;
 PERFORM 1 FROM public.mygrowth_education_team WHERE user_id=_trainer_id FOR SHARE;
 PERFORM 1 FROM public.mygrowth_assignments a WHERE a.user_id=_trainer_id AND a.branch_id=_branch_id AND a.role='trainer' FOR SHARE;
 tenant := public.mygrowth_trainer_tenant(_trainer_id,_branch_id);
 IF tenant IS NULL THEN RAISE EXCEPTION '유효한 트레이너가 아닙니다.' USING ERRCODE='42501'; END IF;
 IF public.mygrowth_training_scope(tenant,_branch_id) IS NOT TRUE THEN RAISE EXCEPTION '코칭 담당 범위가 아닙니다.' USING ERRCODE='42501'; END IF;
 IF _request_id IS NULL OR nullif(btrim(_title),'') IS NULL OR _coached_on IS NULL OR _started_time IS NULL OR nullif(btrim(_location),'') IS NULL
    OR _actual_minutes IS NULL OR _actual_minutes NOT BETWEEN 1 AND 1440
    OR nullif(btrim(_content),'') IS NULL OR nullif(btrim(_result),'') IS NULL
    OR coalesce(cardinality(_target_ids),0)=0 OR array_position(_target_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 IF length(_title)>200 OR length(_location)>300 OR length(_content)>5000 OR length(_result)>5000 THEN RAISE EXCEPTION '입력 길이를 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 IF (_coached_on + _started_time) > (now() AT TIME ZONE 'Asia/Seoul') THEN RAISE EXCEPTION '이미 진행한 코칭만 기록할 수 있습니다.' USING ERRCODE='22023'; END IF;
 SELECT array_agg(DISTINCT u ORDER BY u) INTO targets FROM unnest(_target_ids) u;
 PERFORM 1 FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) FOR SHARE OF x,p;
 IF (SELECT count(*) FROM public.mygrowth_staff_registry x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=ANY(targets) AND x.active AND x.tenant_id=tenant AND x.branch_id=_branch_id AND p.tenant_id=x.tenant_id AND p.department_id=x.branch_id)<>cardinality(targets) THEN RAISE EXCEPTION '현재 지점의 재직 직원만 선택할 수 있습니다.' USING ERRCODE='42501'; END IF;
 payload=jsonb_build_object('mode','post_record','branch',_branch_id,'trainer',_trainer_id,'title',btrim(_title),'date',_coached_on,'time',_started_time,'location',btrim(_location),'actual',_actual_minutes,'content',btrim(_content),'result',btrim(_result),'targets',targets);
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_request_id::text,0));
 SELECT * INTO existing FROM public.mygrowth_trainings WHERE created_by=auth.uid() AND request_id=_request_id;
 IF FOUND THEN
  IF existing.request_payload IS DISTINCT FROM payload THEN RAISE EXCEPTION '같은 요청으로 다른 코칭을 저장할 수 없습니다.' USING ERRCODE='22023'; END IF;
  RETURN existing.id;
 END IF;
 INSERT INTO public.mygrowth_trainings(tenant_id,branch_id,title,training_type,training_date,started_time,location,trainer_id,planned_minutes,actual_minutes,summary,created_by,request_id,request_payload,session_kind,record_mode,attendance_version,attendance_updated_at,attendance_updated_by)
 VALUES(tenant,_branch_id,btrim(_title),'필드 코칭',_coached_on,_started_time,btrim(_location),_trainer_id,NULL,_actual_minutes,NULL,auth.uid(),_request_id,payload,'field_coaching','post_record',1,now(),auth.uid()) RETURNING id INTO result;
 INSERT INTO public.mygrowth_training_targets(training_id,user_id,tenant_id,branch_id,attendance_status) SELECT result,u,tenant,_branch_id,'attended' FROM unnest(targets) u;
 INSERT INTO public.mygrowth_training_attendance_audit(training_id,version,changed_by,before_attendees,after_attendees) VALUES(result,1,auth.uid(),ARRAY[]::uuid[],targets);
 INSERT INTO public.mygrowth_field_coaching(training_id,coaching_content,coaching_result,hq_visit) VALUES(result,btrim(_content),btrim(_result),true);
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_record_field_coaching(uuid,uuid,uuid,text,date,time,text,integer,text,text,uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_record_field_coaching(uuid,uuid,uuid,text,date,time,text,integer,text,text,uuid[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mygrowth_field_coaching_records()
RETURNS TABLE(id uuid, title text, training_type text, training_date date, started_time time, location text, trainer_name text, branch_name text, planned_minutes integer, actual_minutes integer, summary text, target_count bigint, created_at timestamptz, record_mode text, observation text, feedback text, next_action text, coaching_content text, coaching_result text, coached_names text[])
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
 SELECT t.id,t.title,t.training_type,t.training_date,t.started_time,t.location,coalesce(p.full_name,'이름 미등록'),d.name,t.planned_minutes,t.actual_minutes,t.summary,
  (SELECT count(*) FROM public.mygrowth_training_targets x WHERE x.training_id=t.id),t.created_at,t.record_mode,c.observation,c.feedback,c.next_action,c.coaching_content,c.coaching_result,
  coalesce((SELECT array_agg(coalesce(q.full_name,'이름 미등록') ORDER BY q.full_name,x.user_id) FROM public.mygrowth_training_targets x LEFT JOIN public.profiles q ON q.user_id=x.user_id WHERE x.training_id=t.id),ARRAY[]::text[])
 FROM public.mygrowth_trainings t JOIN public.mygrowth_field_coaching c ON c.training_id=t.id JOIN public.departments d ON d.id=t.branch_id LEFT JOIN public.profiles p ON p.user_id=t.trainer_id
 WHERE t.session_kind='field_coaching' AND public.mygrowth_training_scope(t.tenant_id,t.branch_id)
 AND (c.hq_visit OR t.record_mode='post_record' OR t.trainer_id=auth.uid() OR t.tenant_id=public.mygrowth_admin_tenant())
 ORDER BY t.training_date DESC,t.started_time DESC NULLS LAST,t.created_at DESC
$function$;
REVOKE ALL ON FUNCTION public.mygrowth_field_coaching_records() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_field_coaching_records() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mygrowth_employee_feed()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object('training_id',t.id,'course_id',e.course_id,'trainer_name',p.full_name,'location',t.location,'observation',coalesce(f.observation,m.observation),'feedback',coalesce(f.feedback,m.feedback),'next_action',coalesce(f.next_action,m.next_action),'record_mode',t.record_mode,'started_time',t.started_time,'coaching_content',f.coaching_content,'coaching_result',f.coaching_result,'plan_id',a.id,'plan_body',a.body,'plan_language',a.original_language,'plan_updated_at',a.updated_at,'followup_status',CASE WHEN h.plan_updated_at=a.updated_at THEN h.status ELSE NULL END,'followup_count',coalesce(hc.n,0)) ORDER BY r.occurred_on DESC,r.feed_key)
 FROM public.mygrowth_learning_list() r
 LEFT JOIN public.mygrowth_trainings t ON r.feed_key='attendance:'||t.id::text AND EXISTS(SELECT 1 FROM public.mygrowth_training_targets x WHERE x.training_id=t.id AND x.user_id=auth.uid() AND x.attendance_status='attended' AND x.tenant_id=t.tenant_id AND x.branch_id=t.branch_id)
 LEFT JOIN public.profiles p ON p.user_id=t.trainer_id
 LEFT JOIN public.mygrowth_field_coaching f ON f.training_id=t.id AND t.session_kind='field_coaching'
 LEFT JOIN public.mygrowth_manager_coaching m ON m.training_id=t.id AND t.session_kind='manager_coaching'
 LEFT JOIN public.mygrowth_action_plans a ON a.training_id=t.id AND a.user_id=auth.uid()
 LEFT JOIN LATERAL (SELECT status,plan_updated_at FROM public.mygrowth_followup_audit WHERE plan_id=a.id ORDER BY version DESC LIMIT 1) h ON true
 LEFT JOIN LATERAL (SELECT count(*) AS n FROM public.mygrowth_followup_audit WHERE plan_id=a.id) hc ON true
 LEFT JOIN public.enrollments e ON r.feed_key='elearning:'||e.id::text AND e.user_id=auth.uid()),'[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.mygrowth_staff_feed(_employee uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF _employee=auth.uid() OR NOT public.mygrowth_employee_read_scope(_employee) THEN RAISE EXCEPTION '담당 범위가 아닙니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
 'feed_key','attendance:'||t.id::text,'record_type',CASE t.session_kind WHEN 'field_coaching' THEN 'field_coaching' WHEN 'manager_coaching' THEN 'manager_coaching' ELSE 'offline_training' END,
 'title',t.title,'detail',t.summary,'occurred_on',t.training_date,'status',x.attendance_status,'planned_minutes',t.planned_minutes,'actual_minutes',t.actual_minutes,
 'branch_name',d.name,'progress',NULL,'completion_count',NULL,'training_id',t.id,'course_id',NULL,'trainer_name',p.full_name,'location',t.location,
 'observation',coalesce(f.observation,m.observation),'feedback',coalesce(f.feedback,m.feedback),'next_action',coalesce(f.next_action,m.next_action),'record_mode',t.record_mode,'started_time',t.started_time,'coaching_content',f.coaching_content,'coaching_result',f.coaching_result,
 'plan_id',a.id,'plan_body',a.body,'plan_language',a.original_language,'plan_updated_at',a.updated_at,
 'followup_status',CASE WHEN h.plan_updated_at=a.updated_at THEN h.status ELSE NULL END,'followup_count',coalesce(hc.n,0)) ORDER BY t.training_date DESC,t.id)
 FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id JOIN public.departments d ON d.id=t.branch_id LEFT JOIN public.profiles p ON p.user_id=t.trainer_id
 LEFT JOIN public.mygrowth_field_coaching f ON f.training_id=t.id AND t.session_kind='field_coaching'
 LEFT JOIN public.mygrowth_manager_coaching m ON m.training_id=t.id AND t.session_kind='manager_coaching'
 LEFT JOIN public.mygrowth_action_plans a ON a.training_id=t.id AND a.user_id=_employee AND x.attendance_status='attended'
 LEFT JOIN LATERAL (SELECT status,plan_updated_at FROM public.mygrowth_followup_audit WHERE plan_id=a.id ORDER BY version DESC LIMIT 1) h ON true
 LEFT JOIN LATERAL (SELECT count(*) n FROM public.mygrowth_followup_audit WHERE plan_id=a.id) hc ON true
 WHERE x.user_id=_employee AND public.mygrowth_staff_record_scope(_employee,t.id)),'[]'::jsonb);
END $$;
