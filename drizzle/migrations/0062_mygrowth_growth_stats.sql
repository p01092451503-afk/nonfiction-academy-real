CREATE OR REPLACE FUNCTION public.mygrowth_growth_stats(_from date, _to date, _branch uuid DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.mygrowth_edu_tenant(); result jsonb; BEGIN
 IF t IS NULL THEN RAISE EXCEPTION '트레이너만 조회할 수 있습니다.' USING ERRCODE='42501'; END IF;
 IF _from IS NULL OR _to IS NULL OR _to<_from OR _to-_from>731 THEN RAISE EXCEPTION '기간을 확인하십시오.' USING ERRCODE='22023'; END IF;
 WITH staff AS (
  SELECT s.user_id,s.branch_id,d.name AS branch_name FROM public.mygrowth_staff_registry s JOIN public.profiles p ON p.user_id=s.user_id JOIN public.departments d ON d.id=s.branch_id
  WHERE s.tenant_id=t AND public.mygrowth_employee_read_scope(s.user_id) AND (_branch IS NULL OR s.branch_id=_branch)
 ), tg AS (
  SELECT st.user_id,st.branch_id,tr.id AS tid,tr.session_kind,tr.training_date,tr.trainer_id,x.attendance_status,coalesce(tr.actual_minutes,tr.planned_minutes,0) AS m
  FROM staff st JOIN public.mygrowth_training_targets x ON x.user_id=st.user_id AND x.tenant_id=t
  JOIN public.mygrowth_trainings tr ON tr.id=x.training_id AND tr.tenant_id=x.tenant_id AND tr.branch_id=x.branch_id AND tr.attendance_version>0
  WHERE tr.training_date BETWEEN _from AND _to
 ), att AS (SELECT * FROM tg WHERE attendance_status='attended'
 ), online AS (
  SELECT st.user_id,floor(sum(least(30::numeric,greatest(0::numeric,extract(epoch FROM (c.last_heartbeat_at-c.started_at))/60)))+0.5)::integer AS m
  FROM staff st JOIN public.course_learning_sessions c ON c.user_id=st.user_id LEFT JOIN public.enrollments e ON e.user_id=c.user_id AND e.course_id=c.course_id
  WHERE coalesce((e.completed_at AT TIME ZONE 'Asia/Seoul')::date,(c.started_at AT TIME ZONE 'Asia/Seoul')::date) BETWEEN _from AND _to GROUP BY st.user_id
 ), pl AS (
  SELECT a.id,a.user_id,a.training_id,a.updated_at,h.status,h.plan_updated_at
  FROM att JOIN public.mygrowth_action_plans a ON a.user_id=att.user_id AND a.training_id=att.tid
  LEFT JOIN LATERAL (SELECT f.status,f.plan_updated_at FROM public.mygrowth_followup_audit f WHERE f.plan_id=a.id ORDER BY f.version DESC LIMIT 1) h ON true
  WHERE att.session_kind<>'education'
 ), plc AS (
  SELECT pl.*, CASE WHEN pl.status IS NULL OR pl.plan_updated_at IS DISTINCT FROM pl.updated_at OR pl.status NOT IN ('completed','not_completed') THEN 'pending' ELSE pl.status END AS outcome FROM pl
 ), months AS (
  SELECT to_char(g,'YYYY-MM') AS ym FROM generate_series(date_trunc('month',_from::timestamp),date_trunc('month',_to::timestamp),interval '1 month') g
 )
 SELECT jsonb_build_object(
  'totals', jsonb_build_object(
    'staff',(SELECT count(*) FROM staff),
    'participants',(SELECT count(DISTINCT user_id) FROM att),
    'coached',(SELECT count(DISTINCT user_id) FROM att WHERE session_kind<>'education'),
    'education_sessions',(SELECT count(DISTINCT tid) FROM att WHERE session_kind='education'),
    'field_sessions',(SELECT count(DISTINCT tid) FROM att WHERE session_kind='field_coaching'),
    'manager_sessions',(SELECT count(DISTINCT tid) FROM att WHERE session_kind='manager_coaching'),
    'education_minutes',(SELECT coalesce(sum(m),0) FROM att WHERE session_kind='education'),
    'field_minutes',(SELECT coalesce(sum(m),0) FROM att WHERE session_kind='field_coaching'),
    'manager_minutes',(SELECT coalesce(sum(m),0) FROM att WHERE session_kind='manager_coaching'),
    'online_minutes',(SELECT coalesce(sum(m),0) FROM online),
    'education_targets',(SELECT count(*) FROM tg WHERE session_kind='education'),
    'education_attended',(SELECT count(*) FROM att WHERE session_kind='education'),
    'plans_needed',(SELECT count(*) FROM att WHERE session_kind<>'education'),
    'plans_written',(SELECT count(*) FROM plc),
    'plans_completed',(SELECT count(*) FROM plc WHERE outcome='completed'),
    'plans_not_completed',(SELECT count(*) FROM plc WHERE outcome='not_completed'),
    'plans_pending',(SELECT count(*) FROM plc WHERE outcome='pending')),
  'monthly', coalesce((SELECT jsonb_agg(jsonb_build_object('month',mo.ym,
    'education_sessions',(SELECT count(DISTINCT tid) FROM att WHERE session_kind='education' AND to_char(training_date,'YYYY-MM')=mo.ym),
    'field_sessions',(SELECT count(DISTINCT tid) FROM att WHERE session_kind='field_coaching' AND to_char(training_date,'YYYY-MM')=mo.ym),
    'manager_sessions',(SELECT count(DISTINCT tid) FROM att WHERE session_kind='manager_coaching' AND to_char(training_date,'YYYY-MM')=mo.ym),
    'education_minutes',(SELECT coalesce(sum(m),0) FROM att WHERE session_kind='education' AND to_char(training_date,'YYYY-MM')=mo.ym),
    'field_minutes',(SELECT coalesce(sum(m),0) FROM att WHERE session_kind='field_coaching' AND to_char(training_date,'YYYY-MM')=mo.ym),
    'manager_minutes',(SELECT coalesce(sum(m),0) FROM att WHERE session_kind='manager_coaching' AND to_char(training_date,'YYYY-MM')=mo.ym)) ORDER BY mo.ym) FROM months mo),'[]'::jsonb),
  'branches', coalesce((SELECT jsonb_agg(b ORDER BY b->>'branch_name') FROM (SELECT jsonb_build_object('branch_id',s.branch_id,'branch_name',min(s.branch_name),'staff',count(*),
    'coached',(SELECT count(DISTINCT a.user_id) FROM att a WHERE a.branch_id=s.branch_id AND a.session_kind<>'education'),
    'online_minutes',(SELECT coalesce(sum(o.m),0) FROM online o JOIN staff s2 ON s2.user_id=o.user_id WHERE s2.branch_id=s.branch_id),
    'education_minutes',(SELECT coalesce(sum(a.m),0) FROM att a WHERE a.branch_id=s.branch_id AND a.session_kind='education'),
    'field_minutes',(SELECT coalesce(sum(a.m),0) FROM att a WHERE a.branch_id=s.branch_id AND a.session_kind='field_coaching'),
    'manager_minutes',(SELECT coalesce(sum(a.m),0) FROM att a WHERE a.branch_id=s.branch_id AND a.session_kind='manager_coaching'),
    'plans_needed',(SELECT count(*) FROM att a WHERE a.branch_id=s.branch_id AND a.session_kind<>'education'),
    'plans_written',(SELECT count(*) FROM plc p JOIN staff s3 ON s3.user_id=p.user_id WHERE s3.branch_id=s.branch_id),
    'plans_completed',(SELECT count(*) FROM plc p JOIN staff s3 ON s3.user_id=p.user_id WHERE s3.branch_id=s.branch_id AND p.outcome='completed')) AS b
    FROM staff s GROUP BY s.branch_id) q),'[]'::jsonb),
  'leaders', coalesce((SELECT jsonb_agg(l ORDER BY (l->>'minutes')::int DESC, l->>'name') FROM (SELECT jsonb_build_object('user_id',x.trainer_id,'name',coalesce(min(p.full_name),'이름 미등록'),'role',CASE WHEN bool_and(x.session_kind='manager_coaching') THEN 'store_manager' ELSE 'trainer' END,
    'sessions',count(*),'employees',(SELECT count(DISTINCT a.user_id) FROM att a WHERE a.trainer_id=x.trainer_id),'minutes',coalesce(sum(x.m),0)) AS l
    FROM (SELECT DISTINCT tid,trainer_id,session_kind,m FROM att) x LEFT JOIN public.profiles p ON p.user_id=x.trainer_id GROUP BY x.trainer_id) q),'[]'::jsonb)
 ) INTO result;
 RETURN result;
END $function$;
REVOKE EXECUTE ON FUNCTION public.mygrowth_growth_stats(date,date,uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mygrowth_growth_stats(date,date,uuid) TO authenticated, service_role;