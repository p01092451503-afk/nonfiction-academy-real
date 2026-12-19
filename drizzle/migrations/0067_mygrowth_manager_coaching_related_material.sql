ALTER TABLE public.mygrowth_manager_coaching ADD COLUMN related_material text;
ALTER TABLE public.mygrowth_manager_coaching ADD CONSTRAINT mygrowth_manager_coaching_related_material_check CHECK (length(coalesce(related_material,'')) <= 5000);
COMMENT ON COLUMN public.mygrowth_manager_coaching.observation IS '코칭 주제 (2026-12-08 검수: 화면 이름만 변경, 이전 이름 관찰)';
COMMENT ON COLUMN public.mygrowth_manager_coaching.feedback IS '코칭 내용 (2026-12-08 검수: 화면 이름만 변경, 이전 이름 스토어매니저 피드백)';
COMMENT ON COLUMN public.mygrowth_manager_coaching.next_action IS 'DEPRECATED: 새 작성 화면에서는 입력받지 않음. 기존 값은 보존하고 담당자 상세에서만 표시';
COMMENT ON COLUMN public.mygrowth_manager_coaching.related_material IS '관련 자료 (2026-12-08 검수 E10·M4)';

CREATE FUNCTION public.mygrowth_record_manager_coaching(_request_id uuid, _branch_id uuid, _trainer_id uuid, _title text, _training_date date, _location text, _actual_minutes integer, _topic text, _content text, _related_material text, _original_language text, _target_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _id uuid; _m text := nullif(btrim(coalesce(_related_material,'')),'');
BEGIN
 IF length(coalesce(_m,'')) > 5000 THEN RAISE EXCEPTION '필수 입력을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 -- 권한·지점·대상 검사와 기록·참석 저장은 기존 기능이 그대로 수행한다.
 _id := public.mygrowth_create_manager_coaching(_request_id,_branch_id,_trainer_id,_title,_training_date,_location,_actual_minutes,_actual_minutes,_topic,_content,NULL,_original_language,_target_ids);
 IF _m IS NOT NULL THEN
  UPDATE public.mygrowth_manager_coaching SET related_material=_m WHERE training_id=_id AND related_material IS NULL AND public.mygrowth_session_scope(_id);
  IF FOUND THEN
   UPDATE public.mygrowth_trainings SET summary=concat_ws(E'\n',nullif(summary,''),'관련 자료: '||_m) WHERE id=_id AND session_kind='manager_coaching';
  END IF;
 END IF;
 RETURN _id;
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_record_manager_coaching(uuid,uuid,uuid,text,date,text,integer,text,text,text,text,uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_record_manager_coaching(uuid,uuid,uuid,text,date,text,integer,text,text,text,text,uuid[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mygrowth_employee_feed()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object('training_id',t.id,'course_id',e.course_id,'trainer_name',p.full_name,'location',t.location,'observation',coalesce(f.observation,m.observation),'feedback',coalesce(f.feedback,m.feedback),'next_action',coalesce(f.next_action,m.next_action),'related_material',m.related_material,'record_mode',t.record_mode,'started_time',t.started_time,'coaching_content',f.coaching_content,'coaching_result',f.coaching_result,'plan_id',a.id,'plan_body',a.body,'plan_language',a.original_language,'plan_updated_at',a.updated_at,'followup_status',CASE WHEN h.plan_updated_at=a.updated_at THEN h.status ELSE NULL END,'followup_count',coalesce(hc.n,0)) ORDER BY r.occurred_on DESC,r.feed_key)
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

CREATE OR REPLACE FUNCTION public.mygrowth_staff_feed(_employee uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN
 IF _employee=auth.uid() OR NOT public.mygrowth_employee_read_scope(_employee) THEN RAISE EXCEPTION '담당 범위가 아닙니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
 'feed_key','attendance:'||t.id::text,'record_type',CASE t.session_kind WHEN 'field_coaching' THEN 'field_coaching' WHEN 'manager_coaching' THEN 'manager_coaching' ELSE 'offline_training' END,
 'title',t.title,'detail',t.summary,'occurred_on',t.training_date,'status',x.attendance_status,'planned_minutes',t.planned_minutes,'actual_minutes',t.actual_minutes,
 'branch_name',d.name,'progress',NULL,'completion_count',NULL,'training_id',t.id,'course_id',NULL,'trainer_name',p.full_name,'location',t.location,
 'observation',coalesce(f.observation,m.observation),'feedback',coalesce(f.feedback,m.feedback),'next_action',coalesce(f.next_action,m.next_action),'related_material',m.related_material,'record_mode',t.record_mode,'started_time',t.started_time,'coaching_content',f.coaching_content,'coaching_result',f.coaching_result,
 'plan_id',a.id,'plan_body',a.body,'plan_language',a.original_language,'plan_updated_at',a.updated_at,
 'followup_status',CASE WHEN h.plan_updated_at=a.updated_at THEN h.status ELSE NULL END,'followup_count',coalesce(hc.n,0)) ORDER BY t.training_date DESC,t.id)
 FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id JOIN public.departments d ON d.id=t.branch_id LEFT JOIN public.profiles p ON p.user_id=t.trainer_id
 LEFT JOIN public.mygrowth_field_coaching f ON f.training_id=t.id AND t.session_kind='field_coaching'
 LEFT JOIN public.mygrowth_manager_coaching m ON m.training_id=t.id AND t.session_kind='manager_coaching'
 LEFT JOIN public.mygrowth_action_plans a ON a.training_id=t.id AND a.user_id=_employee AND x.attendance_status='attended'
 LEFT JOIN LATERAL (SELECT status,plan_updated_at FROM public.mygrowth_followup_audit WHERE plan_id=a.id ORDER BY version DESC LIMIT 1) h ON true
 LEFT JOIN LATERAL (SELECT count(*) n FROM public.mygrowth_followup_audit WHERE plan_id=a.id) hc ON true
 WHERE x.user_id=_employee AND public.mygrowth_staff_record_scope(_employee,t.id)),'[]'::jsonb);
END $function$;