CREATE FUNCTION public.dashboard_caller_allowed(p_leader_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT coalesce(auth.role(),'') NOT IN ('anon','authenticated')
  OR public.has_role(auth.uid(),'admin'::public.app_role)
  OR public.has_role(auth.uid(),'super_admin'::public.app_role)
  OR (p_leader_id IS NOT NULL AND p_leader_id=auth.uid() AND public.has_role(auth.uid(),'teacher'::public.app_role))
$function$;
REVOKE ALL ON FUNCTION public.dashboard_caller_allowed(uuid) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.dashboard_caller_allowed(uuid) IS '관리자 집계 조회 호출자 검사: 관리자·최고관리자, 본인 담당 범위를 요청한 러닝 리더(teacher), 서버 작업만 허용';

DO $mig$
DECLARE f record; d text; body text; nb text; n text; arg text;
BEGIN
  FOR f IN SELECT p.oid, p.proname, p.prosrc, pg_get_function_result(p.oid) AS ret, pg_get_function_identity_arguments(p.oid) AS args
           FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace JOIN pg_language l ON l.oid=p.prolang
           WHERE ns.nspname='public' AND l.lanname='sql'
             AND p.proname IN ('dashboard_metrics','dashboard_filtered_user_ids','dashboard_weekly_summary','dashboard_access_heatmap','dashboard_dropoff_courses','dashboard_sparklines','admin_dashboard_summary','admin_dashboard_insights','admin_course_stats','admin_site_summary_today')
  LOOP
    d := pg_get_functiondef(f.oid);
    body := regexp_replace(f.prosrc, ';\s*$', '');
    -- 추이 조회는 러닝 리더 출석 화면에서도 쓰므로 러닝 리더 본인을 허용한다.
    arg := CASE WHEN f.proname='dashboard_sparklines' THEN 'auth.uid()' WHEN f.args LIKE '%p_leader_id%' THEN 'p_leader_id' ELSE 'NULL' END;
    nb := E'\n#variable_conflict use_column\nBEGIN\n IF NOT public.dashboard_caller_allowed('||arg||E') THEN RAISE EXCEPTION ''조회 권한이 없습니다.'' USING ERRCODE=''42501''; END IF;\n '
       || CASE WHEN f.ret LIKE 'TABLE%' THEN E'RETURN QUERY\n'||body||E'\n;' ELSE E'RETURN (\n'||body||E'\n);' END || E'\nEND\n';
    n := replace(d, '$function$'||f.prosrc||'$function$', '$function$'||nb||'$function$');
    IF n = d THEN RAISE EXCEPTION '% 본문을 찾지 못했습니다', f.proname; END IF;
    d := n;
    n := regexp_replace(d, E'\n LANGUAGE sql\n', E'\n LANGUAGE plpgsql\n');
    IF n = d THEN RAISE EXCEPTION '% 언어 줄을 찾지 못했습니다', f.proname; END IF;
    EXECUTE n;
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon', f.proname, f.args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated, service_role', f.proname, f.args);
  END LOOP;
  IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace WHERE ns.nspname='public' AND p.prosrc LIKE '%dashboard_caller_allowed(%' AND p.proname<>'dashboard_caller_allowed') <> 10 THEN
    RAISE EXCEPTION '집계 기능 10개에 모두 적용되지 않았습니다';
  END IF;
  d := pg_get_functiondef('public.dashboard_learner_details(jsonb,uuid,text,integer)'::regprocedure);
  n := regexp_replace(d,
    'WHERE public\.has_role\(auth\.uid\(\), ''admin''::public\.app_role\)\s+OR public\.has_role\(auth\.uid\(\), ''super_admin''::public\.app_role\)\s+OR \(p_leader_id IS NOT NULL AND p_leader_id = auth\.uid\(\)\)',
    'WHERE public.dashboard_caller_allowed(p_leader_id)');
  IF n = d THEN RAISE EXCEPTION 'dashboard_learner_details 정의가 예상과 다릅니다'; END IF;
  EXECUTE n;
END
$mig$;