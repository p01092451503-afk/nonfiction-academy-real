CREATE FUNCTION public.mygrowth_staff_growth_overview(_from date DEFAULT NULL, _to date DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); lms boolean := public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin');
BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '본사 교육팀만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF _from IS NOT NULL AND _to IS NOT NULL AND _from>_to THEN RAISE EXCEPTION '조회 기간을 확인해 주십시오.' USING ERRCODE='22023'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
   'user_id',s.user_id,'full_name',coalesce(p.full_name,'이름 미등록'),'branch_id',d.id,'branch_name',d.name,'country',nullif(btrim(coalesce(d.country,'')),''),
   'offline_attended',a.offline,'trainer_coaching',a.field,'manager_coaching',a.manager,
   'academy_enrolled',CASE WHEN lms THEN e.enrolled END,'academy_completed',CASE WHEN lms THEN e.completed END,'academy_avg_progress',CASE WHEN lms THEN e.avg_progress END)
   ORDER BY d.name,p.full_name,s.user_id)
  FROM public.mygrowth_staff_registry s
  JOIN public.profiles p ON p.user_id=s.user_id
  JOIN public.departments d ON d.id=s.branch_id
  LEFT JOIN LATERAL (
   SELECT count(*) FILTER (WHERE tr.session_kind='education') AS offline,
          count(*) FILTER (WHERE tr.session_kind='field_coaching') AS field,
          count(*) FILTER (WHERE tr.session_kind='manager_coaching') AS manager
   FROM public.mygrowth_training_targets x JOIN public.mygrowth_trainings tr ON tr.id=x.training_id
   WHERE x.user_id=s.user_id AND x.attendance_status='attended'
    AND (_from IS NULL OR tr.training_date>=_from) AND (_to IS NULL OR tr.training_date<=_to)
    AND public.mygrowth_staff_record_scope(s.user_id,tr.id)) a ON true
  LEFT JOIN LATERAL (
   SELECT count(*) AS enrolled,
          count(*) FILTER (WHERE en.completed_at IS NOT NULL
            AND (_from IS NULL OR (en.completed_at AT TIME ZONE 'Asia/Seoul')::date>=_from)
            AND (_to IS NULL OR (en.completed_at AT TIME ZONE 'Asia/Seoul')::date<=_to)) AS completed,
          coalesce(round(avg(CASE WHEN en.completed_at IS NOT NULL THEN 100 ELSE coalesce(en.progress,0) END)),0) AS avg_progress
   FROM public.enrollments en WHERE en.user_id=s.user_id) e ON true
  WHERE s.tenant_id=t AND s.user_id<>auth.uid() AND public.mygrowth_employee_read_scope(s.user_id)),'[]'::jsonb);
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_staff_growth_overview(date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_staff_growth_overview(date,date) TO authenticated, service_role;

CREATE FUNCTION public.mygrowth_staff_academy(_employee uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant();
BEGIN
 IF t IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  OR _employee IS NULL OR _employee=auth.uid() OR NOT public.mygrowth_employee_read_scope(_employee)
  OR NOT EXISTS(SELECT 1 FROM public.mygrowth_staff_registry s WHERE s.user_id=_employee AND s.tenant_id=t) THEN
  RAISE EXCEPTION '담당 범위가 아닙니다.' USING ERRCODE='42501';
 END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('course_id',c.id,'title',c.title,'is_mandatory',coalesce(c.is_mandatory,false),
   'progress',CASE WHEN en.completed_at IS NOT NULL THEN 100 ELSE coalesce(en.progress,0) END,
   'completed_on',(en.completed_at AT TIME ZONE 'Asia/Seoul')::date,'enrolled_on',(en.enrolled_at AT TIME ZONE 'Asia/Seoul')::date)
   ORDER BY en.completed_at DESC NULLS FIRST,en.enrolled_at DESC,c.id)
  FROM public.enrollments en JOIN public.courses c ON c.id=en.course_id WHERE en.user_id=_employee),'[]'::jsonb);
END $function$;
REVOKE ALL ON FUNCTION public.mygrowth_staff_academy(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_staff_academy(uuid) TO authenticated, service_role;