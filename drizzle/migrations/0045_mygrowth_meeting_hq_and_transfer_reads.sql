CREATE OR REPLACE FUNCTION public.mygrowth_employee_read_scope(_employee uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id AND p.tenant_id=s.tenant_id AND p.department_id=s.branch_id JOIN public.departments d ON d.id=s.branch_id JOIN public.tenants t ON t.id=s.tenant_id WHERE s.user_id=_employee AND s.active AND d.is_active AND d.country='KR' AND t.is_active AND (
 s.user_id=auth.uid() OR s.tenant_id=public.mygrowth_edu_tenant() OR public.mygrowth_manager_scope(s.tenant_id,s.branch_id)))
$$;
REVOKE ALL ON FUNCTION public.mygrowth_employee_read_scope(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_employee_read_scope(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.mygrowth_staff_record_scope(_employee uuid,_training uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _employee<>auth.uid() AND public.mygrowth_employee_read_scope(_employee) AND EXISTS(SELECT 1 FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id JOIN public.mygrowth_staff_registry s ON s.user_id=x.user_id WHERE x.user_id=_employee AND t.id=_training AND x.tenant_id=t.tenant_id AND x.branch_id=t.branch_id AND s.tenant_id=t.tenant_id)
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_owner_read_target(_training uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.mygrowth_employee_read_scope(auth.uid()) AND EXISTS(SELECT 1 FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id JOIN public.mygrowth_staff_registry s ON s.user_id=x.user_id WHERE t.id=_training AND x.user_id=auth.uid() AND x.attendance_status='attended' AND t.attendance_version>0 AND x.tenant_id=t.tenant_id AND x.branch_id=t.branch_id AND s.tenant_id=t.tenant_id)
$$;
REVOKE ALL ON FUNCTION public.mygrowth_owner_read_target(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_owner_read_target(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.mygrowth_staff_directory() RETURNS TABLE(user_id uuid,full_name text,branch_name text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.is_mygrowth_reviewer() OR NOT (public.mygrowth_can_appoint() OR EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s WHERE s.user_id=auth.uid() AND public.mygrowth_has_branch_role(s.branch_id,'store_manager'))) THEN RAISE EXCEPTION '담당 직원 조회 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT s.user_id,coalesce(p.full_name,'이름 미등록'),d.name FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id JOIN public.departments d ON d.id=s.branch_id WHERE s.user_id<>auth.uid() AND public.mygrowth_employee_read_scope(s.user_id) ORDER BY 2,1;
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_staff_feed(_employee uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF _employee=auth.uid() OR NOT public.mygrowth_employee_read_scope(_employee) THEN RAISE EXCEPTION '담당 범위가 아닙니다.' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
 'feed_key','attendance:'||t.id::text,'record_type',CASE t.session_kind WHEN 'field_coaching' THEN 'field_coaching' WHEN 'manager_coaching' THEN 'manager_coaching' ELSE 'offline_training' END,
 'title',t.title,'detail',t.summary,'occurred_on',t.training_date,'status',x.attendance_status,'planned_minutes',t.planned_minutes,'actual_minutes',t.actual_minutes,
 'branch_name',d.name,'progress',NULL,'completion_count',NULL,'training_id',t.id,'course_id',NULL,'trainer_name',p.full_name,'location',t.location,
 'observation',coalesce(f.observation,m.observation),'feedback',coalesce(f.feedback,m.feedback),'next_action',coalesce(f.next_action,m.next_action),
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
CREATE OR REPLACE FUNCTION public.mygrowth_my_action_plans() RETURNS TABLE(training_id uuid,session_kind text,title text,training_date date,branch_name text,plan_id uuid,body text,original_language text,updated_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT t.id,t.session_kind,t.title,t.training_date,d.name,a.id,a.body,a.original_language,a.updated_at FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id LEFT JOIN public.departments d ON d.id=t.branch_id LEFT JOIN public.mygrowth_action_plans a ON a.training_id=t.id AND a.user_id=x.user_id WHERE x.user_id=auth.uid() AND public.mygrowth_owner_read_target(t.id) ORDER BY t.training_date DESC,t.created_at DESC
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_scoped_action_plans() RETURNS TABLE(plan_id uuid,training_id uuid,session_kind text,title text,training_date date,branch_name text,employee_name text,body text,original_language text,updated_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.id,t.id,t.session_kind,t.title,t.training_date,d.name,coalesce(p.full_name,'이름 미등록'),a.body,a.original_language,a.updated_at FROM public.mygrowth_action_plans a JOIN public.mygrowth_trainings t ON t.id=a.training_id LEFT JOIN public.departments d ON d.id=t.branch_id LEFT JOIN public.profiles p ON p.user_id=a.user_id WHERE public.mygrowth_staff_record_scope(a.user_id,t.id) ORDER BY a.updated_at DESC
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_followup_detail(_plan_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE a record; staff boolean; BEGIN
 IF NOT public.is_mygrowth_reviewer() THEN RAISE EXCEPTION '접근 권한이 없습니다.' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.mygrowth_action_plans WHERE id=_plan_id;
 IF NOT FOUND OR NOT ((a.user_id=auth.uid() AND public.mygrowth_owner_read_target(a.training_id)) OR public.mygrowth_staff_record_scope(a.user_id,a.training_id)) THEN RAISE EXCEPTION '현재 담당·참석 범위가 아닙니다.' USING ERRCODE='42501'; END IF;
 staff:=public.mygrowth_followup_staff_scope(a.id);
 RETURN jsonb_build_object('plan_updated_at',a.updated_at,'version',coalesce((SELECT max(h.version) FROM public.mygrowth_followup_audit h WHERE h.plan_id=a.id),0),'plan_locked',public.mygrowth_plan_locked(a.id),'can_assess',staff AND EXISTS(SELECT 1 FROM public.mygrowth_training_targets x WHERE x.training_id=a.training_id AND x.user_id=a.user_id AND x.attendance_status='attended'),'history',coalesce((SELECT jsonb_agg(jsonb_build_object('version',h.version,'status',h.status,'note',h.note,'assessed_by',h.assessor_name,'assessed_at',h.assessed_at,'plan_body',h.plan_body,'plan_language',h.plan_language,'plan_updated_at',h.plan_updated_at) ORDER BY h.version DESC) FROM public.mygrowth_followup_audit h WHERE h.plan_id=a.id),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION public.mygrowth_learning_list() RETURNS TABLE(feed_key text,record_type text,title text,detail text,occurred_on date,status text,planned_minutes integer,actual_minutes integer,branch_name text,progress numeric,completion_count integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ WITH own_rows AS (
 SELECT 'record:'||r.id::text AS feed_key,r.record_type,r.title,r.detail,r.occurred_on,r.status,r.planned_minutes,r.actual_minutes,d.name AS branch_name,NULL::numeric AS progress,NULL::integer AS completion_count FROM public.mygrowth_records r LEFT JOIN public.departments d ON d.id=r.branch_id WHERE public.is_mygrowth_reviewer() AND r.user_id=auth.uid() AND r.source_table NOT IN ('mygrowth_trainings','mygrowth_field_coaching','mygrowth_manager_coaching','enrollments')
 UNION ALL SELECT 'elearning:'||e.id::text,'elearning',c.title,NULL,coalesce((e.completed_at AT TIME ZONE 'Asia/Seoul')::date,(e.enrolled_at AT TIME ZONE 'Asia/Seoul')::date),CASE WHEN e.completed_at IS NOT NULL THEN 'done' WHEN e.status::text='approved' THEN 'in_progress' ELSE 'scheduled' END,(c.estimated_duration_hours*60)::integer,public.mygrowth_own_course_minutes(e.course_id),NULL,e.progress,e.completion_count FROM public.enrollments e JOIN public.courses c ON c.id=e.course_id WHERE public.is_mygrowth_reviewer() AND e.user_id=auth.uid()
 UNION ALL SELECT 'attendance:'||t.id::text,CASE WHEN t.session_kind='manager_coaching' THEN 'manager_coaching' WHEN t.session_kind='field_coaching' THEN 'field_coaching' ELSE 'offline_training' END,t.title,t.summary,t.training_date,'attended',t.planned_minutes,t.actual_minutes,d.name,NULL,NULL FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings t ON t.id=x.training_id JOIN public.departments d ON d.id=t.branch_id WHERE x.user_id=auth.uid() AND public.mygrowth_owner_read_target(t.id)
 UNION ALL SELECT 'event:'||v.id::text,CASE v.event_type WHEN 'training' THEN 'offline_training' WHEN 'coaching' THEN 'coaching' ELSE v.event_type END,v.title,v.detail,v.occurred_on,v.status,NULL,NULL,NULL,NULL,NULL FROM public.mygrowth_events v WHERE public.is_mygrowth_reviewer() AND v.user_id=auth.uid() AND NOT EXISTS(SELECT 1 FROM public.mygrowth_records r WHERE r.user_id=auth.uid() AND r.source_table='mygrowth_events' AND r.source_id=v.id)
 ) SELECT * FROM own_rows ORDER BY occurred_on DESC,feed_key
$$;
CREATE OR REPLACE FUNCTION public.mygrowth_material_scope(_training uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_mygrowth_reviewer() AND EXISTS(SELECT 1 FROM public.mygrowth_trainings t WHERE t.id=_training AND t.session_kind='education' AND (public.mygrowth_session_scope(t.id) OR public.mygrowth_owner_read_target(t.id)))
$$;